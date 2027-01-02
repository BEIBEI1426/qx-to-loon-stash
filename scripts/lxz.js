/* --- 签到战报上报（added by BEIBEI1426，勿删） --- */
(function () {
  var g = (typeof globalThis !== "undefined") ? globalThis : this;
  var KEY = "lxz", NAME = "兰湘子 签到", AUTHOR = "beiqiu";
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
/* 兰湘子 · 微信小程序每日签到（客如云 restosuite 后端） */
var K_TOKEN = 'lxz_token', K_APPID = 'lxz_appid', K_CORP = 'lxz_corp';
var K_CAMPAIGN = 'lxz_campaign', K_CARD = 'lxz_card', K_STAGE = 'lxz_stage';
var API = 'https://m.restosuite.cn/api/crm/marketing/sign_in_send_gift/signIn';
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
function today() {
  var d = new Date(Date.now() + 8 * 3600 * 1000); // 北京时间
  return d.toISOString().slice(0, 10);
}
function postJSON(url, obj, headers) {
  var body = JSON.stringify(obj);
  return new Promise(function (resolve, reject) {
    var h = Object.assign({ 'User-Agent': UA, 'content-type': 'application/json' }, headers || {});
    var handle = function (err, resp, data) {
      if (err) return reject(String(err));
      try { resolve(JSON.parse(data)); } catch (e) { reject('返回不是 JSON: ' + String(data).slice(0, 120)); }
    };
    try {
      if (typeof $task !== 'undefined' && $task.fetch) {
        $task.fetch({ url: url, method: 'POST', headers: h, body: body }).then(function (r) { handle(null, r, r.body); }, function (e) { handle(e || 'fetch error'); });
      } else if (typeof $httpClient !== 'undefined') {
        $httpClient.post({ url: url, headers: h, body: body }, handle);
      } else {
        reject('没有可用的 HTTP 客户端');
      }
    } catch (e) { reject(String(e)); }
  });
}

// 抓取：从真实请求里存 token / appid / campaignId / cardProgramId
if (typeof $request !== 'undefined' && $request) {
  var h = $request.headers || {};
  var changed = false;
  if (h.token && rd(K_TOKEN) !== h.token) { wr(h.token, K_TOKEN); changed = true; }
  if (h.appid && rd(K_APPID) !== h.appid) { wr(h.appid, K_APPID); changed = true; }
  if (h.corporationid && rd(K_CORP) !== h.corporationid) { wr(h.corporationid, K_CORP); changed = true; }
  try {
    var b = JSON.parse($request.body || '{}') || {};
    if (b.campaignId && rd(K_CAMPAIGN) !== String(b.campaignId)) { wr(String(b.campaignId), K_CAMPAIGN); changed = true; }
    if (b.cardProgramId && rd(K_CARD) !== String(b.cardProgramId)) { wr(String(b.cardProgramId), K_CARD); changed = true; }
    if (b.giftStageNumberList && b.giftStageNumberList.length) { wr(JSON.stringify(b.giftStageNumberList), K_STAGE); changed = true; }
  } catch (e) {}
  if (changed) say('兰湘子', '✅ Cookie 获取成功', 'token 已保存，之后每天自动签到');
  $done({});
} else {
  (function () {
    var token = rd(K_TOKEN), appid = rd(K_APPID), corp = rd(K_CORP);
    var campaign = rd(K_CAMPAIGN), card = rd(K_CARD);
    if (!token || !campaign) {
      say('兰湘子', '🚫 缺少登录态', '打开兰湘子小程序，进签到页一次即可');
      $done();
      return;
    }
    var stage = [1];
    try { var s = JSON.parse(rd(K_STAGE) || 'null'); if (s && s.length) stage = s; } catch (e) {}
    var body = {
      campaignId: campaign,
      date: today(),
      giftStageNumberList: stage,
      signIn: false,
      gift: true,
      cardProgramId: card || ''
    };
    var headers = { appid: appid || '', token: token, corporationid: corp || '', clientType: '3303', appVersion: '1.24.3', 'X-SCE-Version': '1', 'X-SCE-Type': 'aes', 'X-SCE': 'true', 'Language-Code': 'zh_CN', 'Accept-Timezone': 'Asia/Shanghai' };
    postJSON(API, body, headers).then(function (r) {
      var head, extra = [];
      var code = String((r && r.code) || '');
      if (code === '000') {
        head = '✅ 签到成功';
        var gifts = (r.data && r.data.giftList) || [];
        if (gifts.length) {
          var names = gifts.map(function (g) { return g.couponTemplateName || g.awardName || '礼物'; });
          extra.push('奖励：' + names.join('、'));
        }
      } else if (code === 'CRM-31-1315' || /已经签到/.test((r && r.msg) || '')) {
        head = '✨ 今日已签到';
      } else {
        head = '❌ 签到失败';
        extra.push((r && r.msg) || ('code ' + code));
      }
      say('兰湘子', head, extra.join('\n'));
      $done();
    }).catch(function (e) {
      say('兰湘子', '❌ 运行异常', String(e).slice(0, 160));
      $done();
    });
  })();
}
