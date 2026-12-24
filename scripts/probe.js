/* 探针：确认客户端是否拦到了目标域名的请求，不做任何修改 */
(function () {
  var req = (typeof $request !== 'undefined' && $request) ? $request : null;
  var url = req ? req.url : '(没有 $request)';
  var keys = req && req.headers ? Object.keys(req.headers) : [];
  var tok = '';
  if (req && req.headers) { for (var k in req.headers) { if (/token|cookie|auth/i.test(k)) tok += k + '=' + String(req.headers[k]).slice(0, 12) + ' '; } }
  var msg = url.slice(0, 90) + ' | 头数:' + keys.length + (tok ? ' | ' + tok.slice(0, 120) : '');
  try { console.log('[probe] 命中 ' + msg); } catch (e) {}
  try {
    if (typeof $notify === 'function') $notify('探针命中', '客户端拦到了', msg);
    else if (typeof $notification !== 'undefined' && $notification.post) $notification.post('探针命中', '客户端拦到了', msg);
  } catch (e) {}
  $done({});
})();
