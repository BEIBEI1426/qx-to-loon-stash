/* --- 签到战报上报（added by BEIBEI1426，勿删） --- */
(function () {
  var g = (typeof globalThis !== "undefined") ? globalThis : this;
  var KEY = "shangou", NAME = "淘宝幸运星 签到", AUTHOR = "beiqiu";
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
/* 淘宝闪购 / 饿了么 · 幸运星签到（Stash 版）
 * 移植自 ohhh_QL-Script/shangou_daily.js 的核心链路
 * 网关 waimai-guide.ele.me，sign = md5(token & t & appKey & data)
 * 抓包分支保存 cookie + x-umt + x-utdid + x-ele-ua（领奖必须带 x-umt）
 */
var K_ACC = 'shangou_acc';      // {cookie, umt, utdid, eleUa}
var K_COPY = 'shangou_copy';
var HOST = 'waimai-guide.ele.me';
var APPKEY = '12574478', JSV = '2.7.5', SUBVER = '5.0';
var PRIME_API = 'mtop.alsc.user.session.ele.check';
var MP_APPID = 'wxece3a9a4c82f58c9', MP_VER = '12.8.8', WX_VER = '8.0.58';
var A_HOME = 'mtop.alsc.interact.et.interact.center.homepage';
var A_SIGN_QUERY = 'mtop.alsc.interact.playapp.signin.component.querysignin';
var A_SIGN_RECEIVE = 'mtop.alsc.interact.playapp.signin.component.signinandreceive';
var A_SIGN_ONLY = 'mtop.alsc.interact.playapp.signin.component.recordsignin';
var ASAC_SIGNIN = 'alsc3Lhy681SA5TT4iLHgL3';
var ASAC_PAGEVIEW = 'alscFS8BNTO6jivYS7XOAM';
var BIZ = 'interact_center', PAGE_VER = '1.4.34';
var CPN = ['PLAY_NOTICE_CPN', 'INTERACT_RESOURCE_CPN', 'MORE_MENU_CPN', 'STAR_MSG_CONTENT_CPN', 'PLAY_RESOURCE_CPN', 'INTERACT_CENTER_SKIN_COMPONENT', 'INTERACT_CENTER_BUBBLE', 'INTERACT_CENTER_LOTTERY'];
var RISK_RE = /FAIL_BIZ_USER_RISK|RISK_USER|USER_RISK|risk_check_error|用户存在风险/;
var ALREADY_RE = /HAS_SIGN_IN|ALREADY|REPEAT|已经签到|已签到/;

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
/* ---------- md5（Stash 无 crypto，纯 JS 实现） ---------- */
function md5(str) {
  var s = unescape(encodeURIComponent(str));
  function rl(n, c) { return (n << c) | (n >>> (32 - c)); }
  function au(x, y) { var l = (x & 0xFFFF) + (y & 0xFFFF); return (((x >> 16) + (y >> 16) + (l >> 16)) << 16) | (l & 0xFFFF); }
  function cm(q, a, b, x, s2, t) { return au(rl(au(au(a, q), au(x, t)), s2), b); }
  var x = [], n = ((s.length + 8) >> 6) + 1, i;
  for (i = 0; i < n * 16; i++) x[i] = 0;
  for (i = 0; i < s.length; i++) x[i >> 2] |= s.charCodeAt(i) << ((i % 4) * 8);
  x[i >> 2] |= 0x80 << ((i % 4) * 8);
  x[n * 16 - 2] = s.length * 8;
  var a = 1732584193, b = -271733879, c = -1732584194, d = 271733878;
  var FF = function (a, b, c, d, x, s2, t) { return cm((b & c) | (~b & d), a, b, x, s2, t); };
  var GG = function (a, b, c, d, x, s2, t) { return cm((b & d) | (c & ~d), a, b, x, s2, t); };
  var HH = function (a, b, c, d, x, s2, t) { return cm(b ^ c ^ d, a, b, x, s2, t); };
  var II = function (a, b, c, d, x, s2, t) { return cm(c ^ (b | ~d), a, b, x, s2, t); };
  for (i = 0; i < x.length; i += 16) {
    var oa = a, ob = b, oc = c, od = d;
    a = FF(a, b, c, d, x[i], 7, -680876936); d = FF(d, a, b, c, x[i + 1], 12, -389564586);
    c = FF(c, d, a, b, x[i + 2], 17, 606105819); b = FF(b, c, d, a, x[i + 3], 22, -1044525330);
    a = FF(a, b, c, d, x[i + 4], 7, -176418897); d = FF(d, a, b, c, x[i + 5], 12, 1200080426);
    c = FF(c, d, a, b, x[i + 6], 17, -1473231341); b = FF(b, c, d, a, x[i + 7], 22, -45705983);
    a = FF(a, b, c, d, x[i + 8], 7, 1770035416); d = FF(d, a, b, c, x[i + 9], 12, -1958414417);
    c = FF(c, d, a, b, x[i + 10], 17, -42063); b = FF(b, c, d, a, x[i + 11], 22, -1990404162);
    a = FF(a, b, c, d, x[i + 12], 7, 1804603682); d = FF(d, a, b, c, x[i + 13], 12, -40341101);
    c = FF(c, d, a, b, x[i + 14], 17, -1502002290); b = FF(b, c, d, a, x[i + 15], 22, 1236535329);
    a = GG(a, b, c, d, x[i + 1], 5, -165796510); d = GG(d, a, b, c, x[i + 6], 9, -1069501632);
    c = GG(c, d, a, b, x[i + 11], 14, 643717713); b = GG(b, c, d, a, x[i], 20, -373897302);
    a = GG(a, b, c, d, x[i + 5], 5, -701558691); d = GG(d, a, b, c, x[i + 10], 9, 38016083);
    c = GG(c, d, a, b, x[i + 15], 14, -660478335); b = GG(b, c, d, a, x[i + 4], 20, -405537848);
    a = GG(a, b, c, d, x[i + 9], 5, 568446438); d = GG(d, a, b, c, x[i + 14], 9, -1019803690);
    c = GG(c, d, a, b, x[i + 3], 14, -187363961); b = GG(b, c, d, a, x[i + 8], 20, 1163531501);
    a = GG(a, b, c, d, x[i + 13], 5, -1444681467); d = GG(d, a, b, c, x[i + 2], 9, -51403784);
    c = GG(c, d, a, b, x[i + 7], 14, 1735328473); b = GG(b, c, d, a, x[i + 12], 20, -1926607734);
    a = HH(a, b, c, d, x[i + 5], 4, -378558); d = HH(d, a, b, c, x[i + 8], 11, -2022574463);
    c = HH(c, d, a, b, x[i + 11], 16, 1839030562); b = HH(b, c, d, a, x[i + 14], 23, -35309556);
    a = HH(a, b, c, d, x[i + 1], 4, -1530992060); d = HH(d, a, b, c, x[i + 4], 11, 1272893353);
    c = HH(c, d, a, b, x[i + 7], 16, -155497632); b = HH(b, c, d, a, x[i + 10], 23, -1094730640);
    a = HH(a, b, c, d, x[i + 13], 4, 681279174); d = HH(d, a, b, c, x[i], 11, -358537222);
    c = HH(c, d, a, b, x[i + 3], 16, -722521979); b = HH(b, c, d, a, x[i + 6], 23, 76029189);
    a = HH(a, b, c, d, x[i + 9], 4, -640364487); d = HH(d, a, b, c, x[i + 12], 11, -421815835);
    c = HH(c, d, a, b, x[i + 15], 16, 530742520); b = HH(b, c, d, a, x[i + 2], 23, -995338651);
    a = II(a, b, c, d, x[i], 6, -198630844); d = II(d, a, b, c, x[i + 7], 10, 1126891415);
    c = II(c, d, a, b, x[i + 14], 15, -1416354905); b = II(b, c, d, a, x[i + 5], 21, -57434055);
    a = II(a, b, c, d, x[i + 12], 6, 1700485571); d = II(d, a, b, c, x[i + 3], 10, -1894986606);
    c = II(c, d, a, b, x[i + 10], 15, -1051523); b = II(b, c, d, a, x[i + 1], 21, -2054922799);
    a = II(a, b, c, d, x[i + 8], 6, 1873313359); d = II(d, a, b, c, x[i + 15], 10, -30611744);
    c = II(c, d, a, b, x[i + 6], 15, -1560198380); b = II(b, c, d, a, x[i + 13], 21, 1309151649);
    a = II(a, b, c, d, x[i + 4], 6, -145523070); d = II(d, a, b, c, x[i + 11], 10, -1120210379);
    c = II(c, d, a, b, x[i + 2], 15, 718787259); b = II(b, c, d, a, x[i + 9], 21, -343485551);
    a = au(a, oa); b = au(b, ob); c = au(c, oc); d = au(d, od);
  }
  var hex = '0123456789abcdef';
  var h = function (n) {
    var out = '';
    for (var j = 0; j < 4; j++) out += hex.charAt((n >> (j * 8 + 4)) & 0x0F) + hex.charAt((n >> (j * 8)) & 0x0F);
    return out;
  };
  return (h(a) + h(b) + h(c) + h(d)).toLowerCase();
}
/* ---------- cookie ---------- */
function ckGet(cookie, name) {
  var parts = String(cookie || '').split(';');
  for (var i = 0; i < parts.length; i++) {
    var s = parts[i].trim();
    if (s.indexOf(name + '=') === 0) return s.slice(name.length + 1);
  }
  return '';
}
function ckSet(cookie, name, value) {
  var parts = String(cookie || '').split(';').map(function (s) { return s.trim(); }).filter(Boolean);
  var hit = -1;
  for (var i = 0; i < parts.length; i++) if (parts[i].split('=')[0] === name) hit = i;
  if (hit >= 0) parts[hit] = name + '=' + value; else parts.push(name + '=' + value);
  return parts.join('; ');
}

/* ---------- HTTP ---------- */
function postReq(url, body, headers) {
  return new Promise(function (resolve, reject) {
    var done = function (err, resp, data) {
      if (err) return reject(String(err));
      resolve({ status: (resp && (resp.status || resp.statusCode)) || 0, headers: (resp && resp.headers) || {}, body: data || '' });
    };
    try {
      if (typeof $task !== 'undefined' && $task.fetch) {
        $task.fetch({ url: url, method: 'POST', headers: headers, body: body })
          .then(function (r) { done(null, r, r.body); }, function (e) { done(e || 'fetch error'); });
      } else if (typeof $httpClient !== 'undefined') {
        $httpClient.post({ url: url, headers: headers, body: body }, done);
      } else {
        reject('没有可用的 HTTP 客户端');
      }
    } catch (e) { reject(String(e)); }
  });
}

/* ---------- 会话 ---------- */
function Session(acc) {
  this.cookie = String(acc.cookie || '').trim();
  this.umt = acc.umt || '';
  this.utdid = acc.utdid || '';
  this.eleUa = acc.eleUa || '';
  this.uid = (/UTUSER=([^;]+)/.exec(this.cookie) || [])[1] || '';
  this.lat = 0;
  this.lng = 0;
}
Session.prototype.token = function () {
  var tk = ckGet(this.cookie, '_m_h5_tk');
  return tk ? tk.split('_')[0] : '';
};
Session.prototype.headers = function () {
  var h = {
    'cookie': this.cookie,
    'accept': 'application/json,text/plain,*/*',
    'accept-language': 'zh-CN,zh;q=0.9',
    'content-type': 'application/x-www-form-urlencoded',
    'referer': 'https://servicewechat.com/' + MP_APPID + '/831/page-frame.html',
    'origin': 'https://servicewechat.com',
    'x-tap': 'wx'
  };
  if (this.utdid) h['x-utdid'] = this.utdid;
  if (this.eleUa) h['x-ele-ua'] = this.eleUa;
  if (this.umt) h['x-umt'] = this.umt;
  if (this.uid) h['x-uid'] = this.uid;
  h['user-agent'] = 'Mozilla/5.0 (Linux; Android 13; PHB110 Build/TKQ1.220829.002; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/107.0.0.0 Mobile Safari/537.36 XWEB/1160 MMWEBSDK/20230805 MicroMessenger/' + WX_VER + ' WeChat/arm64 Weixin NetType/WIFI Language/zh_CN ABI/arm64 MiniProgramEnv/android';
  return h;
};
Session.prototype.absorb = function (headers) {
  var raw = (headers && (headers['set-cookie'] || headers['Set-Cookie'])) || [];
  if (typeof raw === 'string') raw = [raw];
  for (var i = 0; i < raw.length; i++) {
    var pair = String(raw[i]).split(';')[0];
    var eq = pair.indexOf('=');
    if (eq <= 0) continue;
    var name = pair.slice(0, eq).trim();
    if (name === '_m_h5_tk' || name === '_m_h5_tk_enc') {
      this.cookie = ckSet(this.cookie, name, pair.slice(eq + 1).trim());
    }
  }
};
Session.prototype.prime = function () {
  var self = this;
  if (this.token()) return Promise.resolve(true);
  var path = '/h5/' + PRIME_API + '/1.0/' + SUBVER + '/?jsv=' + JSV + '&appKey=' + APPKEY +
    '&t=' + Date.now() + '&sign=0&api=' + PRIME_API + '&v=1.0&type=originaljson&dataType=json&data=%7B%7D';
  return postReq('https://' + HOST + path, '', this.headers()).then(function (r) {
    self.absorb(r.headers);
    return !!self.token();
  }).catch(function () { return false; });
};
Session.prototype.call = function (api, ver, data, asac) {
  var self = this;
  var payload = JSON.stringify(data || {});
  var t = String(Date.now());
  var sign = md5(this.token() + '&' + t + '&' + APPKEY + '&' + payload);
  var qs = 'jsv=' + JSV + '&appKey=' + APPKEY + '&t=' + t + '&sign=' + sign + '&api=' + api +
    '&v=' + ver + '&type=originaljson&dataType=json&data=' + encodeURIComponent(payload);
  if (asac) qs += '&asac=' + asac;
  var url = 'https://' + HOST + '/h5/' + api + '/' + ver + '/' + SUBVER + '/?' + qs;
  return postReq(url, '', this.headers()).then(function (r) {
    self.absorb(r.headers);
    var body = {};
    try { body = JSON.parse(r.body) || {}; } catch (e) { body = {}; }
    var ret = Array.isArray(body.ret) ? (body.ret[0] || '') : String(body.ret || '');
    var d = (body.data && body.data.data) || body.data || {};
    return { ok: ret.indexOf('SUCCESS') === 0, ret: ret, data: d };
  });
};
function num() {
  for (var i = 0; i < arguments.length; i++) {
    var v = Number(arguments[i]);
    if (isFinite(v) && v !== 0) return v;
  }
  return 0;
}
/* 余额：不同版本字段路径不一样，递归找 key 里带 STAR 且带 amount 的对象 */
function findStar(node, depth) {
  if (!node || typeof node !== 'object' || (depth || 0) > 6) return null;
  for (var k in node) {
    if (!Object.prototype.hasOwnProperty.call(node, k)) continue;
    var v = node[k];
    if (v && typeof v === 'object') {
      if (/star/i.test(k) && v.amount !== undefined && isFinite(Number(v.amount))) return Number(v.amount);
      var hit = findStar(v, (depth || 0) + 1);
      if (hit !== null) return hit;
    }
  }
  return null;
}

/* ---------- 抓包分支 ---------- */
if (typeof $request !== 'undefined' && $request) {
  var h = $request.headers || {};
  var ck = h.cookie || h.Cookie || '';
  if (ck && ck.indexOf('_m_h5_tk') >= 0) {
    var acc = {
      cookie: ck,
      umt: h['x-umt'] || h['X-Umt'] || '',
      utdid: h['x-utdid'] || h['X-Utdid'] || '',
      eleUa: h['x-ele-ua'] || h['X-Ele-Ua'] || ''
    };
    var old = rd(K_ACC) || '';
    if (old !== JSON.stringify(acc)) {
      wr(JSON.stringify(acc), K_ACC);
      say('淘宝幸运星', '✅ Cookie 获取成功', 'cookie/x-umt/x-utdid 已保存');
    }
  }
  $done({});
}
/* ---------- 定时分支 ---------- */
else {
  (function () {
    var raw = rd(K_ACC);
    if (!raw) {
      say('淘宝幸运星', '🚫 缺少 Cookie', '打开饿了么 App 进「幸运星」页面一次即可抓取');
      $done();
      return;
    }
    var acc;
    try { acc = JSON.parse(raw); } catch (e) { acc = { cookie: raw }; }
    var s = new Session(acc);
    var out = [];
    var finish = function () {
      if (s.cookie && s.cookie !== acc.cookie) {
        acc.cookie = s.cookie;
        wr(JSON.stringify(acc), K_ACC);
      }
      say('淘宝幸运星', out[0] || '运行完成', out.slice(1).join('\n'));
      $done();
    };
    s.prime().then(function (ok) {
      if (!ok) {
        out.push('❌ 握手失败', '_m_h5_tk 没拿到，可能被风控或需要重新抓包');
        finish();
        return null;
      }
      return s.call(A_HOME, '1.0', {
        bizScene: BIZ, version: PAGE_VER, latitude: s.lat, longitude: s.lng,
        cpnCodes: JSON.stringify(CPN)
      }).then(function (home) {
        var lh = home.data || {};
        var star = findStar(lh, 0);
        if (star === null) star = Number((((lh.property || {}).data || {}).STAR || {}).amount || 0);
        out.push('⭐ 幸运星 ' + star);
        return s.call(A_SIGN_QUERY, '1.0', { bizScene: BIZ, latitude: s.lat, longitude: s.lng }, ASAC_PAGEVIEW);
      }).then(function (sq) {
        var sd = (sq && sq.data) || {};
        var today = (sd.signInQueryPrizeDTOS || []).filter(function (x) { return x && x.today; })[0] || {};
        if (today.signIn) {
          out.push('✨ 今日已签到（第 ' + num(today.dayNo, 1) + ' 天）');
          return null;
        }
        var copyId = (sd.extInfo || {}).copyId || (today.extInfo || {}).copyId || rd(K_COPY) || '';
        if (copyId) wr(copyId, K_COPY);
        if (!copyId) {
          out.push('未拿到 copyId，跳过签到');
          return null;
        }
        var payload = { bizScene: BIZ, latitude: s.lat, longitude: s.lng, copyId: copyId };
        var award = ((today.extInfo || {}).stageAward || [])[0] || {};
        ['actCode', 'sceneCode', 'prizeMark', 'signInDay'].forEach(function (k) {
          if (award[k] !== undefined && award[k] !== '') payload[k] = award[k];
        });
        var order = (sd.signInRewardStrategy === 'SIGNIN_AND_RECEIVE') ? [A_SIGN_RECEIVE, A_SIGN_ONLY] : [A_SIGN_ONLY, A_SIGN_RECEIVE];
        var attempt = function (i) {
          if (i >= order.length) {
            out.push('签到未完成');
            return null;
          }
          return s.call(order[i], '1.0', payload, ASAC_SIGNIN).then(function (r) {
            var d = (r && r.data) || {};
            var msg = [d.errorMsg, d.errorCode, r && r.ret].filter(Boolean).join(' | ');
            if (r && r.ok) {
              var sum = (d.rewards || []).reduce(function (n, it) {
                return n + num(it.equityValue, it.prizeValue, it.value);
              }, 0);
              out.push('✅ 签到成功 +' + sum + ' 星');
              return null;
            }
            if (ALREADY_RE.test(msg)) {
              out.push('✨ 今日已签到');
              return null;
            }
            if (i < order.length - 1) return attempt(i + 1);
            out.push((RISK_RE.test(msg) ? '⚠️ 签到被风控拦下' : '❌ 签到失败') + '：' + String(msg).slice(0, 40));
            return null;
          });
        };
        return attempt(0);
      });
    }).then(function () {
      finish();
    }).catch(function (e) {
      out.push('❌ 运行异常');
      out.push(String(e).slice(0, 160));
      finish();
    });
  })();
}
