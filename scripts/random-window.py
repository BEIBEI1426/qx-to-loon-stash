#!/usr/bin/env python3
"""把「每天固定一个时间」的签到定时，改成 08:00-12:00 里随机一个 20 分钟档。

做法：
  1) cron 表达式改成 */20 8-11 * * *（窗口内每 20 分钟触发一次）
  2) 给这条 cron 加 argument: zw=1，脚本里的钩子据此决定今天在自己那个档位才动手
  3) 换 provider 名并升 ?vN，强制 Stash 重新下载脚本（按 provider 名缓存）

只改本仓库自己的脚本（provider 指向 scripts/*.js）、只改单次定时的 cron；
每 5 分钟轮询型（* * * * *、0-59/5 之类）和上游远程脚本不动。

用法:
    python scripts/random-window.py           # 直接改
    python scripts/random-window.py --dry     # 只打印打算改什么
"""
import glob
import os
import re
import sys

import yaml

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CRON_NEW = "'*/20 8-11 * * *'"
ARG = 'zw=1'
SINGLE = re.compile(r'^\d+\s+\d+\s+\*\s+\*\s+\*$')
SKIP_SLUG = ('probe', 'cron-', 'notify', 'cktest', 'min-', 'zz-')
SKIP_CAT = ('tool',)


def bump_url(url):
    m = re.search(r'\?v(\d+)$', url)
    if m:
        return url[:m.start()] + '?v' + str(int(m.group(1)) + 1)
    return url + '?v2'


def rename(name):
    return name if name.endswith('_r2') else name + '_r2'


def section_bounds(lines, key):
    start = None
    for i, ln in enumerate(lines):
        if ln == key + ':':
            start = i
            break
    if start is None:
        return None, None
    end = len(lines)
    for j in range(start + 1, len(lines)):
        if re.match(r'^[A-Za-z][\w-]*:', lines[j]):
            end = j
            break
    return start, end


def plan(path):
    """返回 (targets, providers, notes)。targets: [(name, old_cron)]"""
    slug = os.path.basename(path)[:-len('.stoverride')]
    data = yaml.safe_load(open(path, encoding='utf-8'))
    if not isinstance(data, dict):
        return None, None, None
    if slug.startswith(SKIP_SLUG) or str(data.get('category') or '') in SKIP_CAT:
        return None, None, None
    provs = data.get('script-providers') or {}
    targets = []
    for c in ((data.get('cron') or {}).get('script') or []):
        name = c.get('name')
        expr = str(c.get('cron') or '')
        url = ((provs.get(name) or {}).get('url') or '')
        if '/scripts/' not in url:
            continue
        if not SINGLE.match(expr):
            continue
        targets.append((name, expr))
    if not targets:
        return None, None, None
    names = sorted({t[0] for t in targets})
    return targets, names, slug


def patch(path, dry=False):
    targets, names, slug = plan(path)
    if not targets:
        return None
    text = open(path, encoding='utf-8').read()
    lines = text.split('\n')

    c_start, c_end = section_bounds(lines, 'cron')
    p_start, p_end = section_bounds(lines, 'script-providers')
    if c_start is None or p_start is None:
        return None

    want = {t[0]: t[1] for t in targets}
    out = []
    cur = None
    for i, ln in enumerate(lines):
        m = re.match(r'^  - name: (\S+)$', ln)
        if m and c_start < i < c_end:
            cur = m.group(1)
        if c_start < i < c_end and cur in want:
            m2 = re.match(r'^    cron: (.+)$', ln)
            if m2 and m2.group(1).strip() == want[cur]:
                out.append('    cron: ' + CRON_NEW)
                out.append('    argument: ' + ARG)
                continue
        out.append(ln)
    lines = out

    # 换 provider 名并升版本，强制重新下载
    newmap = {}
    for i in range(p_start + 1, p_end):
        m = re.match(r'^  (\S+):$', lines[i])
        if m and m.group(1) in names:
            old = m.group(1)
            new = rename(old)
            newmap[old] = new
            lines[i] = '  ' + new + ':'
            for j in range(i + 1, min(i + 6, p_end)):
                if re.match(r'^    url: (\S+)$', lines[j]):
                    lines[j] = '    url: ' + bump_url(lines[j].split('url: ', 1)[1].strip())
                    break
    for i, ln in enumerate(lines):
        m = re.match(r'^  - name: (\S+)$', ln)
        if m and m.group(1) in newmap:
            lines[i] = '  - name: ' + newmap[m.group(1)]

    new_text = '\n'.join(lines)
    if dry:
        return f'{slug}: cron->{CRON_NEW} 的 {len(targets)} 条，改名 {newmap}'
    if new_text != text:
        open(path, 'w', encoding='utf-8', newline='\n').write(new_text)
        return f'{slug}: {len(targets)} 条定时改为随机窗口，provider {newmap}'
    return None


def fix_summary():
    """签到汇总原在 11:30，随机窗口最晚 11:40 才签，挪到 12:05 之后汇总。"""
    path = os.path.join(ROOT, 'stash', 'summary.stoverride')
    if not os.path.exists(path):
        return None
    text = open(path, encoding='utf-8').read()
    if 'cron: 5 12 * * *' in text:
        return None
    new = re.sub(r'cron: 30 11 \* \* \*', 'cron: 5 12 * * *', text)
    if new != text:
        open(path, 'w', encoding='utf-8', newline='\n').write(new)
        return 'summary: 汇总时间 11:30 → 12:05'
    return None


def main():
    dry = '--dry' in sys.argv
    changed = 0
    for path in sorted(glob.glob(os.path.join(ROOT, 'stash', '*.stoverride'))):
        msg = patch(path, dry=dry)
        if msg:
            print(msg)
            changed += 1
    msg = fix_summary() if not dry else None
    if msg:
        print(msg)
        changed += 1
    print(f'{changed} 个覆写有改动')
    return 0


if __name__ == '__main__':
    sys.exit(main())
