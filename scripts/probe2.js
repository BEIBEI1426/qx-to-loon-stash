/* 探针 v2：命中则往请求头写 x-probe-hit，用于在服务端观察脚本是否执行 */
(function () {
  var h = {};
  try {
    var src = (typeof $request !== 'undefined' && $request && $request.headers) ? $request.headers : {};
    for (var k in src) h[k] = src[k];
    h['x-probe-hit'] = '1';
    console.log('[probe2] hit ' + (($request && $request.url) || ''));
  } catch (e) { console.log('[probe2] err ' + e); }
  try {
    if (typeof $notify === 'function') $notify('探针 v2 命中', '脚本确实执行了', '已往请求头写入 x-probe-hit');
    else if (typeof $notification !== 'undefined' && $notification.post) $notification.post('探针 v2 命中', '脚本确实执行了', '已往请求头写入 x-probe-hit');
  } catch (e) {}
  $done({ headers: h });
})();
