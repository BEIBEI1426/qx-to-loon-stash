/* 小度清理 v4：带无条件运行标记，便于确诊 */
(function () {
  function baseHeaders() {
    var h = {};
    try { for (var k in ($response.headers || {})) h[k] = $response.headers[k]; } catch (e) {}
    return h;
  }
  var raw = ($response && $response.body) || "";
  var d = null, parseErr = "";
  if (raw) {
    try { d = JSON.parse(raw); } catch (e) { parseErr = String((e && e.message) || e).slice(0, 60); }
  }
  if (!d) {
    var h1 = baseHeaders();
    h1["x-xd-run"] = "1";
    h1["x-xd-noparse"] = parseErr ? "err" : "empty";
    $done({ headers: h1 });
    return;
  }
  var changed = false, kind = "";
  if (d.data && Array.isArray(d.data.list) && d.data.list.length &&
      JSON.stringify(d.data.list).indexOf("screenStyle") >= 0) {
    d.data.list = []; d.data.isSkip = true;
    if (d.data.config) d.data.config.dailyMaxShowTimes = 0;
    changed = true; kind = "splash";
  }
  function walk(o) {
    if (!o || typeof o !== "object") return;
    if (Array.isArray(o)) { for (var i = 0; i < o.length; i++) walk(o[i]); return; }
    if (Object.prototype.hasOwnProperty.call(o, "vipCenterEntry")) {
      delete o.vipCenterEntry; changed = true; if (!kind) kind = "vip";
    }
    for (var k in o) walk(o[k]);
  }
  walk(d);
  var h2 = baseHeaders();
  h2["x-xd-run"] = "1";
  if (changed) h2["x-xd-hit"] = kind;
  $done({ body: JSON.stringify(d), headers: h2 });
})();
