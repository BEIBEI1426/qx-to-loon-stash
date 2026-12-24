/* --- QX API compatibility shim (added by converter) --- */
(function () {
  var g = (typeof globalThis !== 'undefined') ? globalThis : this;
  try {
    if (typeof g.$httpClient === 'undefined') return;
    if (typeof g.$task === 'undefined') {
      g.$task = {
        fetch: function (o) {
          return new Promise(function (resolve, reject) {
            var method = (o && o.method ? o.method : 'GET').toUpperCase();
            var url = o.url, headers = o.headers || {}, body = o.body;
            var cb = function (err, resp, data) {
              if (err) { reject({ error: err }); return; }
              resp = resp || {};
              resolve({ statusCode: resp.status || resp.statusCode, headers: resp.headers || {}, body: data });
            };
            try {
              if (method === 'POST') g.$httpClient.post(url, headers, body, cb);
              else if (method === 'PUT') g.$httpClient.put(url, headers, body, cb);
              else if (method === 'DELETE') g.$httpClient.delete(url, headers, body, cb);
              else g.$httpClient.get(url, headers, cb);
            } catch (e) { reject({ error: String(e) }); }
          });
        }
      };
    }
    if (typeof g.$prefs === 'undefined' && typeof g.$persistentStore !== 'undefined') {
      g.$prefs = {
        valueForKey: function (k) { return g.$persistentStore.read(k); },
        setValueForKey: function (v, k) { return g.$persistentStore.write(v, k); },
        removeValueForKey: function (k) { return g.$persistentStore.write(null, k); }
      };
    }
    if (typeof g.$notify === 'undefined' && typeof g.$notification !== 'undefined') {
      g.$notify = function (t, s, b, o) { return g.$notification.post(t, s, b, o); };
    }
    if (typeof g.$response !== 'undefined' && g.$response && g.$response.statusCode == null && g.$response.status != null) {
      try { g.$response.statusCode = g.$response.status; } catch (e) {}
    }
  } catch (e) {}
})();
var headers = $request.headers || {};
var hasClientKey = false;
try {
  var config = JSON.parse($prefs.valueForKey("YouTubeConfig") || "{}");
  var platform = Object.keys(headers).some(function (name) {
    return name.toLowerCase() === "user-agent" && /music/i.test(headers[name]);
  }) ? "youtubeMusic" : "youtube";
  hasClientKey = !!(config[platform] && config[platform].clientKey);
} catch (e) {}
if (!hasClientKey) {
  Object.keys(headers).forEach(function (name) {
    if (name.toLowerCase() === "x-youtube-hot-hash-data") delete headers[name];
  });
  $done({ headers: headers });
} else {
  $done({});
}
