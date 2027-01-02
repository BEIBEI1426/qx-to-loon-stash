#!/usr/bin/env python3
"""给本仓库自带的签到脚本插一段「签到战报上报」钩子。

MaYIHEI/paperclip 的脚本会写 checkin_registry + <key>_status，「签到汇总」靠它出
一条通知和战报页。本仓库自己的脚本（QX 转来的）没有这套协议，这里在文件开头注入
一段包装 $notify / $notification.post 的钩子，跑完自动登记，不改脚本本身的逻辑。

用法:
    python scripts/add-report-hook.py          # 注入/更新钩子并升 provider 版本号
    python scripts/add-report-hook.py --check  # 只检查是否都插好了
"""
import glob
import os
import re
import sys

import yaml

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MARK = '/* --- 签到战报上报（added by BEIBEI1426，勿删） --- */'
END = '})();\n'

HOOK = MARK + '''
(function () {
  var g = (typeof globalThis !== "undefined") ? globalThis : this;
  var KEY = "__KEY__", NAME = "__NAME__", AUTHOR = "beiqiu";
  var lastT = 0;
  function rd(k) {
    try {
      if (g.$prefs && g.$prefs.valueForKey) return g.$prefs.valueForKey(k);
      if (g.$persistentStore) return g.$persistentStore.read(k);
    } catch (e) {}
    return null;
  }
  function wr(v, k) {
    try {
      if (g.$prefs && g.$prefs.setValueForKey) return g.$prefs.setValueForKey(v, k);
      if (g.$persistentStore) return g.$persistentStore.write(v, k);
    } catch (e) {}
  }
  function register() {
    var reg = {};
    try { reg = JSON.parse(rd("checkin_registry") || "{}") || {}; } catch (e) { reg = {}; }
    reg[KEY + "_status"] = { name: NAME, author: AUTHOR, run: "http://1.1.1.1/checkin/" + KEY };
    wr(JSON.stringify(reg), "checkin_registry");
  }
  function report(s, b) {
    var now = Date.now();
    if (now - lastT < 1500) return;
    lastT = now;
    var txt = String(s || "") + " " + String(b || "");
    register();
    // 抓 Cookie/凭证 的提示不算签到结果
    if (/获取成功|已获取|已保存|参数获取|抓取成功|已抓到|已捕获/.test(txt)) {
      wr(String(now), KEY + "_ck"); // 抓取时间，抓取总览页用
      return;
    }
    var state = "ok";
    if (/失效|过期|重新抓|重新获取|未获取|缺少/.test(txt)) state = "cookie";
    else if (/❌|失败|异常|错误/.test(txt)) state = "fail";
    wr(JSON.stringify({
      v: 1, t: now, name: NAME, author: AUTHOR, s: state,
      msg: String(s || "").slice(0, 120),
      asset: String(b || "").replace(/\\s*\\n\\s*/g, " · ").slice(0, 200)
    }), KEY + "_status");
  }
  try {
    var origNotify = g.$notify;
    if (typeof origNotify === "function") {
      g.$notify = function (t, s, b, o) {
        try { report(s, b); } catch (e) {}
        return origNotify.apply(this, arguments);
      };
    }
    var np = g.$notification;
    if (np && typeof np.post === "function" && !np.__reportHooked) {
      var origPost = np.post;
      np.post = function (t, s, b, o) {
        try { report(s, b); } catch (e) {}
        return origPost.apply(np, arguments);
      };
      np.__reportHooked = true;
    }
  } catch (e) {}

  /* --- 随机时段：定时任务带 argument=zw=1 时，每天在 08:00-12:00 里随机挑一个 20 分钟档 --- */
  try {
    var ARG = (typeof g.$argument !== "undefined") ? String(g.$argument == null ? "" : g.$argument) : "";
    var inHttp = (typeof g.$request !== "undefined" && g.$request) || (typeof g.$response !== "undefined" && g.$response);
    if (!inHttp && ARG.indexOf("zw") >= 0) {
      var nw = new Date();
      var mins = nw.getHours() * 60 + nw.getMinutes();
      var W0 = 480, W1 = 720, STEP = 20;      // 08:00 - 12:00
      var total = Math.floor((W1 - W0) / STEP);
      var skip = mins < W0;
      if (mins >= W0) {
        var slot = mins >= W1 ? total - 1 : Math.floor((mins - W0) / STEP);
        var dnum = nw.getFullYear() * 10000 + (nw.getMonth() + 1) * 100 + nw.getDate();
        var zk = KEY + "_zw";
        var rec = null;
        try { rec = JSON.parse(rd(zk) || "null"); } catch (e) { rec = null; }
        if (!rec || rec.d !== dnum) {
          rec = { d: dnum, s: Math.floor(Math.random() * total) };
          wr(JSON.stringify(rec), zk);
        }
        if (mins < W1 && slot < rec.s) skip = true;   // 还没轮到今天的档，错过就顺延到下一档
      }
      if (skip) {
        var noop = function () {};
        var failCb = function (o, cb) { if (typeof cb === "function") cb("zw-skip"); };
        try { g.$notify = noop; } catch (e) {}
        try { g.$notification = { post: noop }; } catch (e) {}
        try { g.$task = { fetch: function () { return Promise.reject("zw-skip"); } }; } catch (e) {}
        try { g.$httpClient = { get: failCb, post: failCb, put: failCb, delete: failCb }; } catch (e) {}
        try { if (typeof g.$done === "function") g.$done(); } catch (e) {}
      }
    }
  } catch (e) {}
})();
'''


def targets():
    """sign 分类、指向本地 scripts/*.js 的覆写 -> (脚本文件名 -> (slug, 中文名))"""
    out = {}
    for path in sorted(glob.glob(os.path.join(ROOT, 'stash', '*.stoverride'))):
        with open(path, encoding='utf-8') as f:
            data = yaml.safe_load(f) or {}
        if data.get('category') != 'sign':
            continue
        name = str(data.get('name') or '')
        if 'MaYIHEI' in name:
            continue
        slug = os.path.basename(path)[:-len('.stoverride')]
        if slug.startswith(('probe', 'min-', 'cron-', 'notify', 'cktest')):
            continue
        cn = name.split('·')[0].strip()
        for _, v in (data.get('script-providers') or {}).items():
            m = re.search(r'/scripts/([A-Za-z0-9_.-]+\.js)(\?v(\d+))?$', (v or {}).get('url', ''))
            if m and m.group(1) not in out:
                out[m.group(1)] = (slug, cn)
    return out


def patch_script(path, slug, cn):
    with open(path, encoding='utf-8') as f:
        src = f.read()
    block = HOOK.replace('__KEY__', slug).replace('__NAME__', cn.replace('"', ''))
    if MARK in src:
        start = src.index(MARK)
        end = src.index(END, start) + len(END)
        new = src[:start] + block + src[end:]
    else:
        anchor = src.find('/* --- QX API compatibility shim')
        if anchor >= 0:
            cut = src.index(END, anchor) + len(END)
        else:
            cut = 0
        new = src[:cut] + ('' if cut == 0 else '\n') + block + src[cut:]
    if new != src:
        with open(path, 'w', encoding='utf-8', newline='\n') as f:
            f.write(new)
    return new != src


def bump_versions(changed):
    """改过的脚本把 provider 的 ?vN 升一档，让 Stash 重新拉取。"""
    hits = 0
    for path in glob.glob(os.path.join(ROOT, 'stash', '*.stoverride')):
        with open(path, encoding='utf-8') as f:
            src = f.read()
        orig = src
        for fn in changed:
            pat = re.compile(r'(/scripts/' + re.escape(fn) + r')\?v(\d+)')
            src = pat.sub(lambda m: f'{m.group(1)}?v{int(m.group(2)) + 1}', src)
            plain = re.compile(r'(/scripts/' + re.escape(fn) + r')(?=["\s]|$)')
            src = plain.sub(r'\1?v2', src)
        if src != orig:
            with open(path, 'w', encoding='utf-8', newline='\n') as f:
                f.write(src)
            hits += 1
    return hits


def main():
    check_only = '--check' in sys.argv
    tgt = targets()
    missing, changed = [], []
    for fn, (slug, cn) in sorted(tgt.items()):
        path = os.path.join(ROOT, 'scripts', fn)
        if not os.path.exists(path):
            missing.append(fn)
            continue
        with open(path, encoding='utf-8') as f:
            src = f.read()
        if check_only:
            if MARK not in src:
                missing.append(fn)
            continue
        if patch_script(path, slug, cn):
            changed.append(fn)
    if check_only:
        if missing:
            print('未插入钩子: ' + ', '.join(missing))
            return 1
        print(f'{len(tgt)} 个脚本都已插入钩子')
        return 0
    bumped = bump_versions(changed) if changed else 0
    print(f'插入钩子 {len(changed)} 个: ' + ', '.join(changed))
    if bumped:
        print(f'升级 provider 版本号的覆写 {bumped} 个')
    if missing:
        print('文件不存在跳过: ' + ', '.join(missing))
    return 0


if __name__ == '__main__':
    sys.exit(main())
