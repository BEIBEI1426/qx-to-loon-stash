/* 抓包用：只记录，不修改任何内容 */
(function () {
  try {
    var u = ($request && $request.url) || '';
    var b = ($request && $request.body) || '';
    console.log('[capture] ' + u + ' | body=' + String(b).slice(0, 300));
  } catch (e) {}
  $done({});
})();
