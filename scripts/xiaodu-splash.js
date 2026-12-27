/* 小度开屏去广告：清空 flashScreen 返回的 list */
(function () {
  var arg = (typeof $argument !== "undefined" && $argument) ? String($argument) : "";
  function flag(name, def) {
    var m = arg.match(new RegExp(name + "=(true|false)"));
    return m ? m[1] === "true" : def;
  }
  if (!flag("block_splash", true)) { $done({}); return; }
  try {
    var d = JSON.parse(($response && $response.body) || "{}");
    if (d && d.data) {
      d.data.list = [];
      d.data.isSkip = true;
      if (d.data.config) d.data.config.dailyMaxShowTimes = 0;
    }
    $done({ body: JSON.stringify(d) });
  } catch (e) {
    $done({});
  }
})();
