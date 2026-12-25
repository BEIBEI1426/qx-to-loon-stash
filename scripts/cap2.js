/* 抓包：把请求体编码后写进请求头，便于从 Stash 日志读取 */
(function () {
  try {
    var b = ($request && $request.body) || "";
    var h = {};
    var src = ($request && $request.headers) || {};
    for (var k in src) h[k] = src[k];
    h['x-cap-len'] = String(b.length);
    var b64 = "";
    try { b64 = btoa(unescape(encodeURIComponent(String(b)))); } catch (e) { b64 = ""; }
    h['x-cap-b64'] = b64.slice(0, 800);
    $done({ headers: h });
  } catch (e) { $done({}); }
})();
