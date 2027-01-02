/* --- QX API compatibility shim (added by converter) --- */
(function () {
  var g = (typeof globalThis !== 'undefined') ? globalThis : this;
  try {
    if (typeof g.$prefs === 'undefined' && typeof g.$persistentStore !== 'undefined') {
      g.$prefs = {
        valueForKey: function (k) { return g.$persistentStore.read(k); },
        setValueForKey: function (v, k) { return g.$persistentStore.write(v, k); },
        removeValueForKey: function (k) { return g.$persistentStore.write(null, k); }
      };
    }
    if (typeof g.$notify === 'undefined' && typeof g.$notification !== 'undefined') {
      g.$notify = function (t, s, b, o) { return g.$notification.post(t, s, b, o); };
    }
    if (typeof g.$task === 'undefined' && typeof g.$httpClient !== 'undefined') {
      g.$task = {
        fetch: function (o) {
          return new Promise(function (resolve, reject) {
            var method = (o && o.method ? o.method : 'GET').toUpperCase();
            var url = o.url, headers = o.headers || {}, body = o.body;
            var cb = function (err, resp, data) {
              if (err) { reject({ error: err }); return; }
              resp = resp || {};
              resolve({ statusCode: resp.status || resp.statusCode, headers: resp.headers || {}, body: data });
            };
            try {
              var req = { url: url, headers: headers };
              if (body !== undefined && body !== null) req.body = body;
              var fn = g.$httpClient[method.toLowerCase()] || g.$httpClient.get;
              try { fn.call(g.$httpClient, req, cb); }
              catch (e1) { fn.call(g.$httpClient, url, headers, body, cb); }
            } catch (e) { reject({ error: String(e) }); }
          });
        }
      };
    }
  } catch (e) {}
})();

/* --- 签到战报上报（added by BEIBEI1426，勿删） --- */
(function () {
  var g = (typeof globalThis !== "undefined") ? globalThis : this;
  var KEY = "ypc", NAME = "壹品仓每日签到", AUTHOR = "beiqiu";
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
      asset: String(b || "").replace(/\s*\n\s*/g, " · ").slice(0, 200)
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

/* ================= 壹品仓 每日签到 ================= */
var YPC_ARG = (typeof $argument !== "undefined" && $argument) ? String($argument) : "";
function ypcArgInt(name, def, max) {
  var m = YPC_ARG.match(new RegExp(name + "=(\\d+)"));
  if (!m) return def;
  var v = parseInt(m[1], 10);
  if (isNaN(v) || v < 0) return def;
  return Math.min(v, max);
}
var YPC_DRAW_MAX = ypcArgInt("draw", 2, 3);

var YPC = {
  KEY: 'base64:qC93ZPHeTNxh2SwB/DeOSb0zUwhHWHWHiU61ZDAPvdnOjkOYE=',
  VERSION: '5.13.0',
  STORE: 'ypc_store',
  BASE: 'https://ypc-services.shanghaicang.com.cn',
  API: 'https://ypc-services.shanghaicang.com.cn/activity-service/sign-in/confirm',
  LOTTERY_ID: '6551673'
};

function ypcMd5(str) {
  function rl(n, c) { return (n << c) | (n >>> (32 - c)); }
  function au(x, y) { var l = (x & 65535) + (y & 65535); var m = (x >> 16) + (y >> 16) + (l >> 16); return (m << 16) | (l & 65535); }
  function cmn(q, a, b, x, s, t) { return au(rl(au(au(a, q), au(x, t)), s), b); }
  function ff(a, b, c, d, x, s, t) { return cmn((b & c) | ((~b) & d), a, b, x, s, t); }
  function gg(a, b, c, d, x, s, t) { return cmn((b & d) | (c & (~d)), a, b, x, s, t); }
  function hh(a, b, c, d, x, s, t) { return cmn(b ^ c ^ d, a, b, x, s, t); }
  function ii(a, b, c, d, x, s, t) { return cmn(c ^ (b | (~d)), a, b, x, s, t); }
  function sb(s) {
    var i, bl = s.length * 8, i8 = s.length, nbl = ((i8 + 8) >> 6) + 1;
    var blk = new Array(nbl * 16);
    for (i = 0; i < nbl * 16; i++) blk[i] = 0;
    for (i = 0; i < i8; i++) blk[i >> 2] |= s.charCodeAt(i) << ((i % 4) * 8);
    blk[i >> 2] |= 128 << ((i % 4) * 8);
    blk[nbl * 16 - 2] = bl;
    blk[nbl * 16 - 1] = 0;
    return blk;
  }
  function utf8(s) {
    var o = '';
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c < 128) { o += String.fromCharCode(c); }
      else if (c < 2048) { o += String.fromCharCode(192 | (c >> 6), 128 | (c & 63)); }
      else if (c < 55296 || c >= 57344) { o += String.fromCharCode(224 | (c >> 12), 128 | ((c >> 6) & 63), 128 | (c & 63)); }
      else {
        i++;
        var c2 = s.charCodeAt(i);
        var cp = 65536 + (((c & 1023) << 10) | (c2 & 1023));
        o += String.fromCharCode(240 | (cp >> 18), 128 | ((cp >> 12) & 63), 128 | ((cp >> 6) & 63), 128 | (cp & 63));
      }
    }
    return o;
  }
  function hex(n) { var s = '', i; for (i = 0; i < 4; i++) { s += ('0' + ((n >> (i * 8)) & 255).toString(16)).slice(-2); } return s; }
  var x = sb(utf8(str));
  var a = 1732584193, b = -271733879, c = -1732584194, d = 271733878;
  for (var i = 0; i < x.length; i += 16) {
    var oa = a, ob = b, oc = c, od = d;
    a = ff(a, b, c, d, x[i + 0], 7, -680876936); d = ff(d, a, b, c, x[i + 1], 12, -389564586);
    c = ff(c, d, a, b, x[i + 2], 17, 606105819); b = ff(b, c, d, a, x[i + 3], 22, -1044525330);
    a = ff(a, b, c, d, x[i + 4], 7, -176418897); d = ff(d, a, b, c, x[i + 5], 12, 1200080426);
    c = ff(c, d, a, b, x[i + 6], 17, -1473231341); b = ff(b, c, d, a, x[i + 7], 22, -45705983);
    a = ff(a, b, c, d, x[i + 8], 7, 1770035416); d = ff(d, a, b, c, x[i + 9], 12, -1958414417);
    c = ff(c, d, a, b, x[i + 10], 17, -42063); b = ff(b, c, d, a, x[i + 11], 22, -1990404162);
    a = ff(a, b, c, d, x[i + 12], 7, 1804603682); d = ff(d, a, b, c, x[i + 13], 12, -40341101);
    c = ff(c, d, a, b, x[i + 14], 17, -1502002290); b = ff(b, c, d, a, x[i + 15], 22, 1236535329);
    a = gg(a, b, c, d, x[i + 1], 5, -165796510); d = gg(d, a, b, c, x[i + 6], 9, -1069501632);
    c = gg(c, d, a, b, x[i + 11], 14, 643717713); b = gg(b, c, d, a, x[i + 0], 20, -373897302);
    a = gg(a, b, c, d, x[i + 5], 5, -701558691); d = gg(d, a, b, c, x[i + 10], 9, 38016083);
    c = gg(c, d, a, b, x[i + 15], 14, -660478335); b = gg(b, c, d, a, x[i + 4], 20, -405537848);
    a = gg(a, b, c, d, x[i + 9], 5, 568446438); d = gg(d, a, b, c, x[i + 14], 9, -1019803690);
    c = gg(c, d, a, b, x[i + 3], 14, -187363961); b = gg(b, c, d, a, x[i + 8], 20, 1163531501);
    a = gg(a, b, c, d, x[i + 13], 5, -1444681467); d = gg(d, a, b, c, x[i + 2], 9, -51403784);
    c = gg(c, d, a, b, x[i + 7], 14, 1735328473); b = gg(b, c, d, a, x[i + 12], 20, -1926607734);
    a = hh(a, b, c, d, x[i + 5], 4, -378558); d = hh(d, a, b, c, x[i + 8], 11, -2022574463);
    c = hh(c, d, a, b, x[i + 11], 16, 1839030562); b = hh(b, c, d, a, x[i + 14], 23, -35309556);
    a = hh(a, b, c, d, x[i + 1], 4, -1530992060); d = hh(d, a, b, c, x[i + 4], 11, 1272893353);
    c = hh(c, d, a, b, x[i + 7], 16, -155497632); b = hh(b, c, d, a, x[i + 10], 23, -1094730640);
    a = hh(a, b, c, d, x[i + 13], 4, 681279174); d = hh(d, a, b, c, x[i + 0], 11, -358537222);
    c = hh(c, d, a, b, x[i + 3], 16, -722521979); b = hh(b, c, d, a, x[i + 6], 23, 76029189);
    a = hh(a, b, c, d, x[i + 9], 4, -640364487); d = hh(d, a, b, c, x[i + 12], 11, -421815835);
    c = hh(c, d, a, b, x[i + 15], 16, 530742520); b = hh(b, c, d, a, x[i + 2], 23, -995338651);
    a = ii(a, b, c, d, x[i + 0], 6, -198630844); d = ii(d, a, b, c, x[i + 7], 10, 1126891415);
    c = ii(c, d, a, b, x[i + 14], 15, -1416354905); b = ii(b, c, d, a, x[i + 5], 21, -57434055);
    a = ii(a, b, c, d, x[i + 12], 6, 1700485571); d = ii(d, a, b, c, x[i + 3], 10, -1894986606);
    c = ii(c, d, a, b, x[i + 10], 15, -1051523); b = ii(b, c, d, a, x[i + 1], 21, -2054922799);
    a = ii(a, b, c, d, x[i + 8], 6, 1873313359); d = ii(d, a, b, c, x[i + 15], 10, -30611744);
    c = ii(c, d, a, b, x[i + 6], 15, -1560198380); b = ii(b, c, d, a, x[i + 13], 21, 1309151649);
    a = ii(a, b, c, d, x[i + 4], 6, -145523070); d = ii(d, a, b, c, x[i + 11], 10, -1120210379);
    c = ii(c, d, a, b, x[i + 2], 15, 718787259); b = ii(b, c, d, a, x[i + 9], 21, -343485551);
    a = au(a, oa); b = au(b, ob); c = au(c, oc); d = au(d, od);
  }
  return hex(a) + hex(b) + hex(c) + hex(d);
}

function ypcLoad() {
  try { return JSON.parse($prefs.valueForKey(YPC.STORE) || '{}') || {}; } catch (e) { return {}; }
}

function ypcSave(o) {
  try { $prefs.setValueForKey(JSON.stringify(o), YPC.STORE); } catch (e) {}
}

function ypcNotify(sub, body) {
  try { $notify('壹品仓签到', sub || '', body || ''); } catch (e) { try { console.log('[ypc] ' + sub + ' ' + body); } catch (e2) {} }
}

function ypcRandom(n) {
  var chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  var s = '';
  for (var i = 0; i < n; i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
  return s;
}

function ypcBuildBody(token, bizDataObj) {
  var params = {
    version: YPC.VERSION,
    token: token,
    device: 'h5',
    timestamp: String(Math.floor(Date.now() / 1000)),
    touchid: 'h5',
    nonstr: ypcRandom(16),
    bizData: JSON.stringify(bizDataObj || {})
  };
  var parts = [];
  for (var k in params) parts.push(k + '=' + params[k]);
  var sign = ypcMd5(parts.sort().join('&') + YPC.KEY);
  params.sign = sign;
  return params;
}

function ypcSend(token, path, bizDataObj) {
  var body = ypcBuildBody(token, bizDataObj);
  return $task.fetch({
    url: YPC.BASE + path,
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'accept': '*/*',
      'timestamp': body.timestamp,
      'touchid': 'h5',
      'device': 'h5',
      'token': token,
      'origin': 'ypc-hybrid://ypch5.shanghaicang.com.cn',
      'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 YPCAPPUserAgent YPCAPPUserAgent'
    },
    body: JSON.stringify(body)
  }).then(function (r) {
    var d = {};
    try { d = JSON.parse(r.body || '{}'); } catch (e) {}
    return d;
  });
}

/* 抓取 token / deviceNo */
function ypcCapture() {
  var st = ypcLoad();
  var h = ($request && $request.headers) || {};
  var oldToken = st.token || '';
  var newToken = '';
  for (var k in h) {
    if (String(k).toLowerCase() === 'token') {
      var tok = String(h[k]);
      if (tok) { st.token = tok; newToken = tok; }
    }
  }
  try {
    var b = JSON.parse(($request && $request.body) || '{}');
    if (b && b.bizData) {
      var bd = JSON.parse(b.bizData);
      if (bd && bd.deviceNo) st.deviceNo = bd.deviceNo;
      if (bd && bd.id && /lottery/.test(String($request.url || ''))) st.lotteryId = String(bd.id);
    }
  } catch (e) {}
  ypcSave(st);
  // 登录态变化时提醒一次，避免静默失败
  if (newToken && newToken !== oldToken) {
    var tip = '登录态已获取' + (st.deviceNo ? '（含设备号）' : '，设备号待抓取');
    ypcNotify('壹品仓', tip + '\n之后每天 8:05 自动签到 + 抽奖');
  }
  return st;
}

/* 定时签到 */
function ypcTask() {
  var st = ypcLoad();
  if (!st.token || !st.deviceNo) {
    ypcNotify('尚未获取登录态', '打开壹品仓 App 进签到页一次，脚本会自动抓取');
    return Promise.resolve();
  }
  var lines = [];
  return ypcSend(st.token, '/activity-service/sign-in/confirm', { signInAt: '', type: 0, deviceNo: st.deviceNo })
    .then(function (data) {
      var code = data.code;
      if (code === 200) lines.push('签到：成功');
      else if (code === 300000002) lines.push('签到：今日已签到');
      else if (code === 10001) {
        ypcNotify('登录态失效', (data.message || data.msg || '') + '\n打开 App 进签到页一次即可刷新');
        return;
      } else lines.push('签到：code=' + code + ' ' + (data.message || data.msg || ''));
      // 先领「浏览任务」的额外机会（source=3），再依次抽奖
      return ypcSend(st.token, '/activity-service/lottery/addChances', { source: 3 })
        .then(function (add) {
          if (add && add.code === 200) lines.push('额外机会：已领取（浏览任务）');
          else lines.push('额外机会：' + ((add && (add.message || add.msg)) || '未领取'));
        }, function () {})
        .then(function () { return ypcDrawLoop(st.token, st, lines, 0); })
        .then(function () { ypcNotify(lines[0], lines.slice(1).join('\n')); });
    }, function (err) {
      ypcNotify('签到异常', String((err && (err.error || err.message)) || err).slice(0, 120));
    });
}

/* 依次抽奖，最多 3 次，遇到没有机会就停 */
function ypcDrawLoop(token, st, lines, tried) {
  if (tried >= YPC_DRAW_MAX) return Promise.resolve();
  return ypcSend(token, '/activity-service/lottery/start', { id: st.lotteryId || YPC.LOTTERY_ID })
    .then(function (lot) {
      var lc = lot && lot.code;
      if (lc === 200) {
        var d = (lot.data || {});
        var num = d.luckyNumber || d.number || d.prizeName || d.name || d.code || '';
        lines.push('抽奖 ' + (tried + 1) + '：成功' + (num ? ' · ' + num : ''));
        return ypcDrawLoop(token, st, lines, tried + 1);
      }
      lines.push('抽奖：' + ((lot && (lot.message || lot.msg)) || ('code=' + lc)));
      return Promise.resolve();
    }, function () {
      lines.push('抽奖：请求失败');
      return Promise.resolve();
    });
}

if (typeof $request !== 'undefined' && $request) {
  ypcCapture();
  (typeof $done === 'function') ? $done({}) : null;
} else if (typeof $response === 'undefined') {
  ypcTask().then(function () {
    try { $done(); } catch (e) { try { $done({}); } catch (e2) {} }
  }, function () {
    try { $done(); } catch (e) { try { $done({}); } catch (e2) {} }
  });
} else {
  try { $done({}); } catch (e) {}
}
