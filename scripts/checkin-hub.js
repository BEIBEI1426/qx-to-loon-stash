/**
 * 抓取总览 · 一页看完所有签到脚本有没有抓到登录态
 *
 * 打开 http://1.1.1.1/checkin/hub 返回页面；加 ?format=json 返回同一份数据。
 * 数据来源：各脚本写进 checkin_registry 的登记 + <key>_status 的签到结果 + <key>_ck 的抓取时间。
 */
(function () {
  function rd(k) {
    try {
      if (typeof $persistentStore !== "undefined" && $persistentStore) return $persistentStore.read(k);
      if (typeof $prefs !== "undefined" && $prefs) return $prefs.valueForKey(k);
    } catch (e) {}
    return null;
  }
  function num(v) {
    var n = Number(v);
    return isFinite(n) && n > 0 ? n : 0;
  }
  function esc(t) {
    return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function dayOf(t) {
    var d = new Date(t + 8 * 3600 * 1000);
    return d.toISOString().slice(5, 10).replace("-", "/");
  }
  function ago(t) {
    var days = Math.floor((Date.now() - t) / 86400000);
    if (days <= 0) return "今天";
    return days + " 天前";
  }

  var req = (typeof $request !== "undefined") ? $request : null;
  var url = req && req.url ? String(req.url) : "";
  if (!/\/checkin\/(hub|cookies)/.test(url)) { $done({}); return; }

  var reg = {};
  try { reg = JSON.parse(rd("checkin_registry") || "{}") || {}; } catch (e) { reg = {}; }

  var rows = Object.keys(reg).map(function (k) {
    var info = reg[k] || {};
    var st = null;
    try { st = JSON.parse(rd(k) || "null"); } catch (e) { st = null; }
    var prefix = k.replace(/_status$/, "");
    return {
      key: k,
      name: String(info.name || prefix),
      author: String(info.author || ""),
      run: String(info.run || ""),
      st: st,
      ck: num(rd(prefix + "_ck")),
    };
  }).sort(function (a, b) { return a.name.localeCompare(b.name, "zh"); });

  if (/format=json/.test(url)) {
    $done({ response: { status: 200, headers: { "Content-Type": "application/json; charset=utf-8" }, body: JSON.stringify({ v: 1, t: Date.now(), rows: rows }) } });
    return;
  }

  var got = rows.filter(function (r) { return r.ck; }).length;
  var missing = rows.filter(function (r) { return !r.ck && r.st && r.st.s === "none"; }).length;

  var body = rows.map(function (r) {
    var s = r.st || {};
    var state = s.s || "";
    var cls = state === "ok" ? "ok" : state === "cookie" ? "warn" : state === "fail" ? "bad" : "none";
    var stateText = state === "ok" ? "成功" : state === "cookie" ? "需重抓" : state === "fail" ? "失败" : state === "none" ? "未使用" : "—";
    var when = s.t ? dayOf(s.t) : "";
    var ckCell = r.ck
      ? '<span class="ck ok">已抓</span><small>' + ago(r.ck) + "（" + dayOf(r.ck) + "）</small>"
      : (state === "none" ? '<span class="ck bad">未抓</span>' : '<span class="ck unk">未知</span>');
    var detail = [s.msg, s.asset].filter(Boolean).join(" · ");
    return '<tr><td><b>' + esc(r.name) + "</b>" +
      (r.author ? '<small class="au">' + esc(r.author) + "</small>" : "") +
      (detail ? '<small class="d">' + esc(detail).slice(0, 160) + "</small>" : "") +
      "</td><td><span class=\"st " + cls + "\">" + stateText + "</span>" + (when ? '<small class="d">' + when + "</small>" : "") +
      "</td><td>" + ckCell + "</td><td>" +
      (r.run ? '<a class="go" href="' + esc(r.run) + '">签到</a>' : "") +
      "</td></tr>";
  }).join("");

  var html = '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1"><title>抓取总览</title><style>' +
    'body{margin:0;padding:14px 12px 30px;font:14px/1.5 -apple-system,"PingFang SC",sans-serif;background:#0f1723;color:#e8eef6}' +
    'h1{margin:0 0 4px;font-size:18px}p.sub{margin:0 0 12px;color:#8ca0b8;font-size:12px}' +
    'table{width:100%;border-collapse:collapse;table-layout:fixed}' +
    'th:nth-child(1),td:nth-child(1){width:44%}th:nth-child(2),td:nth-child(2){width:18%}' +
    'th:nth-child(3),td:nth-child(3){width:26%}th:nth-child(4),td:nth-child(4){width:12%;text-align:right}' +
    'th,td{text-align:left;padding:9px 5px;border-bottom:1px solid #1e2a3a;vertical-align:top;font-size:13px;overflow-wrap:anywhere}' +
    'th{color:#8ca0b8;font-weight:500;font-size:12px}td b{font-weight:600}' +
    'small{display:block;color:#7d90a8;font-size:11px;margin-top:2px}' +
    '.st{display:inline-block;border-radius:6px;padding:1px 6px;font-size:11px}' +
    '.st.ok,.ck.ok{background:#123524;color:#5fd39a}.st.warn,.ck.unk{background:#3a2c10;color:#e6b45c}' +
    '.st.bad,.ck.bad{background:#3a1a1c;color:#f08b8b}.st.none{background:#222c3a;color:#9aa9ba}' +
    '.au{display:inline-block;margin-left:6px;color:#6d7f95}' +
    'a.go{display:inline-block;border:1px solid #2b3b50;border-radius:8px;padding:4px 8px;color:#7cb3ff;text-decoration:none;font-size:12px}' +
    '</style></head><body><h1>抓取总览</h1>' +
    '<p class="sub">共 ' + rows.length + ' 个脚本 · 已抓 ' + got + ' 个' + (missing ? ' · 未抓 ' + missing + ' 个' : "") +
    " · 更新于 " + new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(11, 16) + "</p>" +
    (rows.length ? '<table><tr><th>脚本</th><th>最近签到</th><th>登录态</th><th></th></tr>' + body + "</table>"
      : '<p class="sub">还没有脚本登记，先跑一次任意签到脚本。</p>') +
    "</body></html>";

  $done({ response: { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" }, body: html } });
})();
