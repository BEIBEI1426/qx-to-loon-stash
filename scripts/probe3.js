/* probe3：探测 Stash 脚本环境里到底有哪些全局对象，结果写进请求头 x-env */
(function () {
  var g = (typeof globalThis !== 'undefined') ? globalThis : this;
  function t(n) { try { return (typeof g[n] === 'undefined') ? '0' : '1'; } catch (e) { return '?'; } }
  var env = [
    'HC=' + t('$httpClient'),
    'TASK=' + t('$task'),
    'PREFS=' + t('$prefs'),
    'PS=' + t('$persistentStore'),
    'NOTIFY=' + t('$notify'),
    'NOTE=' + t('$notification'),
    'DONE=' + t('$done'),
    'REQ=' + t('$request'),
    'RESP=' + t('$response')
  ].join(',');
  var h = {};
  try { var src = ($request && $request.headers) ? $request.headers : {}; for (var k in src) h[k] = src[k]; } catch (e) {}
  h['x-env'] = env;
  try { console.log('[probe3] ' + env); } catch (e) {}
  try {
    if (typeof $notify === 'function') $notify('环境探测', env.slice(0, 60), env);
    else if (typeof $notification !== 'undefined' && $notification.post) $notification.post('环境探测', 'no $notify', env);
  } catch (e) {}
  $done({ headers: h });
})();
