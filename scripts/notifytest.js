/* 通知测试：请求命中时分别用 $notification.post 和 $notify 发通知 */
(function () {
  var log = [];
  try {
    if (typeof $notification !== 'undefined' && $notification.post) {
      $notification.post('通知测试 A', '$notification.post', '直接调用');
      log.push('A-ok');
    } else { log.push('A-missing'); }
  } catch (e) { log.push('A-err:' + e); }
  try {
    if (typeof $notify === 'function') {
      $notify('通知测试 B', '$notify 兼容层', '经兼容层调用');
      log.push('B-ok');
    } else { log.push('B-missing'); }
  } catch (e) { log.push('B-err:' + e); }
  var h = {};
  try { var s = ($request && $request.headers) ? $request.headers : {}; for (var k in s) h[k] = s[k]; } catch (e) {}
  h['x-notify-test'] = log.join('|');
  try { console.log('[notifytest] ' + log.join('|')); } catch (e) {}
  $done({ headers: h });
})();
