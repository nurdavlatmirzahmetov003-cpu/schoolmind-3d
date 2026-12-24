/* CyberQuest: Алматы 2040 — embedding helper (M12). Include next to the game build:
 *   <script src="/game3d/embed.js"></script>   (or import('/game3d/embed.js') from a module)
 *   const game = CyberQuest.mount(document.querySelector('#game'), {
 *     src: '/game3d/index.html',   // default: index.html next to this script
 *     apiBase: '/game3d/api',      // optional: game API (default: "api" next to the game)
 *     locale: 'kk',                // kk | ru | en
 *     onMessage(msg) {}            // cq:ready / cq:auth / cq:progress / cq:certificate / cq:exit / cq:fullscreen
 *   });
 *   game.fullscreen(); game.setLocale('ru'); game.backToLobby(); game.destroy();
 * Contract and deployment notes: docs/EMBED.md. Plain ES2017, no dependencies. */
(function () {
  var here = (document.currentScript && document.currentScript.src) || (typeof location !== 'undefined' ? location.href : '');
  function mount(element, opts) {
    opts = opts || {};
    if (!element) throw new Error('CyberQuest.mount: element is required');
    var src = new URL(opts.src || new URL('index.html', here.indexOf('/embed.js') > 0 ? here : location.href).href, location.href);
    src.searchParams.set('host', location.origin);
    if (opts.apiBase) src.searchParams.set('apiBase', opts.apiBase);
    if (opts.locale) src.searchParams.set('locale', opts.locale);
    var frame = document.createElement('iframe');
    frame.src = src.href; frame.title = opts.title || 'CyberQuest: Алматы 2040';
    frame.allow = 'fullscreen; autoplay; gamepad; screen-wake-lock';
    frame.setAttribute('allowfullscreen', '');
    frame.style.cssText = 'width:100%;height:100%;border:0;display:block;background:#070a18';
    element.appendChild(frame);
    var origin = src.origin;
    function send(type, data) { if (frame.contentWindow) frame.contentWindow.postMessage(Object.assign({}, data || {}, { type: type }), origin); }
    function onMessage(e) {
      if (e.source !== frame.contentWindow || e.origin !== origin) return;
      var d = e.data; if (!d || typeof d.type !== 'string' || d.type.indexOf('cq:') !== 0) return;
      if (typeof opts.onMessage === 'function') opts.onMessage(d);
    }
    window.addEventListener('message', onMessage);
    return {
      iframe: frame,
      send: send,
      setLocale: function (l) { send('cq:locale', { locale: l }); },
      backToLobby: function () { send('cq:exit'); },
      /* call from a click handler: browsers only allow full screen after a user gesture */
      fullscreen: function () { var f = frame.requestFullscreen || frame.webkitRequestFullscreen; return f ? f.call(frame) : Promise.reject(new Error('no fullscreen')); },
      destroy: function () { window.removeEventListener('message', onMessage); frame.remove(); },
    };
  }
  window.CyberQuest = { mount: mount, version: '0.12' };
})();
