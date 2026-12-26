/* 小度开屏去广告：清空 flashScreen 返回的 list */
(function () {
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
