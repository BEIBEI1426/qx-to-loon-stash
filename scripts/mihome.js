/* --- 签到战报上报（added by BEIBEI1426，勿删） --- */
(function () {
  var g = (typeof globalThis !== "undefined") ? globalThis : this;
  var KEY = "mihome", NAME = "米家商城 签到与任务", AUTHOR = "beiqiu";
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
/* 米家 App · 米金商城 签到 + 浏览任务
 * 签到：shop-api  infinite/do → infinite/done（taskType 110）
 * 浏览：shop-api  infinite/do → act-api act/lego/task/done/v2（taskType "200"）
 * 任务清单来自 navi/venue/page|batch 响应里 taskType 110 / 200 的条目
 *   110 = 签到（每天一次）  200 = 浏览任务（浏览 10 秒 +5 米金之类）
 */
var K = 'mihome_acts';
var SHOP = 'https://shop-api.retail.mi.com/mtop/mf/act/infinite/';
var LEGO = 'https://act-api.retail.mi.com/mtop/act/lego/task/done/v2';
var BAL = 'https://xiaomishop.retail.mi.com/mtop/xiaomishop/mi/amount/personal/center/info';
var UA_APP = 'MiHome/11.10.201.367 CFNetwork/3896.100.1.2.1 Darwin/27.0.0';
var KEEP = ['equipmenttype', 'x-user-agent', 'd-id', 'd-model', 'cookie', 'user-agent'];
var BUILD = 'v6';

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
  try { $notify(t, s, b); return; } catch (e) {}
  try { $notification.post(String(t), String(s), String(b)); return; } catch (e) {}
  try { console.log(t + ' | ' + s + ' | ' + b); } catch (e) {}
}
function today() {
  var d = new Date(Date.now() + 288e5);
  return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2);
}
function load() {
  var d = { headers: {}, signs: [], tasks: {} };
  try { d = JSON.parse(rd(K) || 'null') || d; } catch (e) {}
  if (!d.headers) d.headers = {};
  if (!Array.isArray(d.signs)) d.signs = [];
  if (!d.tasks) d.tasks = {};
  return d;
}
function save(d) { wr(JSON.stringify(d), K); }
function heads(d, extra) {
  var h = {
    'Accept': '*/*',
    'Content-Type': 'application/json',
    'user-agent': d.headers['user-agent'] || UA_APP,
    'cookie': d.headers.cookie || ''
  };
  ['equipmenttype', 'x-user-agent', 'd-id', 'd-model'].forEach(function (k) {
    if (d.headers[k]) h[k] = d.headers[k];
  });
  if (extra) for (var k2 in extra) h[k2] = extra[k2];
  return h;
}
function post(url, body, headers) {
  return new Promise(function (resolve, reject) {
    var done = function (err, resp, data) {
      if (err) return reject(String(err));
      try { resolve(JSON.parse(data)); } catch (e) { reject('返回不是 JSON: ' + String(data).slice(0, 80)); }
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
function awardTxt(list) {
  return list.map(function (x) {
    return (x.awardName || x.customAwardName || '奖励') + (x.awardValue ? '+' + x.awardValue : '');
  }).join('、');
}
function sumAward(list) {
  var n = 0;
  list.forEach(function (x) { var v = Number(x.awardValue || 0); if (!isNaN(v)) n += v; });
  return n;
}
function walkTasks(node, out, depth) {
  if (!node || typeof node !== 'object' || depth > 12) return;
  if (!Array.isArray(node) && node.taskName && node.taskId && node.actId) out.push(node);
  for (var k in node) {
    var v = node[k];
    if (v && typeof v === 'object') walkTasks(v, out, depth + 1);
  }
}
function why(r) {
  return String((r && (r.message || r.msg)) || ('code ' + (r && r.code)));
}

/* ---------- 抓设备头；顺手记下第一次见到的签到任务 ---------- */
if (typeof $response === 'undefined' && typeof $request !== 'undefined' && $request) {
  var u = String($request.url || '');
  if (/\/mtop\/mf\/act\/infinite\/do(\?|$)/.test(u)) {
    var hd = $request.headers || {};
    var keep = {};
    KEEP.forEach(function (k) {
      var v = hd[k];
      if (!v) {
        for (var kk in hd) {
          if (String(kk).toLowerCase() === k) { v = hd[kk]; break; }
        }
      }
      if (v) keep[k] = v;
    });
    var d0 = load();
    var before = d0.signs.length + Object.keys(d0.tasks).length;
    for (var k1 in keep) d0.headers[k1] = keep[k1];
    var p = {};
    try {
      var bd = JSON.parse($request.body || '[]');
      p = Array.isArray(bd) ? (bd[1] || {}) : (bd || {});
    } catch (e) {}
    /* 浏览任务的 do 也走这个地址，已知是浏览任务的就不算签到 */
    if (p.actId && p.taskId && !d0.tasks[String(p.taskId)]) {
      var hit = false;
      d0.signs.forEach(function (x) { if (x.taskId === String(p.taskId)) hit = true; });
      if (!hit) d0.signs.push({ actId: String(p.actId), taskId: String(p.taskId), name: '签到', at: '' });
    }
    save(d0);
    if (d0.signs.length + Object.keys(d0.tasks).length !== before) {
      say('米家商城', '✅ 参数已保存', '签到 ' + d0.signs.length + ' 个 · 浏览任务 ' + Object.keys(d0.tasks).length + ' 个');
    }
  }
  $done({});
}
/* ---------- 从商城页面响应里收集签到 / 浏览任务 ---------- */
else if (typeof $response !== 'undefined' && $response) {
  try {
    var body = String($response.body || '');
    if (body && body.length < 3000000 && body.indexOf('taskName') >= 0) {
      var d1 = load();
      var list = [];
      walkTasks(JSON.parse(body), list, 0);
      var t0 = today(), addS = 0, addT = 0, fin = 0;
      list.forEach(function (t) {
        var id = String(t.taskId || '');
        var type = Number(t.taskType);
        if (!id || !t.actId) return;
        var name = String(t.taskName || id).replace(/^\s+|\s+$/g, '');
        var total = Number(t.totalNumber || 1) || 1;
        var doneNow = Number(t.finishedNumber || 0) >= total;
        if (type === 110) {
          var s = null;
          d1.signs.forEach(function (x) { if (x.taskId === id) s = x; });
          if (!s) {
            s = { actId: String(t.actId), taskId: id, name: name, at: '' };
            d1.signs.push(s);
            addS++;
          }
          s.actId = String(t.actId);
          s.name = name;
          if (doneNow && s.at !== t0) { s.at = t0; fin++; }
        } else if (type === 200) {
          var tk = d1.tasks[id];
          if (!tk) {
            tk = { actId: String(t.actId), name: name, subType: Number(t.subType || 0), at: '' };
            d1.tasks[id] = tk;
            addT++;
          }
          tk.actId = String(t.actId);
          tk.name = name;
          tk.subType = Number(t.subType || 0);
          if (t.endTime) tk.end = Number(t.endTime);
          if (doneNow && tk.at !== t0) { tk.at = t0; fin++; }
        }
      });
      if (addS || addT || fin) {
        save(d1);
        say('米家商城', (addS || addT) ? '✅ 任务清单已保存' : '✅ 任务状态已同步',
          '签到 ' + d1.signs.length + ' 个 · 浏览任务 ' + Object.keys(d1.tasks).length + ' 个' +
          (fin ? '\n今日已完成 ' + fin + ' 项' : ''));
      }
    }
  } catch (e) {}
  $done({});
}
/* ---------- 定时执行 ---------- */
else {
  (function () {
    var d = load();
    if (!d.headers.cookie) {
      say('米家商城', '🚫 缺少登录态', '米家 App → 商城 → 进一次签到页和任务页');
      $done();
      return;
    }
    var t0 = today();
    var now = Date.now();
    var hh = heads(d);
    var lines = [];
    var okSign = 0, okTask = 0, gain = 0, fails = 0;

    var token = function (taskId, actId) {
      return post(SHOP + 'do', JSON.stringify([{}, { taskId: taskId, actId: actId }]), hh)
        .then(function (r) { return (r && r.data && r.data.taskToken) || ''; });
    };

    /* 签到 */
    var signList = d.signs.filter(function (s) { return s.at !== t0; });
    var si = 0;
    var nextSign = function () {
      if (si >= signList.length) return Promise.resolve();
      var s = signList[si++];
      return token(s.taskId, s.actId).then(function (tk) {
        if (!tk) { fails++; lines.push('⚠️ ' + s.name + ' 没拿到 token'); return nextSign(); }
        return post(SHOP + 'done', JSON.stringify([{}, { taskToken: tk, actId: s.actId, taskType: 110 }]), hh)
          .then(function (r) {
            var aw = (r && r.data && r.data.awardList) || [];
            if (r && r.code === 0 && aw.length) {
              okSign++; s.at = t0; gain += sumAward(aw);
              lines.push('✅ ' + s.name + ' ' + awardTxt(aw));
            } else if (String(r && r.code) === '200001' || /上限|已签|已领|重复/.test(why(r))) {
              s.at = t0;
              lines.push('✨ ' + s.name + ' 今日已签');
            } else {
              fails++;
              lines.push('❌ ' + s.name + '：' + why(r).slice(0, 40));
            }
            save(d);
            return nextSign();
          });
      }).catch(function (e) {
        fails++;
        lines.push('❌ ' + s.name + ' 异常：' + String(e).slice(0, 40));
        return nextSign();
      });
    };

    /* 浏览任务 */
    var taskList = Object.keys(d.tasks).filter(function (k) {
      var t = d.tasks[k];
      if (t.at === t0) return false;
      if (t.end && Number(t.end) < now) return false;   /* 活动已过期 */
      return true;
    });
    var ti = 0;
    var lh = heads(d, { needlogin: 'true' });
    var nextTask = function () {
      if (ti >= taskList.length) return Promise.resolve();
      var id = taskList[ti++];
      var t = d.tasks[id];
      return token(id, t.actId).then(function (tk) {
        if (!tk) { fails++; lines.push('⚠️ ' + t.name + ' 没拿到 token'); return nextTask(); }
        return post(LEGO, JSON.stringify([{}, { taskToken: tk, taskType: '200' }]), lh)
          .then(function (r) {
            var aw = (r && r.data && r.data.awardList) || [];
            if (r && r.code === 0 && aw.length) {
              okTask++; t.at = t0; gain += sumAward(aw);
              lines.push('✅ ' + t.name + ' +' + sumAward(aw));
            } else if (String(r && r.code) === '200001' || /上限|已签|已领|重复/.test(why(r))) {
              t.at = t0;
              lines.push('✨ ' + t.name + ' 已领');
            } else {
              fails++;
              lines.push('❌ ' + t.name + '：' + why(r).slice(0, 40));
            }
            save(d);
            return nextTask();
          });
      }).catch(function (e) {
        fails++;
        lines.push('❌ ' + t.name + ' 异常：' + String(e).slice(0, 40));
        return nextTask();
      });
    };

    var balance = function () {
      return post(BAL, JSON.stringify([{}, { scene: 1, appId: 'mishop_rn' }]), hh)
        .then(function (r) { return (r && r.data && r.data.amountTotal); })
        .catch(function () { return null; });
    };

    nextSign().then(nextTask).then(balance).then(function (amt) {
      var head;
      if (gain > 0) head = '✅ 米金 +' + gain;
      else if (okSign + okTask > 0) head = '✅ 签到 ' + okSign + ' · 任务 ' + okTask;
      else if (!fails) head = '✨ 今日都已完成';
      else head = '⚠️ 有 ' + fails + ' 项没成功';
      var tail = lines.slice(0, 8).join('\n');
      if (lines.length > 8) tail += '\n…另 ' + (lines.length - 8) + ' 条';
      if (amt !== null && amt !== undefined) tail += '\n💰 米金余额 ' + amt;
      tail += '\n· 脚本 ' + BUILD;
      say('米家商城', head, tail);
      $done();
    }).catch(function (e) {
      say('米家商城', '❌ 运行异常', String(e).slice(0, 140));
      $done();
    });
  })();
}
