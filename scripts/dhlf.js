/* --- 签到战报上报（added by BEIBEI1426，勿删） --- */
(function () {
  var g = (typeof globalThis !== "undefined") ? globalThis : this;
  var KEY = "dhlf", NAME = "逗号立方 签到", AUTHOR = "beiqiu";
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
/* 逗号立方 · 微信小程序每日签到 */
var KEY_TOKEN = 'dhlf_token';
var UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.81(0x18005136) NetType/WIFI Language/zh_CN';
var REF = 'https://servicewechat.com/wx66cc8311d124122d/399/page-frame.html';
var BASE = 'https://user.commacube.com/api';
var SHAKE = 'https://shake.commacube.com/api';
var GAME_CHANCE = 114;   // 游戏次数用这个 id
var GAME_DRAW = 115;     // 抽奖用这个 id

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
function fetchJSON(url) {
  return new Promise(function (resolve, reject) {
    var headers = { 'User-Agent': UA, 'Referer': REF, 'Accept': 'application/json' };
    var handle = function (err, resp, data) {
      if (err) return reject(String(err));
      try { resolve(JSON.parse(data)); } catch (e) { reject('返回不是 JSON: ' + String(data).slice(0, 120)); }
    };
    try {
      if (typeof $task !== 'undefined' && $task.fetch) {
        $task.fetch({ url: url, headers: headers }).then(function (r) { handle(null, r, r.body); }, function (e) { handle(e || 'fetch error'); });
      } else if (typeof $httpClient !== 'undefined') {
        $httpClient.get({ url: url, headers: headers }, handle);
      } else {
        reject('没有可用的 HTTP 客户端');
      }
    } catch (e) { reject(String(e)); }
  });
}

function postJSON(url, obj) {
  var body = JSON.stringify(obj);
  return new Promise(function (resolve, reject) {
    var headers = { 'User-Agent': UA, 'Referer': REF, 'Content-Type': 'application/json', 'Accept': 'application/json' };
    var handle = function (err, resp, data) {
      if (err) return reject(String(err));
      try { resolve(JSON.parse(data)); } catch (e) { reject('返回不是 JSON: ' + String(data).slice(0, 120)); }
    };
    try {
      if (typeof $task !== 'undefined' && $task.fetch) {
        $task.fetch({ url: url, method: 'POST', headers: headers, body: body }).then(function (r) { handle(null, r, r.body); }, function (e) { handle(e || 'fetch error'); });
      } else if (typeof $httpClient !== 'undefined') {
        $httpClient.post({ url: url, headers: headers, body: body }, handle);
      } else {
        reject('没有可用的 HTTP 客户端');
      }
    } catch (e) { reject(String(e)); }
  });
}

// 倒水我最强（user_game_id 1）：分数由客户端提交，直接补一笔并回读排名
function submitRank(uid, score) {
  if (!score) return Promise.resolve('');
  return postJSON(SHAKE + '/Usergame/addRankScore', { user_id: Number(uid), score: Number(score) })
    .then(function (r) {
      if (!r || r.code !== 1) return '倒水榜提交失败：' + ((r && r.msg) || '未知');
      return postJSON(SHAKE + '/Usergame/getGameRank', { user_id: Number(uid) }).then(function (g) {
        var list = (g && g.data && g.data.rank_list) || [];
        for (var i = 0; i < list.length; i++) {
          if (String(list[i].user_id) === String(uid)) {
            return '倒水榜 +' + score + ' 分，现在 ' + list[i].rank_score + ' 分第 ' + list[i].rank + ' 名';
          }
        }
        return '倒水榜 +' + score + ' 分';
      });
    })
    .catch(function (e) { return '倒水榜异常：' + String(e).slice(0, 60); });
}

// 抽奖：有次数就先扣次数再抽，最多抽 5 次，不用真的玩小程序里的游戏
function drawAll(uid) {
  var prizes = [];
  var step = function (round) {
    if (round >= 5) return Promise.resolve(prizes);
    return fetchJSON(SHAKE + '/Game/chance?u_id=' + uid + '&game_id=' + GAME_CHANCE).then(function (c) {
      var n = Number((c && c.chance) || 0);
      if (!n) return prizes;
      return fetchJSON(SHAKE + '/Common/reduceGameNum?u_id=' + uid + '&game_id=' + GAME_CHANCE)
        .then(function () {
          return fetchJSON(SHAKE + '/Common/getDraw?game_id=' + GAME_DRAW + '&u_id=' + uid);
        })
        .then(function (d) {
          var name = (d && d.data && d.data.name) || (d && d.msg) || '未知';
          prizes.push(name);
          return step(round + 1);
        });
    }).catch(function () { return prizes; });
  };
  return step(0);
}

// 抓 token：任何 commacube 接口带着 token 就存下来
if (typeof $request !== 'undefined' && $request) {
  var url = String($request.url || '');
  var body = String($request.body || '');
  var m = url.match(/[?&]token=([0-9a-fA-F-]{20,})/) || body.match(/"token"\s*:\s*"([^"]{20,})"/);
  if (m && rd(KEY_TOKEN) !== m[1]) {
    wr(m[1], KEY_TOKEN);
    say('逗号立方', '✅ Cookie 获取成功', 'token: ' + m[1].slice(0, 8) + '…');
  }
  $done({});
} else {
  (function () {
    var ARG = (typeof $argument !== 'undefined' && $argument) ? String($argument) : '';
    var mRank = ARG.match(/rank=(\d+)/);
    var RANK_SCORE = mRank ? Number(mRank[1]) : 0; // 排行榜无实际权益，默认不加
    var token = rd(KEY_TOKEN);
    if (!token) {
      say('逗号立方', '🚫 缺少 token', '打开「逗号立方」小程序，进签到页一次即可');
      $done();
      return;
    }
    fetchJSON(BASE + '/Signin/Signin?token=' + encodeURIComponent(token)).then(function (r) {
      var head = '';
      var extra = [];
      if (r && r.code === 1) {
        var d = r.data || {};
        head = '✅ 签到成功 +' + (d.reward || 0) + ' 积分';
        if (d.month_sign_num != null) extra.push('本月已签 ' + d.month_sign_num + ' 天');
        if (d.uid) wr(String(d.uid), 'dhlf_uid');
      } else if (r && r.code === 0) {
        head = '✨ ' + (r.msg || '今日已签到');
      } else {
        head = '❌ 签到失败';
        extra.push((r && r.msg) || '返回异常');
      }
      return fetchJSON(BASE + '/score/getScore?token=' + encodeURIComponent(token)).then(function (s) {
        var sd = (s && s.data) || {};
        if (s && s.code === 1) {
          var bonus = (sd.current_bonus != null) ? sd.current_bonus : sd.score;
          if (bonus != null) extra.push('当前积分 ' + bonus);
        }
        var uid = rd('dhlf_uid');
        if (!uid) {
          say('逗号立方', head, extra.join('\n'));
          $done();
          return;
        }
        drawAll(uid).then(function (prizes) {
          if (prizes.length) extra.push('抽奖 ' + prizes.length + ' 次：' + prizes.join('、'));
          return submitRank(uid, RANK_SCORE).then(function (line) {
            if (line) extra.push(line);
          });
        }).then(function () {
          say('逗号立方', head, extra.join('\n'));
          $done();
        });
      });
    }).catch(function (e) {
      say('逗号立方', '❌ 运行异常', String(e).slice(0, 160));
      $done();
    });
  })();
}
