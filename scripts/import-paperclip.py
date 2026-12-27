#!/usr/bin/env python3
"""把 MaYIHEI/paperclip 脚本头部注释里的 ===== Stash ===== 段转成本仓库的 .stoverride。

上游把各端配置写在脚本注释里，Stash 段是完整可用的 YAML：cron / http.mitm /
http.script / script-providers。这里只做三件事：

1. 补本仓库的元数据（name/desc/author/homepage/icon/category/version/date）；
2. 把中文 provider 名换成 ascii slug，避免不同脚本重名；
3. 补 engine / max-size 等缺省项，并按需加 merge 参数开关。

用法:
    python scripts/import-paperclip.py --src <paperclip 仓库的本地路径>
    python scripts/import-paperclip.py --src ... --no-icons    # 不下载图标

图标来自上游 pin 仓库（脚本里 img_url 指向的地址），下载后转成 128px webp。
重新跑一次即可跟随上游更新。
"""
import argparse
import io
import os
import re
import sys
import urllib.request

import yaml

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STASH_DIR = os.path.join(ROOT, 'stash')
ICON_DIR = os.path.join(ROOT, 'docs', 'icons')
ICON_BASE = 'https://beibei1426.github.io/qx-to-loon-stash/icons'
RAW_BASE = 'https://raw.githubusercontent.com/MaYIHEI/paperclip/refs/heads/main'
TODAY = '2026-12-28'
AUTHOR = '@beiqiu88'
HOMEPAGE = 'https://github.com/BEIBEI1426/qx-to-loon-stash'

# (子目录, 目录名) -> (slug, 中文名, 分类)
CONTENT = {
    ('app', 'amap'): ('amap', '高德地图', 'sign'),
    ('app', 'baidunetdisk'): ('baidunetdisk', '百度网盘', 'sign'),
    ('app', 'camscanner'): ('camscanner', '扫描全能王', 'sign'),
    ('app', 'cmcc'): ('cmcc-pc', '中国移动', 'sign'),
    ('app', 'cmccbj'): ('cmccbj', '北京移动', 'sign'),
    ('app', 'dreame'): ('dreame', '追觅', 'sign'),
    ('app', 'hellobike'): ('hellobike-pc', '哈啰', 'sign'),
    ('app', 'heybox'): ('heybox', '小黑盒', 'sign'),
    ('app', 'ikang'): ('ikang', '爱康', 'sign'),
    ('app', 'laifen'): ('laifen', '徕芬', 'sign'),
    ('app', 'lhtj'): ('lhtj', '龙湖天街 App', 'sign'),
    ('app', 'linghu'): ('linghu', '灵狐灵购', 'sign'),
    ('app', 'lvcchong'): ('lvcchong', '驴充充', 'sign'),
    ('app', 'mihoyo'): ('mihoyo', '米游社', 'sign'),
    ('app', 'milottery'): ('milottery', '小米抽奖', 'sign'),
    ('app', 'mishop'): ('mishop', '小米商城', 'sign'),
    ('app', 'netease'): ('netease', '网易云音乐', 'sign'),
    ('app', 'newmixc'): ('newmixc', '一点万象', 'sign'),
    ('app', 'nodeseek'): ('nodeseek-pc', 'NodeSeek', 'sign'),
    ('app', 'pan1'): ('pan1', '123社区', 'sign'),
    ('app', 'pinduoduo'): ('pinduoduo-pc', '拼多多', 'sign'),
    ('app', 'qqmusic'): ('qqmusic-pc', 'QQ 音乐', 'sign'),
    ('app', 'sfexpress'): ('sfexpress', '顺丰速运', 'sign'),
    ('app', 'sgcc'): ('sgcc', '网上国网', 'sign'),
    ('app', 'smzdm'): ('smzdm-pc', '什么值得买', 'sign'),
    ('app', 'summary'): ('summary', '签到汇总', 'tool'),
    ('app', 'tenvideo'): ('tenvideo', '腾讯视频', 'sign'),
    ('app', 'tingtingfm'): ('tingtingfm', '听听FM', 'sign'),
    ('app', 'unicom'): ('unicom', '中国联通', 'sign'),
    ('app', 'wanda'): ('wanda', '万达电影', 'sign'),
    ('app', 'weibotalk'): ('weibotalk', '微博超话', 'sign'),
    ('app', 'wps'): ('wps', 'WPS', 'sign'),
    ('app', 'youpin'): ('youpin', '小米有品', 'sign'),
    ('miniprogram', 'bhg'): ('bhg', '北京华联', 'sign'),
    ('miniprogram', 'bibisheng'): ('bibisheng', '笔笔省', 'sign'),
    ('miniprogram', 'haidilao'): ('haidilao', '海底捞', 'sign'),
    ('miniprogram', 'huisheng'): ('huisheng', '惠省红包墙', 'sign'),
    ('miniprogram', 'lhtj'): ('lhtj-mp', '龙湖天街', 'sign'),
    ('miniprogram', 'linli'): ('linli', '林里', 'sign'),
    ('miniprogram', 'longde'): ('longde', '龙德广场', 'sign'),
    ('miniprogram', 'miniso'): ('miniso', '名创优品', 'sign'),
    ('miniprogram', 'ppmt'): ('ppmt', '泡泡玛特', 'sign'),
    ('miniprogram', 'songshan'): ('songshan', '松山棉店', 'sign'),
    ('miniprogram', 'tuhu'): ('tuhu-pc', '途虎养车', 'sign'),
    ('miniprogram', 'wedome'): ('wedome', '味多美', 'sign'),
    ('miniprogram', 'youzan'): ('youzan', '影视飓风', 'sign'),
}

CAT_WORD = {'sign': '签到', 'ad': '去广告', 'vip': '会员', 'tool': '工具'}

# 上游 Stash 段漏写的条目：签到汇总的战报页由 summary.js 自己响应请求
# （Surge 版是 type=http-request, pattern=^http:\/\/1\.1\.1\.1\/checkin\/report(\?|$)）
EXTRA_HTTP = {
    ('app', 'summary'): [{
        'name': 'summary',
        'match': r'^https?://(1\.1\.1\.1|one\.one\.one\.one)/checkin/(report|all)(\?|$)',
        'type': 'request',
        'engine': 'auto',
        'require-body': False,
        'max-size': 65536,
        'timeout': 10,
    }],
}

# 上游只写了 http://1.1.1.1。Safari 会把 http 升级成 https 并缓存那条 301，
# 所以这两个也要 MITM，否则刷新后仍然直接跳到 one.one.one.one 的 404。
EXTRA_MITM = {
    ('app', 'summary'): ['1.1.1.1', 'one.one.one.one'],
}


class BlockDumper(yaml.SafeDumper):
    """多行字符串用 | 块样式输出"""


def _str_presenter(dumper, data):
    if '\n' in data:
        return dumper.represent_scalar('tag:yaml.org,2002:str', data, style='|')
    return dumper.represent_scalar('tag:yaml.org,2002:str', data)


BlockDumper.add_representer(str, _str_presenter)


def stash_block(src):
    m = re.search(r'\* ===== Stash =====(.*?)\*/', src, re.S)
    if not m:
        return None
    lines = []
    for line in m.group(1).splitlines():
        s = line.strip()
        if s.startswith('*'):
            s = s[1:]
        lines.append(s.rstrip())
    try:
        data = yaml.safe_load('\n'.join(lines))
    except yaml.YAMLError as e:
        raise SystemExit(f'Stash 段不是合法 YAML: {e}')
    return data if isinstance(data, dict) else None


def human_cron(expr):
    parts = (expr or '').split()
    if len(parts) != 5:
        return None
    mi, hh, dom, mon, dow = parts
    step = re.fullmatch(r'0-59/(\d+)', mi)
    if step:
        if (hh, dom, mon, dow) == ('*', '*', '*', '*'):
            return f'每 {int(step.group(1))} 分钟'
        rng = re.fullmatch(r'(\d+)-(\d+)', hh)
        if rng and (dom, mon, dow) == ('*', '*', '*'):
            return f'{rng.group(1)}-{rng.group(2)} 点每 {int(step.group(1))} 分钟'
    if dom == '*' and mon == '*' and dow == '*' and mi.isdigit() and hh.isdigit():
        return f'每天 {int(hh):02d}:{int(mi):02d}'
    if mi == '*' and hh == '*' and dom == '*' and mon == '*' and dow == '*':
        return '每分钟'
    return None


def download_icon(url, slug):
    if not url:
        return None
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'import-paperclip'})
        with urllib.request.urlopen(req, timeout=20) as r:
            raw = r.read()
        from PIL import Image
        img = Image.open(io.BytesIO(raw)).convert('RGBA')
        img = img.resize((128, 128), Image.LANCZOS)
        out = os.path.join(ICON_DIR, slug + '.webp')
        img.save(out, 'WEBP', quality=85, method=6)
        return f'{ICON_BASE}/{slug}.webp'
    except Exception as e:
        print(f'  ! 图标下载失败 {slug}: {e}', file=sys.stderr)
        return None


def build(grp, name, src, with_icons):
    slug, cn, cat = CONTENT[(grp, name)]
    block = stash_block(src)
    if not block:
        raise SystemExit(f'{grp}/{name} 没有 Stash 段')
    main_url = f'{RAW_BASE}/{grp}/{name}/{name}.js'
    providers = dict(block.get('script-providers') or {})
    http = block.get('http') or {}
    entries = http.get('script') or []
    cron_entries = []
    cron = block.get('cron') or {}
    if isinstance(cron, dict):
        cron_entries = cron.get('script') or []
    for c in (block.get('cronjob') or []):
        cron_entries.append({'name': c.get('name'), 'cron': c.get('cronexp'),
                             'timeout': c.get('timeout', 60)})

    # provider 名 -> ascii 键，按首次出现顺序
    keys = {}
    order = []
    aux = 0
    for item in entries + cron_entries:
        n = item.get('name')
        if n and n not in keys:
            url = (providers.get(n) or {}).get('url') or main_url
            if url == main_url:
                key = slug
            else:
                key = f'{slug}-ck' if aux == 0 else f'{slug}-ck{aux}'
                aux += 1
            keys[n] = {'key': key, 'url': url, 'interval': (providers.get(n) or {}).get('interval', 86400)}
            order.append(n)
    if not order:
        keys[name] = {'key': slug, 'url': main_url, 'interval': 86400}
        order.append(name)

    use_arg = ('$argument' in src) and cat == 'sign'
    arg = 'merge=${args.merge}' if use_arg else None

    out_http = {}
    mitm = http.get('mitm') or []
    mitm = list(mitm) + [h for h in EXTRA_MITM.get((grp, name), []) if h not in mitm]
    if mitm:
        out_http['mitm'] = list(mitm)
        if http.get('mitm'):
            out_http['force-http-engine'] = list(http['mitm'])
    if entries:
        out_http['script'] = []
        for e in entries:
            item = {
                'name': keys[e['name']]['key'],
                'match': e.get('match'),
                'type': e.get('type', 'request'),
                'engine': e.get('engine', 'auto'),
                'require-body': bool(e.get('require-body')),
                'max-size': int(e.get('max-size') or 2097152),
                'timeout': int(e.get('timeout') or 20),
            }
            if arg:
                item['argument'] = arg
            out_http['script'].append(item)
    for extra in EXTRA_HTTP.get((grp, name), []):
        out_http.setdefault('script', []).append(dict(extra))

    # 战报页每行的「立即签到」：上游用 http://1.1.1.1/checkin/<自己> 触发一次现跑
    if name != 'summary':
        m_run = re.search(r'http://1\.1\.1\.1/checkin/([A-Za-z0-9_-]+)', src)
        if m_run:
            out_http.setdefault('script', []).append({
                'name': slug,
                'match': r'^https?://1\.1\.1\.1/checkin/' + m_run.group(1) + r'(\?|$)',
                'type': 'request',
                'engine': 'auto',
                'require-body': False,
                'max-size': 65536,
                'timeout': 120,
            })
            hosts = out_http.setdefault('mitm', [])
            if '1.1.1.1' not in hosts:
                hosts.append('1.1.1.1')

    out_cron = {}
    if cron_entries:
        out_cron['script'] = []
        for c in cron_entries:
            item = {'name': keys[c['name']]['key'], 'cron': c.get('cron'), 'timeout': int(c.get('timeout') or 60)}
            if arg:
                item['argument'] = arg
            out_cron['script'].append(item)

    out_prov = {}
    for n in order:
        v = keys[n]
        if v['key'] in out_prov:
            continue
        out_prov[v['key']] = {'url': v['url'], 'interval': v['interval']}

    # desc：全部用本仓库自己的说法，不搬上游文案
    desc = [f'- {CAT_WORD[cat]} · 来源 MaYIHEI/paperclip（TG @mayihei）· 自动转换']
    times = [human_cron(c.get('cron')) for c in cron_entries]
    if times and all(times):
        desc.append('- 定时：' + '、'.join(times))
    elif cron_entries:
        desc.append('- 定时：' + '、'.join(c.get('cron') for c in cron_entries))
    else:
        desc.append('- 只有抓登录态的请求脚本，没有定时任务')
    if entries:
        desc.append('- 首次按脚本头部注释里的路径打开一次对应页面，脚本自动抓登录态')

    title = f'{cn} {CAT_WORD[cat]}' if cat == 'sign' else cn
    data = {
        'name': f'{title} · @MaYIHEI',
        'desc': '\n'.join(desc),
        'author': AUTHOR,
        'homepage': HOMEPAGE,
    }
    m = re.search(r'img_url="([^"]+)"', src)
    icon_path = os.path.join(ICON_DIR, slug + '.webp')
    if os.path.exists(icon_path):
        icon = f'{ICON_BASE}/{slug}.webp'
    else:
        icon = download_icon(m.group(1), slug) if (with_icons and m) else None
    if icon:
        data['icon'] = icon
    data['category'] = cat
    data['version'] = TODAY
    data['date'] = TODAY
    if use_arg:
        data['arguments-version'] = 1
        data['arguments'] = {
            'merge': {
                'type': 'switch',
                'title': '统一通知',
                'description': '打开后本脚本不单独弹通知，结果写进签到索引，由「签到汇总」统一播报',
                'default': False,
            }
        }
    if out_http:
        data['http'] = out_http
    if out_cron:
        data['cron'] = out_cron
    data['script-providers'] = out_prov

    path = os.path.join(STASH_DIR, slug + '.stoverride')
    with open(path, 'w', encoding='utf-8', newline='\n') as f:
        yaml.dump(data, f, Dumper=BlockDumper, allow_unicode=True, sort_keys=False, width=10000)
    return slug


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--src', required=True, help='paperclip 仓库本地路径')
    ap.add_argument('--no-icons', action='store_true')
    args = ap.parse_args()
    os.makedirs(ICON_DIR, exist_ok=True)
    made, skipped = [], []
    for (grp, name), (slug, cn, cat) in CONTENT.items():
        path = os.path.join(args.src, grp, name, name + '.js')
        if not os.path.exists(path):
            skipped.append(f'{grp}/{name}（没有 {name}.js）')
            continue
        with open(path, encoding='utf-8') as f:
            src = f.read()
        if '已归档' in src[:600]:
            skipped.append(f'{grp}/{name}（上游已归档）')
            continue
        made.append(build(grp, name, src, not args.no_icons))
    print(f'生成 {len(made)} 个覆写：' + ', '.join(made))
    if skipped:
        print('跳过 ' + str(len(skipped)) + '：' + '；'.join(skipped))
    return 0


if __name__ == '__main__':
    sys.exit(main())
