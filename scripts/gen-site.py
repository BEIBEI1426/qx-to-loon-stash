#!/usr/bin/env python3
"""从 stash/*.stoverride 生成导览页 docs/index.html。

用法:
    python scripts/gen-site.py          # 写入 docs/index.html
    python scripts/gen-site.py --check  # 只校验页面是否与源文件一致（CI 用）

页面上每个条目都直接来自覆写文件本身（name / desc / category / author / arguments），
新增或修改覆写后重跑本脚本即可，不需要手改 HTML。
"""
import glob
import json
import os
import sys

import yaml

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONFIG_PATH = os.path.join(ROOT, 'scripts', 'site-config.json')
OUT_PATH = os.path.join(ROOT, 'docs', 'index.html')
SRC_DIR = os.path.join(ROOT, 'stash')
MIRROR_DIR = os.path.join(ROOT, 'docs', 'stash')

CAT_LABEL = {
    'all': '全部',
    'sign': '签到',
    'ad': '去广告',
    'vip': '会员',
    'tool': '工具',
    'bundle': '合集',
}
CAT_ORDER = ['all', 'sign', 'ad', 'vip', 'tool', 'bundle']


def load_config():
    with open(CONFIG_PATH, encoding='utf-8') as f:
        return json.load(f)


def parse_name(raw):
    """'壹品仓每日签到 · @beiqiu88 · 逆向签名' -> (标题, 作者, 标签)"""
    parts = [p.strip() for p in str(raw or '').split('·') if p.strip()]
    if not parts:
        return '', '', ''
    title = parts[0]
    author = ''
    tag = ''
    for p in parts[1:]:
        if p.startswith('@') and not author:
            author = p
        elif not tag:
            tag = p
    return title, author, tag


def desc_lines(desc):
    if not desc:
        return []
    out = []
    for line in str(desc).splitlines():
        line = line.strip()
        if not line or line == '|-':
            continue
        if line.startswith('- '):
            line = line[2:].strip()
        out.append(line)
    return out


def collect(cfg):
    hidden = set(cfg.get('hidden') or [])
    mini = set(cfg.get('mini') or [])
    icons_dir = os.path.join(ROOT, 'docs', 'icons')
    items = []
    for path in sorted(glob.glob(os.path.join(ROOT, 'stash', '*.stoverride'))):
        slug = os.path.basename(path)[:-len('.stoverride')]
        if slug in hidden:
            continue
        try:
            with open(path, encoding='utf-8') as f:
                data = yaml.safe_load(f) or {}
        except Exception as e:  # YAML 坏掉就跳过，交给 check_overrides.py 报错
            print(f'! 跳过 {slug}: {e}', file=sys.stderr)
            continue
        if not isinstance(data, dict):
            continue
        title, author, tag = parse_name(data.get('name'))
        author = author or str(data.get('author') or '')
        desc = desc_lines(data.get('desc'))
        params = []
        for key, p in (data.get('arguments') or {}).items():
            if not isinstance(p, dict):
                continue
            params.append({
                'k': key,
                't': str(p.get('title') or key),
                'd': str(p.get('description') or ''),
                'v': str(p.get('default', '')),
                'type': str(p.get('type') or ''),
                'n': len(p.get('options') or []),
            })
        items.append({
            'slug': slug,
            'name': title,
            'author': author,
            'tag': tag,
            'cat': str(data.get('category') or 'tool'),
            'kind': 'mp' if slug in mini else 'app',
            'desc': desc,
            'params': params,
            'date': str(data.get('version') or data.get('date') or ''),
            'icon': os.path.exists(os.path.join(icons_dir, slug + '.webp')),
        })
    order = {c: i for i, c in enumerate(CAT_ORDER)}
    items.sort(key=lambda x: (order.get(x['cat'], 99), -len(x['params']), x['slug']))
    return items


HTML_HEAD = '''<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>__TITLE__</title>
<style>
:root{--bg:#f5f7fb;--card:#fff;--ink:#16283d;--mut:#6b7f95;--line:#e4eaf3;--blue:#0a67d0;--pale:#eaf3ff;--green:#0f8a5f;--pgreen:#e6f6ef}
*{box-sizing:border-box}
body{margin:0;font:15px/1.55 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;background:var(--bg);color:var(--ink)}
header{padding:20px 16px 8px}
h1{margin:0 0 6px;font-size:20px;letter-spacing:.2px}
p.sub{margin:0;color:var(--mut);font-size:13px}
.links{margin-top:10px;display:flex;gap:8px;flex-wrap:wrap}
.links a{font-size:12px;color:var(--blue);text-decoration:none;background:var(--pale);border-radius:999px;padding:5px 11px}
section.pick{padding:14px 16px 4px}
.shots{display:flex;gap:8px;padding:12px 16px 2px;flex-wrap:wrap}
.shot{flex:1 1 220px;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:10px 12px;text-decoration:none;color:var(--ink);display:block;min-width:0}
.shot b{display:block;font-size:14px;color:var(--blue)}
.shot small{display:block;color:var(--mut);font-size:12px;margin-top:2px;line-height:1.45}
.shotnote{padding:6px 16px 0;color:var(--mut);font-size:11.5px}
.pickhead{display:flex;align-items:baseline;gap:8px;margin-bottom:8px}
.pickhead b{font-size:15px;white-space:nowrap}
.pickhead span{font-size:12px;color:var(--mut)}
#features{display:grid;gap:8px}
@media(min-width:640px){#features{grid-template-columns:1fr 1fr}}
.feat{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:11px 12px;display:flex;align-items:center;gap:10px;min-width:0}
.feat .t{flex:1 1 0;min-width:0}
.feat .t .row1{margin:0}
.feat .t .row1 b{font-size:14px}
.feat .t small{color:var(--mut);font-size:12px;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bar{position:sticky;top:0;z-index:3;background:var(--bg);padding:10px 16px 12px;border-bottom:1px solid var(--line)}
.searchrow{display:flex;gap:8px;align-items:center}
#q{flex:1 1 auto;min-width:0;border:1px solid var(--line);background:var(--card);border-radius:12px;padding:10px 13px;font-size:14px;color:var(--ink);outline:none}
#newbtn{flex:none;border:1px solid var(--line);background:var(--card);color:var(--mut);border-radius:12px;padding:10px 12px;font-size:13px;font-weight:600}
#newbtn.on{background:#0f8a5f;border-color:#0f8a5f;color:#fff}
.chipdate{font-size:11px;color:#0f8a5f;background:var(--pgreen);border-radius:999px;padding:2px 7px;margin-right:4px}
#q:focus{border-color:#b9d4f5}
.chips{display:flex;gap:7px;overflow:auto;margin-top:9px;padding-bottom:2px}
.chips button{flex:none;border:1px solid var(--line);background:var(--card);color:var(--mut);border-radius:999px;padding:6px 13px;font-size:13px}
.chips button.on{background:var(--ink);color:#fff;border-color:var(--ink)}
.chips.kind button.on{background:#6b3fa0;border-color:#6b3fa0}
.badge{font-size:11px;color:#6b3fa0;background:#f3e9fb;border-radius:999px;padding:2px 7px}
#list{padding:12px 16px 30px;display:grid;gap:9px}
@media(min-width:760px){#list{grid-template-columns:1fr 1fr}}
.card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:12px 13px;display:flex;gap:11px;min-width:0}
.ico{width:40px;height:40px;flex:none;border-radius:11px;background:#eef2f8;overflow:hidden;display:flex;align-items:center;justify-content:center;font-weight:700;color:#93a6bb;font-size:16px}
.ico img{width:100%;height:100%;object-fit:cover;display:block}
.body{flex:1 1 0;min-width:0}
#features>*,#list>*{min-width:0}
.row1{display:flex;align-items:baseline;gap:6px;flex-wrap:wrap}
.row1 b{font-size:15px}
.au{font-size:11px;color:var(--mut);background:#f1f5fa;border-radius:999px;padding:2px 7px}
.tag{font-size:11px;color:#7a6a2f;background:#fdf6e3;border-radius:999px;padding:2px 7px}
.desc{margin:5px 0 0;color:var(--mut);font-size:12.5px}
.desc div{overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.pbox{margin-top:6px;font-size:12px;color:var(--green);background:var(--pgreen);border-radius:10px;padding:6px 9px}
.pbox b{font-weight:600}
.acts{display:flex;flex-direction:column;gap:6px;flex:none;justify-content:center}
.acts a,.acts button{border:0;border-radius:10px;padding:7px 12px;font-size:12.5px;font-weight:600;cursor:pointer;text-align:center;text-decoration:none;white-space:nowrap}
.cp{background:var(--pale);color:var(--blue)}
.inst{background:var(--ink);color:#fff}
.empty{padding:26px 4px;color:var(--mut);font-size:13px;text-align:center;grid-column:1/-1}
footer{padding:0 16px 34px;color:var(--mut);font-size:12px;line-height:1.7}
.toast{position:fixed;left:0;right:0;bottom:26px;margin:auto;width:max-content;max-width:88%;background:#132d46f2;color:#fff;padding:11px 18px;border-radius:14px;font-size:14px;opacity:0;pointer-events:none;transition:opacity .18s}
.toast.on{opacity:1}
</style>
</head>
<body>
<header>
  <h1>__TITLE__</h1>
  <p class="sub">__SUBTITLE__</p>
  <div class="links">
    <a href="__CHANNEL__" target="_blank" rel="noopener">频道 __CHANNELNAME__</a>
    <a href="__REPO__" target="_blank" rel="noopener">GitHub 仓库</a>
    <a href="__RAW__/README.md" target="_blank" rel="noopener">说明</a>
  </div>
</header>

<div class="shots" id="shots"></div>
<p class="shotnote">战报页要装了「签到汇总」覆写才能打开，地址是本机拦截的 1.1.1.1，不联网。</p>

<section class="pick">
  <div class="pickhead"><b>推荐先装</b><span>点「安装」直接进 Stash，没反应就用「复制」手动添加</span></div>
  <div id="features"></div>
</section>

<div class="bar">
  <div class="searchrow">
    <input id="q" type="search" placeholder="搜索：应用名 / 作者 / 功能" autocomplete="off">
    <button id="newbtn" type="button">最新</button>
  </div>
  <div class="chips kind" id="kinds"></div>
  <div class="chips" id="chips"></div>
</div>
<main id="list"></main>
<footer>
  共 __COUNT__ 条覆写，本页由 <code>scripts/gen-site.py</code> 按 <code>stash/</code> 目录自动生成，最后更新 __UPDATED__。<br>
  脚本地址带版本号（?vN），覆写更新后在 Stash 覆写页下拉刷新即可。
</footer>
<div class="toast" id="toast"></div>
<script>
const RAW = __RAWJSON__;
const ITEMS = __DATA__;
const FEATURED = __FEATURED__;
const CATS = __CATS__;
const SHORTCUTS = __SHORTCUTS__;
const KINDS = [['all', '全部'], ['app', 'App'], ['mp', '小程序']];
</script>
<script>
(function () {
  var list = document.getElementById('list');
  var chips = document.getElementById('chips');
  var kinds = document.getElementById('kinds');
  var toast = document.getElementById('toast');
  var q = document.getElementById('q');
  var newbtn = document.getElementById('newbtn');
  var cat = 'all';
  var kind = 'all';
  var byNew = false;

  function say(t) {
    toast.textContent = t;
    toast.classList.add('on');
    clearTimeout(say.t);
    say.t = setTimeout(function () { toast.classList.remove('on'); }, 1800);
  }

  function urlOf(it) { return RAW + '/stash/' + it.slug + '.stoverride'; }
  function instOf(it) { return 'stash://install-override?url=' + encodeURIComponent(urlOf(it)); }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function iconOf(it) {
    var box = el('div', 'ico');
    if (it.icon) {
      var img = document.createElement('img');
      img.src = 'icons/' + it.slug + '.webp';
      img.alt = '';
      img.loading = 'lazy';
      box.appendChild(img);
    } else {
      box.textContent = (it.name || '?').trim().charAt(0);
    }
    return box;
  }

  function actions(it) {
    var acts = el('div', 'acts');
    var a = el('a', 'inst', '安装');
    a.href = instOf(it);
    var b = el('button', 'cp', '复制');
    b.dataset.url = urlOf(it);
    acts.appendChild(a);
    acts.appendChild(b);
    return acts;
  }

  function card(it) {
    var c = el('div', 'card');
    c.appendChild(iconOf(it));
    var body = el('div', 'body');
    var row = el('div', 'row1');
    row.appendChild(el('b', null, it.name));
    if (it.author) row.appendChild(el('span', 'au', it.author));
    if (it.kind === 'mp') row.appendChild(el('span', 'badge', '小程序'));
    if (it.tag) row.appendChild(el('span', 'tag', it.tag));
    body.appendChild(row);
    if (it.desc.length) {
      var d = el('div', 'desc');
      var line = el('div');
      if (byNew && it.date) line.appendChild(el('span', 'chipdate', String(it.date).slice(5)));
      line.appendChild(document.createTextNode(it.desc.join(' · ')));
      d.appendChild(line);
      body.appendChild(d);
    }
    if (it.params.length) {
      var p = el('div', 'pbox');
      var names = it.params.map(function (x) { return x.t + (x.v !== '' ? '（' + x.v + '）' : ''); });
      p.appendChild(el('b', null, '可调参数 ' + it.params.length + ' 项：'));
      p.appendChild(document.createTextNode(names.join('、')));
      body.appendChild(p);
    }
    c.appendChild(body);
    c.appendChild(actions(it));
    return c;
  }

  function matches(it, word) {
    if (!word) return true;
    var hay = [it.name, it.author, it.tag, it.slug, it.desc.join(' '), (it.params || []).map(function (p) { return p.t; }).join(' ')].join(' ').toLowerCase();
    return hay.indexOf(word) >= 0;
  }

  function render() {
    var word = (q.value || '').trim().toLowerCase();
    var rows = ITEMS.filter(function (it) {
      return (cat === 'all' || it.cat === cat) &&
        (kind === 'all' || it.kind === kind) && matches(it, word);
    });
    if (byNew) rows = rows.slice().sort(function (a, b) {
      return String(b.date || '').localeCompare(String(a.date || ''));
    });
    list.innerHTML = '';
    if (!rows.length) {
      list.appendChild(el('div', 'empty', '没有匹配的规则'));
      return;
    }
    rows.forEach(function (it) { list.appendChild(card(it)); });
  }

  function renderChips() {
    chips.innerHTML = '';
    CATS.forEach(function (c) {
      var n = c[0] === 'all' ? ITEMS.length : ITEMS.filter(function (i) { return i.cat === c[0]; }).length;
      var b = el('button', c[0] === cat ? 'on' : '', c[1] + ' ' + n);
      b.dataset.c = c[0];
      chips.appendChild(b);
    });
  }

  function renderKinds() {
    kinds.innerHTML = '';
    KINDS.forEach(function (k) {
      var n = k[0] === 'all' ? ITEMS.length : ITEMS.filter(function (i) { return i.kind === k[0]; }).length;
      var b = el('button', k[0] === kind ? 'on' : '', k[1] + ' ' + n);
      b.dataset.k = k[0];
      kinds.appendChild(b);
    });
  }

  function renderFeatures() {
    var box = document.getElementById('features');
    FEATURED.forEach(function (slug) {
      var it = ITEMS.filter(function (i) { return i.slug === slug; })[0];
      if (!it) return;
      var f = el('div', 'feat');
      f.appendChild(iconOf(it));
      var t = el('div', 't');
      var row = el('div', 'row1');
      row.appendChild(el('b', null, it.name));
      if (it.author) row.appendChild(el('span', 'au', it.author));
      t.appendChild(row);
      t.appendChild(el('small', null, it.desc[0] || it.slug));
      f.appendChild(t);
      var acts = el('div', 'acts');
      var a = el('a', 'inst', '安装');
      a.href = instOf(it);
      var b = el('button', 'cp', '复制');
      b.dataset.url = urlOf(it);
      acts.appendChild(a);
      acts.appendChild(b);
      f.appendChild(acts);
      box.appendChild(f);
    });
  }

  function renderShots() {
    var box = document.getElementById('shots');
    if (!SHORTCUTS.length) { box.style.display = 'none'; return; }
    SHORTCUTS.forEach(function (s) {
      var a = document.createElement('a');
      a.className = 'shot';
      a.href = s.url;
      a.target = '_blank';
      a.rel = 'noopener';
      a.appendChild(el('b', null, s.label));
      if (s.desc) a.appendChild(el('small', null, s.desc));
      box.appendChild(a);
    });
  }

  function onClick(e) {
    var cp = e.target.closest('button.cp');
    if (!cp) return;
    var url = cp.dataset.url;
    var done = function () { say('已复制：' + url); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done, function () { say('复制失败，长按选择：' + url); });
    } else {
      say('复制失败，长按选择：' + url);
    }
  }

  chips.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    cat = b.dataset.c;
    renderChips();
    render();
  });
  kinds.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    kind = b.dataset.k;
    renderKinds();
    render();
  });
  document.addEventListener('click', onClick);
  q.addEventListener('input', render);
  newbtn.addEventListener('click', function () {
    byNew = !byNew;
    newbtn.classList.toggle('on', byNew);
    render();
  });
  renderChips();
  renderKinds();
  renderShots();
  renderFeatures();
  render();
})();
</script>
</body>
</html>
'''


def build_html(cfg, items):
    data = [{
        'slug': it['slug'],
        'name': it['name'],
        'author': it['author'],
        'tag': it['tag'],
        'cat': it['cat'],
        'kind': it['kind'],
        'date': it['date'],
        'desc': it['desc'][:3],
        'params': [{'t': p['t'], 'v': p['v']} for p in it['params']],
        'icon': it['icon'],
    } for it in items]
    cats = []
    for c in CAT_ORDER:
        if c == 'all':
            cats.append([c, CAT_LABEL[c]])
        elif any(it['cat'] == c for it in items):
            cats.append([c, CAT_LABEL[c]])
    for c in sorted(set(it['cat'] for it in items)):
        if c not in CAT_LABEL:
            cats.append([c, c])
    featured = [s for s in (cfg.get('featured') or []) if any(it['slug'] == s for it in items)]
    dates = sorted([it['date'] for it in items if it['date']])
    html = HTML_HEAD
    subs = {
        '__TITLE__': cfg.get('title', 'Stash 规则库'),
        '__SUBTITLE__': cfg.get('subtitle', ''),
        '__CHANNEL__': cfg.get('channel', '#'),
        '__CHANNELNAME__': cfg.get('channelName', ''),
        '__REPO__': cfg.get('repo', '#'),
        '__RAW__': cfg.get('rawBase', ''),
        '__COUNT__': str(len(items)),
        '__UPDATED__': dates[-1] if dates else '',
        '__RAWJSON__': json.dumps(cfg.get('rawBase', ''), ensure_ascii=False),
        '__DATA__': json.dumps(data, ensure_ascii=False, indent=0),
        '__FEATURED__': json.dumps(featured, ensure_ascii=False),
        '__CATS__': json.dumps(cats, ensure_ascii=False),
        '__SHORTCUTS__': json.dumps(cfg.get('shortcuts') or [], ensure_ascii=False),
    }
    for k, v in subs.items():
        html = html.replace(k, v)
    return html


def sync_mirror(check_only):
    """docs/stash/ 是 stash/ 的镜像（方便直接浏览 Pages 上的文件），保持一致。"""
    changed = []
    src_names = set()
    for path in sorted(glob.glob(os.path.join(SRC_DIR, '*.stoverride'))):
        name = os.path.basename(path)
        src_names.add(name)
        with open(path, 'rb') as f:
            data = f.read()
        dst = os.path.join(MIRROR_DIR, name)
        if os.path.exists(dst):
            with open(dst, 'rb') as f:
                if f.read() == data:
                    continue
        changed.append(name)
        if not check_only:
            with open(dst, 'wb') as f:
                f.write(data)
    stale = []
    for dst in sorted(glob.glob(os.path.join(MIRROR_DIR, '*.stoverride'))):
        name = os.path.basename(dst)
        if name not in src_names:
            stale.append(name)
            if not check_only:
                os.remove(dst)
    return changed, stale


def main():
    cfg = load_config()
    items = collect(cfg)
    html = build_html(cfg, items)
    check_only = '--check' in sys.argv
    old = None
    if os.path.exists(OUT_PATH):
        with open(OUT_PATH, encoding='utf-8') as f:
            old = f.read()
    changed, stale = sync_mirror(check_only)
    if check_only:
        ok = (old == html) and not changed and not stale
        if ok:
            print(f'站点已是最新（{len(items)} 条）')
            return 0
        if old != html:
            print('docs/index.html 与 stash/ 不一致')
        if changed:
            print('docs/stash/ 镜像未同步: ' + ', '.join(changed[:10]))
        if stale:
            print('docs/stash/ 有多余文件: ' + ', '.join(stale[:10]))
        print('请运行 python scripts/gen-site.py')
        return 1
    if old != html:
        with open(OUT_PATH, 'w', encoding='utf-8', newline='\n') as f:
            f.write(html)
        print(f'已写入 docs/index.html（{len(items)} 条，{len(html)} 字节）')
    else:
        print(f'无变化（{len(items)} 条）')
    if changed:
        print(f'已同步 docs/stash/ {len(changed)} 个文件')
    if stale:
        print(f'已删除 docs/stash/ 多余文件 {len(stale)} 个: ' + ', '.join(stale))
    return 0


if __name__ == '__main__':
    sys.exit(main())
