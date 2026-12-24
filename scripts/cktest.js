/* CK 链路测试：请求阶段抓 qm-user-token 并存储；cron 阶段把存储值的长度发出去 */
(function () {
  var KEY = 'ck_test';
  var prefs = null;
  try {
    if (typeof $prefs !== 'undefined' && $prefs && $prefs.setValueForKey) prefs = $prefs;
    else if (typeof $persistentStore !== 'undefined') prefs = {
      valueForKey: function (k) { return $persistentStore.read(k); },
      setValueForKey: function (v, k) { return $persistentStore.write(v, k); }
    };
  } catch (e) {}

  function finish(obj) { try { $done(obj || {}); } catch (e) {} }

  try {
    if (typeof $request !== 'undefined' && $request) {
      var h = $request.headers || {}, tok = '';
      for (var k in h) { if (String(k).toLowerCase() === 'qm-user-token') tok = String(h[k]); }
      if (tok && prefs) { try { prefs.setValueForKey(tok, KEY); } catch (e) {} }
      var nh = {};
      for (var k2 in h) nh[k2] = h[k2];
      nh['x-ck-len'] = String((tok || '').length);
      try { console.log('[cktest] capture len=' + (tok || '').length); } catch (e) {}
      finish({ headers: nh });
      return;
    }
  } catch (e) {}

  var saved = null;
  try { if (prefs) saved = prefs.valueForKey(KEY); } catch (e) {}
  var len = saved ? String(saved).length : 0;
  var url = 'https://webapi.qmai.cn/web/catering/common/common-info?src=cron&cklen=' + len;
  try { console.log('[cktest] cron report len=' + len); } catch (e) {}
  try {
    if (typeof $httpClient !== 'undefined') { $httpClient.get(url, function () { finish(); }); return; }
    if (typeof $task !== 'undefined' && $task.fetch) { $task.fetch({ url: url }).then(finish, finish); return; }
  } catch (e) {}
  finish();
})();
