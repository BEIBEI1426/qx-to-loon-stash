/* 定时任务探针：每分钟发一个带标记的请求，用于确认 Stash 的 cron 是否真的在跑 */
(function () {
  var url = 'https://webapi.qmai.cn/web/catering/common/common-info?cronprobe=1';
  try { console.log('[cronprobe] fire'); } catch (e) {}
  try {
    if (typeof $notify === 'function') $notify('定时任务探针', 'cron 正常触发', new Date().toISOString());
    else if (typeof $notification !== 'undefined' && $notification.post) $notification.post('定时任务探针', 'cron 正常触发', new Date().toISOString());
  } catch (e) {}
  var done = function () { try { $done(); } catch (e) {} };
  try {
    if (typeof $httpClient !== 'undefined') $httpClient.get(url, function () { done(); });
    else if (typeof $task !== 'undefined' && $task.fetch) $task.fetch({ url: url }).then(done, done);
    else done();
  } catch (e) { done(); }
})();
