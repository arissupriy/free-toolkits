// Bookmarklet "Copy This Page's Headers" — free-toolkits (#151).
//
// English variant (i18n): same mechanism as headers-bookmarklet.js,
// English alert/prompt text, opens the EN tool page.
(async function () {
  var TOOL_URL = '__SITE__/en/tools/headers-audit/?source=bookmarklet';

  function gagal(pesan) {
    alert(
      'Bookmarklet free-toolkits: ' + pesan +
      '\n\nManual way: on this page open DevTools \u2192 Network \u2192 click the main request \u2192 Response Headers \u2192 copy, then paste into the HTTP Security Headers Auditor tool.'
    );
  }

  var res;
  try {
    res = await fetch(location.href, { credentials: 'same-origin' });
  } catch (e) {
    gagal('could not fetch this page\'s headers (' + (e && e.message ? e.message : 'fetch failed') + ').');
    return;
  }

  var lines = [];
  res.headers.forEach(function (value, name) {
    lines.push(name + ': ' + value);
  });
  var text = lines.join('\n');
  if (!text) {
    gagal('the server returned no readable headers.');
    return;
  }

  var disalin = false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      disalin = true;
    }
  } catch (e) {
  }

  if (!disalin) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      disalin = document.execCommand('copy');
      document.body.removeChild(ta);
    } catch (e) {
      disalin = false;
    }
  }

  if (!disalin) {
    var manual = window.prompt(
      'Copy the headers below (Ctrl+C / Cmd+C), then paste them into the HTTP Security Headers Auditor tool:',
      text
    );
    if (manual === null) return; // user cancelled
  }

  window.open(TOOL_URL, '_blank');
})();
