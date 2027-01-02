/* --- 签到战报上报（added by BEIBEI1426，勿删） --- */
(function () {
  var g = (typeof globalThis !== "undefined") ? globalThis : this;
  var KEY = "xcy", NAME = "小菜园商城 签到", AUTHOR = "beiqiu";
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
/* 小菜园商城 · 微信小程序每日签到（有赞后端，无签名） */
var K = 'xcy_params';
var BASE = 'https://h5.youzan.com/wscump/checkin/';
var UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.81(0x18005136) NetType/WIFI Language/zh_CN';

function rd(k) {
  try {
    if (typeof $persistentStore !== 'undefined') return $persistentStore.read(k);
    if (typeof $prefs !== 'undefined') return $prefs.valueForKey(k);
  } catch (e) {}
  return null;
}
function wr(v, k) {
  try {
    if (typeof $persistentStore !== 'undefined') return $persistentStore.write(v, k);
    if (typeof $prefs !== 'undefined') return $prefs.setValueForKey(v, k);
  } catch (e) {}
}
function say(t, s, b) {
  try { $notify(t, s, b); } catch (e) { try { console.log(t + ' | ' + s + ' | ' + b); } catch (e2) {} }
}
function getJSON(url, extraHeaders) {
  return new Promise(function (resolve, reject) {
    var headers = { 'User-Agent': UA, 'Accept': 'application/json' };
    if (extraHeaders) for (var k in extraHeaders) headers[k] = extraHeaders[k];
    var done = function (err, resp, data) {
      if (err) return reject(String(err));
      try { resolve(JSON.parse(data)); } catch (e) { reject('返回不是 JSON: ' + String(data).slice(0, 100)); }
    };
    try {
      if (typeof $task !== 'undefined' && $task.fetch) {
        $task.fetch({ url: url, headers: headers }).then(function (r) { done(null, r, r.body); }, function (e) { done(e || 'fetch error'); });
      } else if (typeof $httpClient !== 'undefined') {
        $httpClient.get({ url: url, headers: headers }, done);
      } else {
        reject('没有可用的 HTTP 客户端');
      }
    } catch (e) { reject(String(e)); }
  });
}

/* 抓取：从签到相关请求里取 access_token / checkinId / app_id / kdt_id */
if (typeof $request !== 'undefined' && $request) {
  var u = String($request.url || '');
  if (u.indexOf('/wscump/checkin/') >= 0) {
    var q = u.split('?')[1] || '';
    var p = {};
    q.split('&').forEach(function (kv) {
      var i = kv.indexOf('=');
      if (i > 0) p[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1));
    });
    var old = {};
    try { old = JSON.parse(rd(K) || '{}'); } catch (e) {}
    var merged = {
      token: p.access_token || old.token || '',
      appId: p.app_id || old.appId || '',
      kdtId: p.kdt_id || old.kdtId || '',
      checkinId: p.checkinId || old.checkinId || '',
      cookie: (($request.headers || {}).cookie || ($request.headers || {}).Cookie || old.cookie || ''),
      extra: (($request.headers || {})['extra-data'] || ($request.headers || {})['Extra-Data'] || old.extra || '')
    };
    if (merged.token && (merged.token !== old.token || merged.extra !== old.extra)) {
      wr(JSON.stringify(merged), K);
      say('小菜园', '✅ Cookie 获取成功', 'token/sid 已保存');
    }
  }
  $done({});
} else {
  (function () {
    var cfg = {};
    try { cfg = JSON.parse(rd(K) || '{}'); } catch (e) {}
    if (!cfg.token) {
      say('小菜园', '🚫 缺少 token', '打开小菜园商城小程序，进签到页一次');
      $done();
      return;
    }
    if (!cfg.extra || cfg.extra.indexOf('"sid"') < 0) {
      say('小菜园', '🚫 缺少会话', '打开小菜园商城 → 进签到页一次，抓到 sid 再运行');
      $done();
      return;
    }
    var hdr = {};
    if (cfg.cookie) hdr.cookie = cfg.cookie;
    var extraObj = {};
    try { extraObj = JSON.parse(cfg.extra) || {}; } catch (e) { extraObj = {}; }
    extraObj.ftime = Date.now();
    hdr['Extra-Data'] = JSON.stringify(extraObj);
    var qs = 'app_id=' + encodeURIComponent(cfg.appId) + '&kdt_id=' + encodeURIComponent(cfg.kdtId) +
      '&access_token=' + encodeURIComponent(cfg.token);
    var needId = !cfg.checkinId;
    var first = needId
      ? getJSON(BASE + 'check-in-info.json?' + qs, hdr).then(function (info) {
          var d = (info && info.data) || {};
          if (d.checkInId) {
            cfg.checkinId = String(d.checkInId);
            wr(JSON.stringify(cfg), K);
          }
          return d.checkInId ? null : Promise.reject('拿不到 checkinId');
        })
      : Promise.resolve(null);
    first.then(function () {
      var url = BASE + 'get_activity_by_yzuid_v2.json?checkinId=' + cfg.checkinId + '&' + qs;
      return getJSON(url, hdr).then(function (act) {
        var d = (act && act.data) || {};
        if (d.isCheckin) return { done: true, days: d.continuesDay };
        return getJSON(BASE + 'checkinV2.json?checkinId=' + cfg.checkinId + '&' + qs, hdr).then(function (r) {
          var rd0 = (r && r.data) || {};
          if (r && r.code === 0 && rd0.success) {
            var list = rd0.list || [];
            var names = list.map(function (x) { return ((x.infos || {}).title) || '奖励'; });
            return { done: false, ok: true, rewards: names };
          }
          return { done: false, ok: false, msg: (r && r.msg) || ('code ' + (r && r.code)) };
        });
      });
    }).then(function (res) {
      if (!res) { say('小菜园', '❌ 运行异常', '拿不到签到活动信息'); $done(); return; }
      if (res.done) {
        say('小菜园', '✨ 今日已签到', res.days ? ('连签第 ' + res.days + ' 天') : '');
      } else if (res.ok) {
        say('小菜园', '✅ 签到成功', res.rewards && res.rewards.length ? ('获得 ' + res.rewards.join('、')) : '');
      } else {
        say('小菜园', '❌ 签到失败', String(res.msg || '').slice(0, 80));
      }
      $done();
    }).catch(function (e) {
      say('小菜园', '❌ 运行异常', String(e).slice(0, 140));
      $done();
    });
  })();
}
