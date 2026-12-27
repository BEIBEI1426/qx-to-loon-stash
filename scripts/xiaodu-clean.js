/* 小度清理：开屏广告 + 会员推广横幅（删除字段版） */
(function () {
  var raw = ($response && $response.body) || "";
  if (!raw) { $done({}); return; }
  var d;
  try { d = JSON.parse(raw); } catch (e) { $done({}); return; }
  var changed = false;

  // 开屏广告
  if (d && d.data && Array.isArray(d.data.list) && d.data.list.length &&
      JSON.stringify(d.data.list).indexOf("screenStyle") >= 0) {
    d.data.list = [];
    d.data.isSkip = true;
    if (d.data.config) d.data.config.dailyMaxShowTimes = 0;
    changed = true;
  }

  // 会员推广横幅：直接删除字段
  function walk(o) {
    if (!o || typeof o !== "object") return;
    if (Array.isArray(o)) { for (var i = 0; i < o.length; i++) walk(o[i]); return; }
    if (Object.prototype.hasOwnProperty.call(o, "vipCenterEntry")) {
      delete o.vipCenterEntry;
      changed = true;
    }
    for (var k in o) walk(o[k]);
  }
  walk(d);

  if (changed) $done({ body: JSON.stringify(d) });
  else $done({});
})();
