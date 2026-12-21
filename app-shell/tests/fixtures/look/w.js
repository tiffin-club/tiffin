fetch('../sub/data.json').then(function (r) { return r.json(); }).then(function (d) { postMessage('worker: ' + d.said); }, function (e) { postMessage('failed: ' + e); });
