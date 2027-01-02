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
              // Stash/Loon 只支持 (url, cb) 或 ({url, headers, body}, cb)，优先用对象形式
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
    if (typeof g.$response !== 'undefined' && g.$response && g.$response.statusCode == null && g.$response.status != null) {
      try { g.$response.statusCode = g.$response.status; } catch (e) {}
    }
  } catch (e) {}
})();

/* --- 签到战报上报（added by BEIBEI1426，勿删） --- */
(function () {
  var g = (typeof globalThis !== "undefined") ? globalThis : this;
  var KEY = "nio", NAME = "蔚来 签到与惊喜商城", AUTHOR = "beiqiu";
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
//2026/12/14  13:36
/*
@Name：蔚来签到与惊喜商城
@Author：TG@ZenMoFiShi
[rewrite_local]
^https:\/\/gateway-front-external\.nio\.com\/moat\/2001244\/n\/c\/csd-config\/config url script-request-header https://raw.githubusercontent.com/ZenmoFeiShi/Qx/refs/heads/main/NIO.js
^https:\/\/app\.nio\.com\/n\/c\/award\/v2\/checkin url script-request-header https://raw.githubusercontent.com/ZenmoFeiShi/Qx/refs/heads/main/NIO.js

[task_local]
40 8 * * * https://raw.githubusercontent.com/ZenmoFeiShi/Qx/refs/heads/main/NIO.js, tag=蔚来签到与惊喜商城, require-devices=18784FD7C73A, enabled=true

[MITM]
hostname = app.nio.com, gateway-front-external.nio.com

*/

const NIO_NAME = "蔚来签到与惊喜商城";
const NIO_AUTH = "nio_authorization";
const NIO_UA = "nio_user_agent";
const NIO_BASE = "https://gateway-front-external.nio.com/moat/2001244";

function nioHeader(headers, name) {
  const key = Object.keys(headers || {}).find(k => k.toLowerCase() === name.toLowerCase());
  return key ? headers[key] : "";
}

function nioJson(text) {
  try { return JSON.parse(text || "{}"); } catch (_) { return {}; }
}

function nioDate() {
  return new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
}

function nioOk(json) {
  return json && (json.result_code === "success" || json.resultCode === "0000");
}

function nioError(json, status) {
  const code = String(json.result_code || json.resultCode || status || "unknown");
  if (/unauthor|invalid.*token|auth.*fail|login/i.test(code) || status === 401 || status === 403) {
    return "登录凭据已失效，请重新打开蔚来福利中心";
  }
  return json.message || json.resultDesc || json.resultMsg || code;
}

async function nioFetch(path, method, body, auth, ua, form) {
  const headers = {
    Accept: "application/json, text/plain, */*",
    Authorization: auth,
    "User-Agent": ua,
    "Accept-Language": "zh-CN,zh-Hans;q=0.9",
    Origin: "null"
  };
  let payload;
  if (body !== undefined) {
    if (form) {
      headers["Content-Type"] = "application/x-www-form-urlencoded";
      payload = Object.keys(body).map(k => encodeURIComponent(k) + "=" + encodeURIComponent(body[k])).join("&");
    } else {
      headers["Content-Type"] = "application/json";
      payload = JSON.stringify(body);
    }
  }
  const response = await $task.fetch({ url: NIO_BASE + path, method: method || "GET", headers, body: payload });
  const json = nioJson(response.body);
  console.log(NIO_NAME + " " + path.split("?")[0] + " HTTP " + response.statusCode);
  if (response.statusCode < 200 || response.statusCode >= 300) throw new Error(nioError(json, response.statusCode));
  return json;
}

if (typeof $request !== "undefined") {
  try {
    const auth = nioHeader($request.headers, "Authorization");
    const ua = nioHeader($request.headers, "User-Agent");
    if (auth) {
      const changed = $prefs.valueForKey(NIO_AUTH) !== auth;
      $prefs.setValueForKey(auth, NIO_AUTH);
      if (ua) $prefs.setValueForKey(ua, NIO_UA);
      if (changed) $notify(NIO_NAME, "凭据获取成功", "已保存 Authorization，可执行自动任务");
    }
  } catch (e) {
    console.log(NIO_NAME + " 凭据保存失败：" + (e.message || e));
  }
  $done({});
} else {
  (async () => {
    const auth = $prefs.valueForKey(NIO_AUTH) || "";
    const ua = $prefs.valueForKey(NIO_UA) || "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 NIOAppCN/6.11.1";
    if (!auth) {
      $notify(NIO_NAME, "缺少登录凭据", "请打开蔚来 App 福利中心，等待凭据获取通知");
      return;
    }

    const config = await nioFetch("/n/c/csd-config/config?key=nio-community-h5.nio-community-h5.new-checkin-activity&biz_code=nio-h5-cn", "GET", undefined, auth, ua);
    if (!nioOk(config)) throw new Error(nioError(config));
    const configData = typeof config.data === "string" ? nioJson(config.data) : (config.data || {});
    const mocId = configData.common && configData.common.moc_id;
    if (!mocId) throw new Error("未获取到签到活动 ID");

    const sign = await nioFetch("/n/c/award/v2/checkin", "POST", { event: "checkin" }, auth, ua);
    if (!nioOk(sign)) throw new Error("每日签到失败：" + nioError(sign));
    const signData = sign.data || {};
    const lines = ["每日签到：" + (signData.checked_in ? "成功" : "已签到")];
    if (signData.continuous_checkin_days !== undefined) lines.push("连续签到 " + signData.continuous_checkin_days + " 天，累计 " + (signData.accumulate_days || 0) + " 天");

    const recommend = await nioFetch("/n/a/csd-page/recommendation/detail/area", "POST", {
      area_code: "common_surprise_mall_recommend",
      num: 4,
      public_features: {}
    }, auth, ua);
    if (!nioOk(recommend)) throw new Error("惊喜商城商品获取失败：" + nioError(recommend));
    const feeds = recommend.data && Array.isArray(recommend.data.feed_list) ? recommend.data.feed_list : [];
    const product = feeds.map(x => x.feed_detail || {}).find(x => x.spu_code);
    if (!product) throw new Error("惊喜商城暂未返回可浏览商品");

    const now = Math.floor(Date.now() / 1000);
    const view = await nioFetch("/c/award_cn/checkin", "POST", {
      event: "life_view",
      report_time: String(now),
      resource_id: String(product.spu_code)
    }, auth, ua, true);
    if (!nioOk(view) || !view.data || view.data.checked_in !== true) throw new Error("商城浏览任务失败：" + nioError(view));
    const stats = view.data.stats || {};
    lines.push("惊喜商城：浏览成功（" + (product.product_name || product.spu_code) + "）");
    if (stats.continuous_days !== undefined) lines.push("商城任务：连续 " + stats.continuous_days + " 天，累计 " + (stats.accumulate_days || 0) + " 天");

    try {
      await nioFetch("/n/a/gameplay/v1/moc/checkin_activity/card/ack", "POST", { date_str: nioDate() }, auth, ua);
    } catch (e) {
      console.log(NIO_NAME + " 日签卡确认跳过：" + (e.message || e));
    }

    $notify(NIO_NAME, "任务完成", lines.join("\n"));
  })().catch(e => {
    console.log(NIO_NAME + " 执行失败：" + (e.message || e));
    $notify(NIO_NAME, "执行失败", String(e.message || e));
  }).finally(() => $done());
}
