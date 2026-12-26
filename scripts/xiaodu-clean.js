/* 小度清理：开屏广告 + 会员推广横幅 */
(function () {
  var raw = ($response && $response.body) || "";
  if (!raw) { $done({}); return; }
  var changed = false;
  var d;
  try { d = JSON.parse(raw); } catch (e) { $done({}); return; }

  // 1) 开屏广告
  if (d && d.data && Array.isArray(d.data.list) && d.data.list.length &&
      JSON.stringify(d.data.list).indexOf("screenStyle") >= 0) {
    d.data.list = [];
    d.data.isSkip = true;
    if (d.data.config) d.data.config.dailyMaxShowTimes = 0;
    changed = true;
  }

  // 2) 会员推广横幅 vipCenterEntry
  function walk(o) {
    if (!o || typeof o !== "object") return;
    if (Array.isArray(o)) { for (var i = 0; i < o.length; i++) walk(o[i]); return; }
    if (o.vipCenterEntry && typeof o.vipCenterEntry === "object") {
      o.vipCenterEntry.enabled = false;
      o.vipCenterEntry.title = "";
      o.vipCenterEntry.subTitle = "";
      o.vipCenterEntry.backgroundUrl = "";
      if (o.vipCenterEntry.button) o.vipCenterEntry.button.text = "";
      changed = true;
    }
    for (var k in o) walk(o[k]);
  }
  walk(d);

  if (changed) $done({ body: JSON.stringify(d) });
  else $done({});
})();
