/* iPhone double-tap zoom guard, loaded by every page.
   touch-action:manipulation (themes.css) is the standard fix, but the installed app on iOS still zoomed on a double tap.
   So a second one-finger tap within 350 ms at the same spot is turned into a plain click: preventDefault on touchend stops
   iOS from zooming, and el.click() re-sends the click it swallowed (counters such as the tasbeeh use pointerdown, so nothing
   counts twice). Text fields keep their own double-tap (select word).
   Pinch-zoom is also blocked (owner's request: the app should not zoom), except on reading pages marked <html data-zoom="on">
   (scanned books, Dua e Kamil, Quran) where pinch is the only way to read small print. iOS ignores user-scalable=no, but its
   WebKit gesture events and two-finger touchmove can still be cancelled; Android follows the viewport meta. */
(function () {
  if (window.__noDblZoom) return;
  window.__noDblZoom = true;
  var last = 0, lx = 0, ly = 0;
  document.addEventListener("touchend", function (e) {
    var t = e.changedTouches && e.changedTouches[0], now = Date.now();
    if (!t || e.touches.length) return;   // a finger is still down → pinch, not a tap
    var quick = now - last < 350 && Math.abs(t.clientX - lx) < 40 && Math.abs(t.clientY - ly) < 40;
    last = quick ? 0 : now; lx = t.clientX; ly = t.clientY;   // reset after a caught double so a triple tap is two singles
    var el = e.target && e.target.nodeType === 1 ? e.target : e.target && e.target.parentElement;
    if (!quick || !el || el.closest("input,textarea,select,[contenteditable]")) return;
    e.preventDefault();
    el.click();
  }, { passive: false });
  if (document.documentElement.hasAttribute("data-zoom")) return;
  var stop = function (e) { e.preventDefault(); };
  document.addEventListener("gesturestart", stop, { passive: false });
  document.addEventListener("gesturechange", stop, { passive: false });
  document.addEventListener("touchmove", function (e) { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
})();
