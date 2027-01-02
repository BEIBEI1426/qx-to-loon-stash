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
  var KEY = "ymxk", NAME = "悦马星空 签到", AUTHOR = "beiqiu";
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
//2026/12/21
/*
@Name：悦马星空（自动获取CK/自动签到/自动刷新CK）
@Author：TG@ZenMoFiShi
@Version：1.0.0
[rewrite_local]
^https:\/\/appapi\.changan-mazda\.com\.cn\/ url script-request-header https://raw.githubusercontent.com/ZenmoFeiShi/Qx/refs/heads/main/ymxk.js?v=1.0.0
^https:\/\/appapi\.changan-mazda\.com\.cn\/api-auth\/oauth\/mobile\/mobileLogin(?:V2)? url script-response-body https://raw.githubusercontent.com/ZenmoFeiShi/Qx/refs/heads/main/ymxk.js?v=1.0.0
^https:\/\/appapi\.changan-mazda\.com\.cn\/api-auth\/oauth\/current\/user url script-response-body https://raw.githubusercontent.com/ZenmoFeiShi/Qx/refs/heads/main/ymxk.js?v=1.0.0
^https:\/\/appapi\.changan-mazda\.com\.cn\/api-user\/user\/usernameForWxV2 url script-response-body https://raw.githubusercontent.com/ZenmoFeiShi/Qx/refs/heads/main/ymxk.js?v=1.0.0

[task_local]
30 8 * * * https://raw.githubusercontent.com/ZenmoFeiShi/Qx/refs/heads/main/ymxk.js?v=1.0.0, tag=悦马星空签到, require-devices=18784FD7C73A, enabled=true

[MITM]
hostname = appapi.changan-mazda.com.cn
*/
const YMXK_NAME = "悦马星空";
const YMXK_STATE_KEY = "ymxk_qx_state_v1";
const YMXK_BASE = "https://appapi.changan-mazda.com.cn";
const YMXK_APPID = "wxb3abba27d7a448ed";
const YMXK_VERSION = "297";
const YMXK_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 27_2_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.81(0x1800512d) NetType/WIFI Language/zh_CN";

function ymxkHeader(headers, name) {
    const keys = Object.keys(headers || {});
    for (let i = 0; i < keys.length; i++) {
        if (keys[i].toLowerCase() === name.toLowerCase()) return String(headers[keys[i]] || "");
    }
    return "";
}

function ymxkJson(text) {
    try { return JSON.parse(text || "{}") || {}; } catch (e) { return {}; }
}

function ymxkLoad() {
    let st = {};
    try { st = JSON.parse($prefs.valueForKey(YMXK_STATE_KEY) || "{}") || {}; } catch (e) { st = {}; }
    return st;
}

function ymxkSave(st) {
    st.updatedAt = Date.now();
    $prefs.setValueForKey(JSON.stringify(st), YMXK_STATE_KEY);
}

function ymxkLog(text) {
    console.log("[悦马星空] " + text);
}

function ymxkNotify(title, body) {
    $notify(YMXK_NAME, title, body || "");
}

function ymxkFmt(n) {
    const v = Number(n);
    if (!isFinite(v)) return String(n);
    return String(Math.round(v * 100) / 100);
}

function ymxkPad(n) {
    return (n < 10 ? "0" : "") + n;
}

function ymxkCtx() {
    const d = new Date(Date.now() + 8 * 3600 * 1000);
    return {
        day: d.getUTCFullYear() + "-" + ymxkPad(d.getUTCMonth() + 1) + "-" + ymxkPad(d.getUTCDate()),
        hour: d.getUTCHours()
    };
}

function ymxkTimeText(ts) {
    if (!ts) return "";
    const d = new Date(Number(ts) + 8 * 3600 * 1000);
    if (isNaN(d.getTime())) return "";
    return d.getUTCFullYear() + "-" + ymxkPad(d.getUTCMonth() + 1) + "-" + ymxkPad(d.getUTCDate()) +
        " " + ymxkPad(d.getUTCHours()) + ":" + ymxkPad(d.getUTCMinutes());
}

function ymxkOk(json) {
    return !!json && (Number(json.code) === 200 || json.ok === true);
}

function ymxkErr(res) {
    if (!res) return "无响应";
    const j = res.json || {};
    const msg = j.message || j.msg || j.error_description || "";
    if (msg) return String(msg);
    return "HTTP " + (res.status || 0);
}

function ymxkAuthFail(res) {
    if (!res) return false;
    if (res.status === 401) return true;
    const j = res.json || {};
    if (Number(j.code) === 401) return true;
    const msg = String(j.message || j.msg || "");
    return /Invalid access token|invalid token|token.*(失效|过期|无效)|登录.*(失效|过期|超时)|未登录|未授权|请重新登录/i.test(msg);
}

function ymxkSetToken(st, token, expiresIn) {
    const tok = String(token || "").trim();
    if (!tok) return false;
    const had = !!st.token;
    const changed = tok !== st.token;
    if (changed) {
        st.token = tok;
        st.tokenAt = Date.now();
        if (!(Number(expiresIn) > 0)) st.expiresAt = 0;
    }
    if (Number(expiresIn) > 0) st.expiresAt = Date.now() + Number(expiresIn) * 1000;
    return changed || !had;
}

function ymxkCaptureRequest() {
    const st = ymxkLoad();
    const auth = ymxkHeader($request.headers, "Authorization");
    const m = String(auth || "").match(/^Bearer\s+([A-Za-z0-9\-]+)\s*$/i);
    if (!m) return;
    const tok = m[1];
    if (tok === st.token) return;
    const had = !!st.token;
    st.token = tok;
    st.tokenAt = Date.now();
    st.expiresAt = 0;
    ymxkSave(st);
    ymxkLog((had ? "CK 已更新" : "CK 获取成功") + "（" + tok.length + " 位）");
    if (had) ymxkNotify("CK 已更新", "已自动捕获新的登录凭证");
    else ymxkNotify("CK 获取成功", "登录凭证已自动保存，每日自动签到");
}

function ymxkCaptureResponse() {
    const body = (typeof $response !== "undefined" && $response && $response.body) || "";
    const json = ymxkJson(body);
    const data = json && json.data && typeof json.data === "object" && !Array.isArray(json.data) ? json.data : null;
    if (!data) return;
    const st = ymxkLoad();
    let changed = false;
    let tokenChanged = false;
    const tokRaw = data.access_token || data.accessToken || "";
    const expIn = Number(data.expires_in || data.expiresIn || 0);
    if (tokRaw) {
        const tok = String(tokRaw);
        if (tok !== st.token) {
            tokenChanged = true;
            st.tokenChangedAt = Date.now();
        }
        if (ymxkSetToken(st, tok, expIn)) changed = true;
    }
    const rt = data.refresh_token || data.refreshToken || "";
    if (rt && String(rt) !== st.refreshToken) {
        st.refreshToken = String(rt);
        changed = true;
    }
    const phone = data.phone || (/^1\d{10}$/.test(String(data.username || "")) ? data.username : "");
    if (phone && String(phone) !== st.phone) {
        st.phone = String(phone);
        changed = true;
    }
    if (data.wxOpenid && String(data.wxOpenid) !== st.openid) {
        st.openid = String(data.wxOpenid);
        changed = true;
    }
    if (data.id && /^\d{10,}$/.test(String(data.id)) && String(data.id) !== st.userId) {
        st.userId = String(data.id);
        changed = true;
    }
    if (data.memberId && String(data.memberId) !== st.memberId) {
        st.memberId = String(data.memberId);
        changed = true;
    }
    if (changed) ymxkSave(st);
    if (tokenChanged) {
        ymxkLog("登录响应捕获 CK（" + st.token.length + " 位）");
        ymxkNotify("CK 已更新", "登录响应已自动保存登录凭证");
    }
}

function ymxkRequest(st, method, path, body, useAuth) {
    const headers = {
        "Accept": "application/json, text/plain, */*",
        "Content-Type": "application/json; charset=utf-8",
        "client_id": "wx",
        "client_secret": "wx",
        "User-Agent": YMXK_UA,
        "Referer": "https://servicewechat.com/" + YMXK_APPID + "/" + YMXK_VERSION + "/page-frame.html"
    };
    if (useAuth !== false && st.token) headers["Authorization"] = "Bearer " + st.token;
    const opts = {
        url: YMXK_BASE + path,
        method: method,
        headers: headers
    };
    if (body !== undefined && body !== null) opts.body = JSON.stringify(body);
    return new Promise((resolve, reject) => {
        let settled = false;
        const timer = setTimeout(() => {
            if (settled) return;
            settled = true;
            reject(new Error("请求超时"));
        }, 20000);
        $task.fetch(opts).then(res => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            let json = null;
            try { json = JSON.parse((res && res.body) || ""); } catch (e) { json = null; }
            resolve({ status: res && res.statusCode, json: json, body: (res && res.body) || "" });
        }, err => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            const msg = (err && (err.error || err.message)) || String(err || "网络错误");
            reject(new Error(msg));
        });
    });
}

async function ymxkRefreshByMobile(st) {
    if (!st.phone) {
        ymxkLog("缺少手机号，无法自动刷新 CK");
        return false;
    }
    let res;
    try {
        res = await ymxkRequest(st, "POST", "/api-auth/oauth/mobile/mobileLogin", {
            mobile: String(st.phone),
            openid: String(st.openid || "")
        }, false);
    } catch (e) {
        ymxkLog("自动刷新 CK 请求失败：" + ((e && e.message) || e));
        return false;
    }
    const j = res.json || {};
    const d = j.data || {};
    if (Number(j.code) === 200 && d.access_token) {
        const old = st.token;
        const tok = String(d.access_token);
        ymxkSetToken(st, tok, d.expires_in);
        if (d.refresh_token) st.refreshToken = String(d.refresh_token);
        st.lastRefreshAt = Date.now();
        if (tok !== old) {
            st.tokenChangedAt = Date.now();
            ymxkSave(st);
            ymxkLog("自动刷新 CK 成功（新凭证）");
            ymxkNotify("CK 已自动刷新", "已自动获取新的登录凭证");
        } else {
            ymxkSave(st);
            ymxkLog("自动刷新 CK 成功（凭证未变化）");
        }
        return true;
    }
    ymxkLog("自动刷新 CK 失败：" + (j.message || j.msg || ("HTTP " + res.status)));
    return false;
}

async function ymxkAuthed(st, method, path, body) {
    let res = await ymxkRequest(st, method, path, body, true);
    if (ymxkAuthFail(res)) {
        ymxkLog("CK 校验失败：" + ymxkErr(res));
        const ok = await ymxkRefreshByMobile(st);
        if (ok) res = await ymxkRequest(st, method, path, body, true);
    }
    return res;
}

function ymxkNotifyAuthDead(st, ctx, detail) {
    if (st.lastAuthNotify === ctx.day) return;
    st.lastAuthNotify = ctx.day;
    ymxkSave(st);
    ymxkNotify("CK 已失效", "请打开悦马星空小程序一次以重新登录" + (detail ? "（" + detail + "）" : ""));
}

function ymxkNotifyNoToken(st, ctx) {
    if (st.lastAuthNotify === ctx.day) return;
    st.lastAuthNotify = ctx.day;
    ymxkSave(st);
    ymxkNotify("尚未获取 CK", "请打开悦马星空小程序（我的页）一次，自动获取登录凭证");
}

async function ymxkTask() {
    const st = ymxkLoad();
    const ctx = ymxkCtx();
    if (!st.token) {
        if (st.phone) {
            const ok = await ymxkRefreshByMobile(st);
            if (!ok) {
                ymxkNotifyNoToken(st, ctx);
                return;
            }
        } else {
            ymxkNotifyNoToken(st, ctx);
            return;
        }
    }
    let me = await ymxkAuthed(st, "GET", "/api-auth/oauth/current/user");
    if (!ymxkOk(me.json) || !me.json.data) {
        if (ymxkAuthFail(me)) {
            ymxkNotifyAuthDead(st, ctx, ymxkErr(me));
            return;
        }
        throw new Error("用户信息查询失败：" + ymxkErr(me));
    }
    const u = me.json.data;
    let dirty = false;
    const setIf = (key, val) => {
        if (val !== undefined && val !== null && String(val) !== "") {
            if (String(val) !== String(st[key] || "")) {
                st[key] = String(val);
                dirty = true;
            }
        }
    };
    setIf("userId", u.id);
    setIf("memberId", u.memberId);
    if (u.phone) setIf("phone", u.phone);
    if (u.wxOpenid) setIf("openid", u.wxOpenid);
    if (dirty) ymxkSave(st);
    if (!st.userId) throw new Error("未获取到用户ID");

    const chk = await ymxkAuthed(st, "POST", "/api-user/user/checkUserSignin", { userId: st.userId });
    if (!ymxkOk(chk.json)) {
        if (ymxkAuthFail(chk)) {
            ymxkNotifyAuthDead(st, ctx, ymxkErr(chk));
            return;
        }
        throw new Error("签到状态查询失败：" + ymxkErr(chk));
    }
    let already = chk.json.data === true;
    if (already && st.lastNotifyDate === ctx.day) {
        ymxkLog("今日已签到，CK 保活成功");
        return;
    }

    let signedNow = false;
    let gainText = "";
    if (!already) {
        const sign = await ymxkAuthed(st, "POST", "/api-user/user/signin", {
            userId: st.userId,
            source: "wx",
            isSupply: 0
        });
        if (ymxkOk(sign.json)) {
            signedNow = true;
            const d = sign.json.data;
            if (d !== undefined && d !== null && String(d).trim() !== "") gainText = String(d).trim();
            ymxkLog("签到成功" + (gainText ? " +" + gainText : ""));
        } else if (ymxkAuthFail(sign)) {
            ymxkNotifyAuthDead(st, ctx, ymxkErr(sign));
            return;
        } else if (/已签/.test(ymxkErr(sign))) {
            already = true;
            ymxkLog("今日已签到：" + ymxkErr(sign));
        } else {
            throw new Error("签到失败：" + ymxkErr(sign));
        }
        const chk2 = await ymxkAuthed(st, "POST", "/api-user/user/checkUserSignin", { userId: st.userId });
        if (ymxkOk(chk2.json) && chk2.json.data === true) already = true;
    }

    let points = null;
    try {
        if (st.memberId) {
            const p = await ymxkAuthed(st, "POST", "/api-user/point/getUserPointInfo", { memberId: st.memberId });
            if (ymxkOk(p.json) && Array.isArray(p.json.data) && p.json.data.length) {
                const item = p.json.data[0] || {};
                if (item.usablePoint !== undefined && item.usablePoint !== null) points = Number(item.usablePoint);
            }
        }
    } catch (e) {
        ymxkLog("积分查询失败：" + ((e && e.message) || e));
    }

    const lines = [];
    if (signedNow) {
        const gain = /^\d+(?:\.\d+)?$/.test(gainText) ? " +" + gainText + " 积分" : "";
        lines.push("✅ 签到成功" + gain);
    } else {
        lines.push("✅ 今日已签到");
    }
    lines.push("当前积分：" + (points === null ? "查询失败" : ymxkFmt(points)));
    if (st.expiresAt) lines.push("CK 有效期至：" + ymxkTimeText(st.expiresAt));

    const body = lines.join("\n");
    ymxkLog(body.replace(/\n/g, " | "));
    st.lastNotifyDate = ctx.day;
    if (signedNow) st.lastSignedDate = ctx.day;
    ymxkSave(st);
    ymxkNotify(signedNow ? "签到成功" : "今日已签到", body);
}

if (typeof $response !== "undefined" && $response && typeof $done === "function") {
    try { ymxkCaptureResponse(); } catch (e) { ymxkLog("登录响应保存失败：" + ((e && e.message) || e)); }
    $done({ body: $response.body });
} else if (typeof $request !== "undefined" && $request) {
    if (typeof $response !== "undefined" && $response) {
        try { ymxkCaptureResponse(); } catch (e) { ymxkLog("登录响应保存失败：" + ((e && e.message) || e)); }
        $done({ body: $response.body });
    } else {
        try { ymxkCaptureRequest(); } catch (e) { ymxkLog("CK 保存失败：" + ((e && e.message) || e)); }
        $done({});
    }
} else if (typeof $task !== "undefined" && $task) {
    ymxkTask().catch(err => {
        const msg = (err && (err.message || err.error)) || String(err || "未知错误");
        ymxkLog("任务失败：" + msg);
        ymxkNotify("签到失败", msg.slice(0, 160));
    }).then(() => $done(), () => $done());
} else if (typeof $done === "function") {
    $done({});
}
