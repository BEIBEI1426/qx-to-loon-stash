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
//2025/07/26  22:55
/*
@Name：老百姓大药房小程序
@Author：怎么肥事
[rewrite_local]
^https:\/\/mall\.lbxcn\.com\/mall\/scc-point-member\/crm-api\/bonus\/sign-in url script-request-body https://raw.githubusercontent.com/ZenmoFeiShi/Qx/refs/heads/main/LKXDYF.js

[task_local]
1 0 * * * https://raw.githubusercontent.com/ZenmoFeiShi/Qx/refs/heads/main/LKXDYF.js, tag=老百姓大药房签到, enabled=true

[MITM]
hostname = mall.lbxcn.com

*/

const key = "lbx_signin_data";
const signUrl = "https://mall.lbxcn.com/mall/scc-point-member/crm-api/bonus/sign-in";

if ($request) {
  const saved = {
    url: $request.url,
    method: $request.method,
    headers: $request.headers,
    body: $request.body || ""
  };

  $prefs.setValueForKey(JSON.stringify(saved), key);
  $notify("老百姓大药房", "参数获取成功", "");
  $done({});
} else {
  const saved = $prefs.valueForKey(key);
  if (!saved) {
    $notify("老百姓大药房", "❌ 参数未获取", "请先手动打开App签到触发请求");
    $done();
    return;
  }

  const info = JSON.parse(saved);
  const request = {
    url: signUrl,
    method: "POST",
    headers: info.headers,
    body: info.body
  };

  $task.fetch(request).then(response => {
    try {
      const obj = JSON.parse(response.body);
      if (obj.code === 0) {
        const days = obj.data?.consecutiveDay ?? "未知";
        const bonus = obj.data?.bonus ?? "未知";
        $notify("老百姓大药房签到成功", "", `已签到${days}天，获得积分：${bonus}`);
      } else if (obj.message) {
        $notify("老百姓大药房签到失败", "", obj.message);
      } else {
        $notify("老百姓大药房签到返回异常", "", response.body);
      }
    } catch (e) {
      console.log("解析失败: " + e);
      $notify("老百姓大药房签到异常", "", response.body);
    }
    $done();
  }, err => {
    console.log("请求异常: " + JSON.stringify(err));
    $notify("老百姓大药房签到失败", "网络异常", JSON.stringify(err));
    $done();
  });
}
