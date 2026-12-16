/* Mumin logo loader for the Dua / Quran / book pages: an opaque cover with the Mumin mark filling from grey to colour (bottom → top) until the page is ready,
   then everything appears at once. Pages that load content late call muminLoader.hold() at start and muminLoader.done() when ready;
   others are released on window "load" + fonts. Fixed headers (z-index ≥ 5) stay above it, so Back always works. */
(function () {
  var d = document, h = d.documentElement, held = false, off = false;
  h.classList.add("mldg");
  var st = d.createElement("style");
  st.textContent = "html.mldg body{visibility:hidden}html.mldg #mldr,html.mldg header{visibility:visible}#mldr{position:fixed;inset:0;z-index:4;display:grid;place-items:center;background:var(--bg,#faf6ee);transition:opacity .25s}"
    + "html:not(.mldg) #mldr{opacity:0;pointer-events:none}"
    + "#mldr i{position:relative;width:96px;height:85px}"
    + "#mldr img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}"
    + "#mldr .g{filter:grayscale(1);opacity:.35}"
    + "#mldr .c{animation:mldf 1.8s ease-in-out infinite}"
    + "@keyframes mldf{0%{clip-path:inset(100% 0 0 0)}70%,100%{clip-path:inset(0 0 0 0)}}"
    + "@media(prefers-reduced-motion:reduce){#mldr .c{animation:none}}";
  (d.head || h).appendChild(st);
  var src = (d.currentScript && d.currentScript.src || "").replace(/dua\/loader\.js.*$/, "icons/logo-mark.png");
  function put() { var el = d.createElement("div"); el.id = "mldr"; el.setAttribute("role", "status"); el.setAttribute("aria-label", "Loading"); el.innerHTML = '<i><img class="g" alt="" src="' + src + '"><img class="c" alt="" src="' + src + '"></i>'; d.body.appendChild(el); }
  d.body ? put() : d.addEventListener("DOMContentLoaded", put);
  function hide() { if (off) return; off = true; h.classList.remove("mldg"); setTimeout(function () { var el = d.getElementById("mldr"); if (el) el.remove(); }, 300); }
  window.muminLoader = {
    hold: function () { held = true; },
    done: function () { (d.fonts && d.fonts.ready ? d.fonts.ready : Promise.resolve()).then(hide, hide); }
  };
  addEventListener("load", function () { if (!held) window.muminLoader.done(); });
  setTimeout(hide, 15000);   // never stay on the logo forever (slow network / font CDN)
})();
