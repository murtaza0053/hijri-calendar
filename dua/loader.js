/* Mumin logo loader for the Dua / Quran / book pages: an opaque cover with the app icon in a colour-cycling ring until the page is ready,
   then everything appears at once. Pages that load content late call muminLoader.hold() at start and muminLoader.done() when ready;
   others are released on window "load" + fonts. Fixed headers (z-index ≥ 5) stay above it, so Back always works. */
(function () {
  var d = document, h = d.documentElement, held = false, off = false;
  h.classList.add("mldg");
  var st = d.createElement("style");
  st.textContent = "html.mldg body{visibility:hidden}html.mldg #mldr,html.mldg header{visibility:visible}#mldr{position:fixed;inset:0;z-index:4;display:grid;place-items:center;background:var(--bg,#faf6ee);transition:opacity .25s}"
    + "html:not(.mldg) #mldr{opacity:0;pointer-events:none}"
    + "#mldr i{width:104px;height:104px;border-radius:50%;border:3px solid #e2b84a;display:grid;place-items:center;animation:mldc 3.2s linear infinite,mldp 3.2s ease-in-out infinite}"
    + "#mldr img{width:84px;height:84px;border-radius:19px}"
    + "@keyframes mldc{0%,100%{border-color:#e2b84a}25%{border-color:#2e9e6b}50%{border-color:#2a8fb8}75%{border-color:#8a5cc8}}"
    + "@keyframes mldp{0%,100%{transform:scale(1)}50%{transform:scale(1.08)}}"
    + "@media(prefers-reduced-motion:reduce){#mldr i{animation:none}}";
  (d.head || h).appendChild(st);
  var src = (d.currentScript && d.currentScript.src || "").replace(/dua\/loader\.js.*$/, "icons/icon-192.png");
  function put() { var el = d.createElement("div"); el.id = "mldr"; el.setAttribute("role", "status"); el.setAttribute("aria-label", "Loading"); el.innerHTML = '<i><img alt="" src="' + src + '"></i>'; d.body.appendChild(el); }
  d.body ? put() : d.addEventListener("DOMContentLoaded", put);
  function hide() { if (off) return; off = true; h.classList.remove("mldg"); setTimeout(function () { var el = d.getElementById("mldr"); if (el) el.remove(); }, 300); }
  window.muminLoader = {
    hold: function () { held = true; },
    done: function () { (d.fonts && d.fonts.ready ? d.fonts.ready : Promise.resolve()).then(hide, hide); }
  };
  addEventListener("load", function () { if (!held) window.muminLoader.done(); });
  setTimeout(hide, 15000);   // never stay on the logo forever (slow network / font CDN)
})();
