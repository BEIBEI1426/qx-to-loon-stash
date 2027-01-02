#!/usr/bin/env python3
"""校验仓库里所有 .stoverride 的结构：YAML 可解析、字段类型正确、脚本引用有对应 provider。

用法:
    python scripts/check_overrides.py            # 结构校验
    python scripts/check_overrides.py --network  # 额外检查 provider URL 是否可访问
"""
import glob
import json
import os
import re
import sys
import time
import urllib.request

import yaml

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONFIG_PATH = os.path.join(ROOT, 'scripts', 'site-config.json')
REQUIRED = ['name']
SCRIPT_TYPES = {'request', 'response'}
ARG_TYPES = {'switch', 'select', 'input'}
ARG_NAME = re.compile(r'^[A-Za-z][A-Za-z0-9_]{0,63}$')
ARG_USE = re.compile(r'\$\{args\.([A-Za-z][A-Za-z0-9_]*)([^}]*)\}')


def hidden_slugs():
    """导览页里隐藏的调试覆写不参与联网检查（它们多半指向临时转发的地址）。"""
    try:
        with open(CONFIG_PATH, encoding='utf-8') as f:
            return set(json.load(f).get('hidden') or [])
    except Exception:
        return set()


def iter_strings(node):
    if isinstance(node, str):
        yield node
    elif isinstance(node, dict):
        for k, v in node.items():
            if isinstance(k, str):
                yield k
            yield from iter_strings(v)
    elif isinstance(node, list):
        for v in node:
            yield from iter_strings(v)


def check_arguments(data):
    """校验 arguments / arguments-version 表单声明与 ${args.x} 引用。"""
    errs = []
    args = data.get('arguments')
    ver = data.get('arguments-version')
    if args is None and ver is None:
        return errs
    if ver != 1:
        errs.append(f'arguments-version 应为 1，实为 {ver!r}')
    if not isinstance(args, dict) or not args:
        errs.append('有 arguments-version 但没有声明 arguments')
        return errs

    for name, spec in args.items():
        label = f'arguments.{name}'
        if not isinstance(name, str) or not ARG_NAME.match(name or ''):
            errs.append(f'{label}: 参数名要以字母开头，只含字母/数字/下划线，最长 64')
        if not isinstance(spec, dict):
            errs.append(f'{label}: 应为映射')
            continue
        t = spec.get('type')
        if t not in ARG_TYPES:
            errs.append(f'{label}: type 应为 switch/select/input，实为 {t!r}')
        if not spec.get('title'):
            errs.append(f'{label}: 缺少 title（表单上看不到名字）')
        if 'default' not in spec:
            errs.append(f'{label}: 缺少 default')
        default = spec.get('default')
        if t == 'switch' and not isinstance(default, bool):
            errs.append(f'{label}: switch 的 default 应为 true/false，实为 {default!r}')
        if t == 'select':
            opts = spec.get('options')
            if not isinstance(opts, list) or not opts:
                errs.append(f'{label}: select 需要非空的 options')
            else:
                values = []
                for o in opts:
                    if not isinstance(o, dict) or 'value' not in o:
                        errs.append(f'{label}: options 每项要有 value（label 可选）')
                        continue
                    values.append(str(o['value']))
                if values and default is not None and str(default) not in values:
                    errs.append(f'{label}: default={default!r} 不在 options 里')
        if t == 'input':
            vt = spec.get('value-type')
            if vt is not None and vt not in ('string', 'integer', 'number'):
                errs.append(f'{label}: value-type 只支持 string/integer/number，实为 {vt!r}')
            lo, hi = spec.get('minimum'), spec.get('maximum')
            for k, v in (('minimum', lo), ('maximum', hi)):
                if v is not None and not isinstance(v, (int, float)):
                    errs.append(f'{label}: {k} 应为数字')
            if isinstance(lo, (int, float)) and isinstance(hi, (int, float)) and lo > hi:
                errs.append(f'{label}: minimum 大于 maximum')
            if vt == 'integer' and default is not None:
                try:
                    int(str(default))
                except ValueError:
                    errs.append(f'{label}: value-type=integer 但 default={default!r} 不是整数')

    used = set()
    for s in iter_strings(data):
        for m in ARG_USE.finditer(s):
            used.add(m.group(1))
    unknown = sorted(used - set(args))
    for u in unknown:
        errs.append(f'正文引用了 ${{args.{u}}}，但 arguments 里没有这个参数')
    for name in args:
        if name not in used:
            errs.append(f'arguments.{name} 声明了但正文没用到（表单项不会有作用）')
    return errs


def check_file(path, network=False):
    errs = []
    try:
        data = yaml.safe_load(open(path, encoding='utf-8'))
    except Exception as e:
        return [f'YAML 解析失败: {e}']
    if not isinstance(data, dict):
        return ['根节点不是映射']

    for k in REQUIRED:
        if not data.get(k):
            errs.append(f'缺少 {k}')
    errs.extend(check_arguments(data))

    http = data.get('http') or {}
    if not isinstance(http, dict):
        errs.append('http 段不是映射')
        http = {}

    providers = data.get('script-providers') or {}
    if not isinstance(providers, dict):
        errs.append('script-providers 不是映射')
        providers = {}

    for key in ('mitm', 'url-rewrite', 'header-rewrite', 'body-rewrite'):
        v = http.get(key)
        if v is not None and not isinstance(v, list):
            errs.append(f'http.{key} 应为列表')

    scripts = http.get('script') or []
    if not isinstance(scripts, list):
        errs.append('http.script 应为列表')
        scripts = []
    for i, s in enumerate(scripts):
        if not isinstance(s, dict):
            errs.append(f'script[{i}] 不是映射')
            continue
        name = s.get('name')
        if not name:
            errs.append(f'script[{i}] 缺少 name')
        elif name not in providers:
            errs.append(f'script[{i}] 的 name={name} 在 script-providers 里不存在')
        if s.get('type') not in SCRIPT_TYPES:
            errs.append(f'script[{i}] type 应为 request/response，实为 {s.get("type")}')
        if not s.get('match'):
            errs.append(f'script[{i}] 缺少 match')

    cron = (data.get('cron') or {}).get('script') or []
    for i, c in enumerate(cron):
        n = c.get('name')
        if n not in providers:
            errs.append(f'cron[{i}] 的 name={n} 在 script-providers 里不存在')
        if not c.get('cron'):
            errs.append(f'cron[{i}] 缺少 cron 表达式')

    mocks = data.get('mock') or []
    if mocks and not isinstance(mocks, list):
        errs.append('mock 应为列表')
    for i, mk in enumerate(mocks if isinstance(mocks, list) else []):
        if not isinstance(mk, dict) or not mk.get('match'):
            errs.append(f'mock[{i}] 缺少 match')

    # 名字里写了 v9 这类版本号时，必须和脚本地址的 ?vN 对得上，避免装完分不清版本
    nv = re.search(r'\bv(\d+)\b', str(data.get('name') or ''))
    if nv and providers:
        vers = set()
        for p in providers.values():
            mm = re.search(r'\?v(\d+)$', str((p or {}).get('url') or ''))
            if mm:
                vers.add(mm.group(1))
        if vers and nv.group(1) not in vers:
            errs.append(f'名字里的 v{nv.group(1)} 与脚本地址的 '
                        + '/'.join('v' + v for v in sorted(vers)) + ' 不一致')

    if network:
        for name, p in providers.items():
            url = (p or {}).get('url')
            if not isinstance(url, str) or not url.startswith('https://'):
                errs.append(f'provider {name} 的 url 不是 https')
                continue
            last = None
            for attempt in range(2):
                try:
                    req = urllib.request.Request(url, method='GET', headers={'User-Agent': 'check-overrides'})
                    with urllib.request.urlopen(req, timeout=20) as r:
                        if r.status == 200:
                            last = None
                            break
                        last = f'返回 {r.status}'
                except Exception as e:
                    last = f'不可访问: {e}'
                time.sleep(2)
            if last:
                errs.append(f'provider {name} {last}')

    return errs


def main():
    network = '--network' in sys.argv
    files = sorted(
        glob.glob(os.path.join(ROOT, 'stash', '*.stoverride'))
        + glob.glob(os.path.join(ROOT, 'docs', 'stash', '*.stoverride'))
    )
    if not files:
        print('没有找到任何 .stoverride')
        return 1
    if network:
        # docs/stash 是 stash 的镜像，联网检查只跑一遍，省一半时间
        seen, uniq = set(), []
        for f in files:
            slug = os.path.basename(f)
            if slug in seen:
                continue
            seen.add(slug)
            uniq.append(f)
        files = uniq

    bad = 0
    hidden = hidden_slugs() if network else set()
    for f in files:
        slug = os.path.basename(f)[:-len('.stoverride')]
        errs = check_file(f, network and slug not in hidden)
        if errs:
            bad += 1
            print(f'\n✗ {os.path.relpath(f, ROOT)}')
            for e in errs:
                print(f'    - {e}')
    print(f'\n检查 {len(files)} 个覆写，{len(files) - bad} 通过，{bad} 有问题')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
