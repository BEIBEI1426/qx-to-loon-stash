/* 小度清理：开屏广告 + 会员推广横幅；改动时打标记头便于排查 */
(function () {
  var raw = ($response && $response.body) || "";
  if (!raw) { $done({}); return; }
  var d;
  try { d = JSON.parse(raw); } catch (e) { $done({}); return; }
  var changed = false, kind = "";

  if (d && d.data && Array.isArray(d.data.list) && d.data.list.length &&
      JSON.stringify(d.data.list).indexOf("screenStyle") >= 0) {
    d.data.list = [];
    d.data.isSkip = true;
    if (d.data.config) d.data.config.dailyMaxShowTimes = 0;
    changed = true; kind = "splash";
  }

  function walk(o) {
    if (!o || typeof o !== "object") return;
    if (Array.isArray(o)) { for (var i = 0; i < o.length; i++) walk(o[i]); return; }
    if (Object.prototype.hasOwnProperty.call(o, "vipCenterEntry")) {
      delete o.vipCenterEntry;
      changed = true;
      if (!kind) kind = "vip";
    }
    for (var k in o) walk(o[k]);
  }
  walk(d);

  if (changed) {
    var h = {};
    try { for (var kk in ($response.headers || {})) h[kk] = $response.headers[kk]; } catch (e) {}
    h["x-xd-hit"] = kind;
    $done({ body: JSON.stringify(d), headers: h });
  } else {
    $done({});
  }
})();
