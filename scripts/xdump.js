/* 只读探针 v2：按响应内容判断是否像广告，带出来分析；不修改任何内容 */
(function () {
  var body = "";
  try { body = String(($response && $response.body) || ""); } catch (e) {}
  if (!body || body.length < 20) { $done({}); return; }
  var looksAd = /splash|advertis|"ad"|adId|adInfo|imgUrl|jumpUrl|exposure|clickUrl/i.test(body);
  if (!looksAd) { $done({}); return; }
  var b64 = "";
  try { b64 = btoa(unescape(encodeURIComponent(body))); } catch (e) { b64 = ""; }
  var url = "https://xiaodu.baidu.com/saiya/cap?len=" + body.length + "&b=" + encodeURIComponent(b64.slice(0, 2000));
  try {
    if (typeof $httpClient !== "undefined") { $httpClient.get(url, function () { $done({}); }); return; }
  } catch (e) {}
  $done({});
})();
