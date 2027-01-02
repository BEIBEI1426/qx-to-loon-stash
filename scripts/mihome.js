/* --- 签到战报上报（added by BEIBEI1426，勿删） --- */
(function () {
  var g = (typeof globalThis !== "undefined") ? globalThis : this;
  var KEY = "mihome", NAME = "米家商城 签到", AUTHOR = "beiqiu";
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
})();
/* 米家 App · 商城签到（mf/act/infinite，do → done 领米金） */
var K = 'mihome_acts';
var HOST = 'https://shop-api.retail.mi.com/mtop/mf/act/infinite/';
var UA = 'MiHome/11.10.201.367 CFNetwork/3896.100.1.2.1 Darwin/27.0.0';
var KEEP = ['equipmenttype', 'x-user-agent', 'd-id', 'd-model', 'cookie', 'user-agent'];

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
function post(url, body, headers) {
  return new Promise(function (resolve, reject) {
    var h = Object.assign({ 'Content-Type': 'application/json', 'Accept': '*/*', 'User-Agent': UA }, headers || {});
    var done = function (err, resp, data) {
      if (err) return reject(String(err));
      try { resolve(JSON.parse(data)); } catch (e) { reject('返回不是 JSON: ' + String(data).slice(0, 100)); }
    };
    try {
      if (typeof $task !== 'undefined' && $task.fetch) {
        $task.fetch({ url: url, method: 'POST', headers: h, body: body })
          .then(function (r) { done(null, r, r.body); }, function (e) { done(e || 'fetch error'); });
      } else if (typeof $httpClient !== 'undefined') {
        $httpClient.post({ url: url, headers: h, body: body }, done);
      } else {
        reject('没有可用的 HTTP 客户端');
      }
    } catch (e) { reject(String(e)); }
  });
}

/* 抓取：保存设备头 + 每个活动的 actId/taskId */
if (typeof $request !== 'undefined' && $request) {
  var u = String($request.url || '');
  if (u.indexOf('/mtop/mf/act/infinite/do') >= 0) {
    var h = $request.headers || {};
    var keep = {};
    KEEP.forEach(function (k) {
      var v = h[k] || h[k.toLowerCase()] || h[k.toUpperCase()] ||
        (k === 'cookie' ? (h.Cookie || h.cookie) : '');
      if (v) keep[k] = v;
    });
    var tasks = [];
    try {
      var b = JSON.parse($request.body || '[]');
      var p = Array.isArray(b) ? (b[1] || {}) : (b || {});
      if (p.actId && p.taskId) tasks.push({ actId: String(p.actId), taskId: String(p.taskId) });
    } catch (e) {}
    if (tasks.length) {
      var old = { headers: {}, acts: [] };
      try { old = JSON.parse(rd(K) || 'null') || old; } catch (e) {}
      old.headers = keep;
      tasks.forEach(function (t) {
        if (!(old.acts || []).some(function (x) { return x.actId === t.actId; })) (old.acts = old.acts || []).push(t);
      });
      wr(JSON.stringify(old), K);
      say('米家商城', '✅ Cookie 获取成功', '活动 ' + old.acts.length + ' 个已记录');
    }
  }
  $done({});
} else {
  (function () {
    var cfg = null;
    try { cfg = JSON.parse(rd(K) || 'null'); } catch (e) {}
    if (!cfg || !cfg.acts || !cfg.acts.length) {
      say('米家商城', '🚫 缺少登录态', '打开米家 → 商城 → 签到页，点一次签到即可抓取');
      $done();
      return;
    }
    var heads = cfg.headers || {};
    var out = [];
    var i = 0;
    var next = function () {
      if (i >= cfg.acts.length) return Promise.resolve();
      var act = cfg.acts[i++];
      var doBody = JSON.stringify([{}, { taskId: act.taskId, actId: act.actId }]);
      return post(HOST + 'do', doBody, heads).then(function (r) {
        var token = ((r && r.data) || {}).taskToken;
        if (!token) {
          out.push('活动 ' + act.actId.slice(0, 6) + '：' + ((r && (r.message || r.msg)) || '拿不到 token'));
          return next();
        }
        var doneBody = JSON.stringify([{}, { taskToken: token, actId: act.actId, taskType: 110 }]);
        return post(HOST + 'done', doneBody, heads).then(function (d) {
          var list = ((d && d.data) || {}).awardList || [];
          if (d && d.code === 0 && list.length) {
            var names = list.map(function (x) {
              return (x.awardName || '奖励') + (x.awardValue ? ' +' + x.awardValue : '');
            });
            out.push('✅ ' + names.join('、'));
          } else {
            out.push('活动 ' + act.actId.slice(0, 6) + '：' + ((d && (d.message || d.msg)) || '今日已签到'));
          }
          return next();
        });
      }).catch(function (e) {
        out.push('活动 ' + act.actId.slice(0, 6) + ' 异常：' + String(e).slice(0, 40));
        return next();
      });
    };
    next().then(function () {
      say('米家商城', out.length ? out[0] : '运行完成', out.slice(1).join('\n'));
      $done();
    }).catch(function (e) {
      say('米家商城', '❌ 运行异常', String(e).slice(0, 140));
      $done();
    });
  })();
}
