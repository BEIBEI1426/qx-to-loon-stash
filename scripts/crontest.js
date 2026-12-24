/* cron 存活探针：每分钟弹一条通知，用于确认 Stash 的定时任务是否真的被唤醒 */
(function () {
  var d = new Date();
  var stamp = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) +
              ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ':' + ('0' + d.getSeconds()).slice(-2);
  try { console.log('[crontest] ' + stamp); } catch (e) {}
  try {
    if (typeof $notify === 'function') $notify('cron 测试', stamp, '这条是定时任务发的，每分钟一条');
    else if (typeof $notification !== 'undefined' && $notification.post) $notification.post('cron 测试', stamp, '这条是定时任务发的，每分钟一条');
  } catch (e) {}
  $done();
})();
