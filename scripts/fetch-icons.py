#!/usr/bin/env python3
"""给还没有图标的覆写补图标。

优先从 App Store（iTunes 搜索 API，中国区）拿真实图标；小程序、工具类这些
商店里没有的，生成一个带首字的中文彩色图标，风格统一。

用法:
    python scripts/fetch-icons.py            # 缺啥补啥
    python scripts/fetch-icons.py --force    # 连已有的也重下
"""
import glob
import hashlib
import io
import json
import os
import re
import sys
import urllib.parse
import urllib.request

import yaml

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICON_DIR = os.path.join(ROOT, 'docs', 'icons')
ICON_BASE = 'https://beibei1426.github.io/qx-to-loon-stash/icons'

# slug -> (商店搜索词, 用来确认命中的关键字)
STORE = {
    'cmcc': ('中国移动', '中国移动'),
    'cmcc-sign': ('中国移动', '中国移动'),
    'cmcc-pure': ('中国移动', '中国移动'),
    'pdddk': ('拼多多', '拼多多'),
    'jdpure': ('京东', '京东'),
    'xiaodu-ad': ('小度', '小度'),
    'ypc': ('壹品仓', '壹品仓'),
    'suileyoo': ('随乐游', '随乐游'),
    'teld': ('特来电', '特来电'),
    't3cx': ('T3出行', 'T3'),
    'midea': ('美的', '美的'),
    'lbx': ('老百姓大药房', '老百姓'),
    'laichong': ('莱充', '莱充'),
    'laoniangjiu': ('老娘舅', '老娘舅'),
    'weigang': ('卫岗', '卫岗'),
    'ymxk': ('悦马星空', '悦马'),
    'alittle': ('一点点', '一点点'),
    'mlnb': ('茉莉奶白', '茉莉奶白'),
    'ncxs': ('奶茶先生', '奶茶'),
    'baidi': ('白帝订奶', '白帝'),
    'chenguang': ('晨光牛奶', '晨光'),
    'tangdaren': ('汤小嘟', '汤小嘟'),
    'gyrfalcon': ('Gyrfalcon', 'Gyrfalcon'),
    'cwkj': ('畅玩空间', '畅玩'),
    'xterm256': ('xTerm256', 'xTerm'),
    'guazi': ('瓜子影视', '瓜子'),
}

# 工具/合集类：商店里没有，用首字图标
LETTERS = {
    'panel': ('签', '#0A84FF'),
    'payment-direct': ('付', '#34C759'),
    'route-mitm': ('抓', '#FF9F0A'),
    'checkin-hub': ('览', '#5E5CE6'),
    'capture-commacube': ('逗', '#FF375F'),
    'capture-jiale': ('家', '#FF6B35'),
    'dhlf': ('逗', '#FF7A45'),
    'wxmini': ('小', '#32ADE6'),
    'xclean': ('X', '#8E8E93'),
    'heiliao': ('黑', '#1C1C1E'),
    'nodeseek': ('N', '#30D158'),
    'zz-bundle-ad': ('广', '#FF453A'),
    'zz-bundle-all': ('全', '#BF5AF2'),
    'zz-bundle-sign': ('签', '#0A84FF'),
    'zz-bundle-tool': ('具', '#FFD60A'),
    'zz-bundle-vip': ('V', '#FF9F0A'),
}

FONT_CANDIDATES = [
    r'C:\Windows\Fonts\msyh.ttc',
    r'C:\Windows\Fonts\msyhbd.ttc',
    r'C:\Windows\Fonts\simhei.ttf',
]


def store_icon(term, key):
    url = ('https://itunes.apple.com/search?term=' + urllib.parse.quote(term) +
           '&country=cn&entity=software&limit=8')
    req = urllib.request.Request(url, headers={'User-Agent': 'icon-fetch'})
    with urllib.request.urlopen(req, timeout=20) as r:
        data = json.loads(r.read().decode('utf-8'))
    for item in data.get('results') or []:
        name = str(item.get('trackName') or '')
        if key.lower() in name.lower():
            art = str(item.get('artworkUrl100') or '')
            if not art:
                continue
            return name, art.replace('100x100bb', '512x512bb')
    return None, None


def save_webp(raw, slug):
    from PIL import Image
    img = Image.open(io.BytesIO(raw)).convert('RGBA')
    img = img.resize((128, 128), Image.LANCZOS)
    out = os.path.join(ICON_DIR, slug + '.webp')
    img.save(out, 'WEBP', quality=88, method=6)
    return out


def letter_icon(slug, ch, color):
    from PIL import Image, ImageDraw, ImageFont
    size = 128
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=28, fill=color)
    font = None
    for fp in FONT_CANDIDATES:
        if os.path.exists(fp):
            try:
                font = ImageFont.truetype(fp, 64 if len(ch) == 1 else 52)
                break
            except Exception:
                continue
    if font is None:
        font = ImageFont.load_default()
    box = d.textbbox((0, 0), ch, font=font)
    d.text(((size - (box[2] - box[0])) / 2 - box[0], (size - (box[3] - box[1])) / 2 - box[1]),
           ch, font=font, fill='white')
    out = os.path.join(ICON_DIR, slug + '.webp')
    img.save(out, 'WEBP', quality=88, method=6)
    return out


def main():
    force = '--force' in sys.argv
    os.makedirs(ICON_DIR, exist_ok=True)
    cfg = json.load(open(os.path.join(ROOT, 'scripts', 'site-config.json'), encoding='utf-8'))
    hidden = set(cfg.get('hidden') or [])
    got, letters, failed = [], [], []
    for path in sorted(glob.glob(os.path.join(ROOT, 'stash', '*.stoverride'))):
        slug = os.path.basename(path)[:-len('.stoverride')]
        out = os.path.join(ICON_DIR, slug + '.webp')
        if os.path.exists(out) and not force:
            continue
        if slug in hidden:
            continue
        data = yaml.safe_load(open(path, encoding='utf-8')) or {}
        cn = str(data.get('name') or '').split('·')[0].strip()
        term, key = STORE.get(slug, (None, None))
        done = False
        if term:
            try:
                name, art = store_icon(term, key)
                if art:
                    req = urllib.request.Request(art, headers={'User-Agent': 'icon-fetch'})
                    with urllib.request.urlopen(req, timeout=25) as r:
                        save_webp(r.read(), slug)
                    got.append(f'{slug} ← {name}')
                    done = True
            except Exception as e:
                failed.append(f'{slug}: {e}')
        if not done and slug in LETTERS:
            ch, color = LETTERS[slug]
            letter_icon(slug, ch, color)
            letters.append(slug)
            done = True
        if not done:
            ch = (cn or slug)[0]
            color = '#' + hashlib.md5(slug.encode()).hexdigest()[:6]
            letter_icon(slug, ch, color)
            letters.append(slug)
    print(f'商店图标 {len(got)} 个:')
    for g in got:
        print('   ', g)
    print(f'首字图标 {len(letters)} 个: ' + ', '.join(letters))
    if failed:
        print('商店抓取失败: ' + '; '.join(failed))
    return 0


if __name__ == '__main__':
    sys.exit(main())
