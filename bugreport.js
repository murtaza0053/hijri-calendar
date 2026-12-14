/* Report a bug: catches uncaught errors (remembers the last one, shows a small "Report" bar once per visit) and opens a sheet to send a report by
   WhatsApp or email. Nothing is sent automatically: the user sees the text and taps Send in WhatsApp / their mail app.
   Add <script src="bugreport.js"></script> to a page; put <span id="bugSlot"></span> where the Settings button should be. */
(function () {
  const WA = "919301010052", MAIL = "murtazadhorajiwala@gmail.com";
  const S = {
    en: { btn: "Report a bug", h: "Report a problem", ph: "What went wrong? What were you doing?", wa: "Send on WhatsApp", ml: "Send by email", info: "Sent along: app version, phone/browser, current screen, last error", bar: "Something went wrong", rep: "Report", x: "Close", err: "Last error" },
    gu: { btn: "બગની જાણ કરો", h: "સમસ્યાની જાણ કરો", ph: "શું ખોટું થયું? તમે શું કરી રહ્યા હતા?", wa: "WhatsApp પર મોકલો", ml: "ઇમેઇલથી મોકલો", info: "સાથે જશે: એપ વર્ઝન, ફોન/બ્રાઉઝર, હાલની સ્ક્રીન, છેલ્લી ભૂલ", bar: "કંઈક ખોટું થયું", rep: "જાણ કરો", x: "બંધ", err: "છેલ્લી ભૂલ" },
    hi: { btn: "Bug report karo", h: "Problem batao", ph: "Kya galat hua? Aap kya kar rahe the?", wa: "WhatsApp par bhejo", ml: "Email se bhejo", info: "Saath jayega: app version, phone/browser, current screen, aakhri error", bar: "Kuch galat ho gaya", rep: "Report karo", x: "Band", err: "Aakhri error" },
    ld: { btn: "بگ ريپورٹ كرو", h: "مسئلو جݨاؤ", ph: "شو غلط تھيو؟ تمے شو كري رها تا؟", wa: "WhatsApp پر موكلو", ml: "ايميل تھي موكلو", info: "ساتھے جاشے: ايپ ورژن، فون/براؤزر، هالني اسكرين، چھيلي بھول", bar: "كنك غلط تھيو", rep: "ريپورٹ كرو", x: "بند", err: "چھيلي بھول" },
  };
  const get = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
  const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const T = () => S[get("lang", "en")] || S.en;
  const me = document.currentScript, ver = (typeof APP_V !== "undefined" ? APP_V : 0) || +((me && me.src.match(/[?&]v=(\d+)/) || [])[1]) || "?";
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // 1) remember uncaught errors
  const note = (m, src) => { const e = { m: String(m).slice(0, 300), s: String(src || "").replace(location.origin, "").slice(0, 120), t: Date.now(), p: location.pathname.split("/").pop() || "index.html" }; set("lastErr", e); if (!note.shown) { note.shown = 1; bar(); } };
  addEventListener("error", ev => { if (ev.message && !/ResizeObserver/.test(ev.message)) note(ev.message, ev.filename ? ev.filename + ":" + ev.lineno : ""); });
  addEventListener("unhandledrejection", ev => { const r = ev.reason; note("Promise: " + (r && r.message || r), ""); });

  // 2) report text
  function details() {
    const e = get("lastErr", null), pg = location.pathname.split("/").pop() || "index.html", v = (typeof curView !== "undefined" && curView) ? " (" + curView + ")" : "";
    const rn = /; wv\)|Mumin/i.test(navigator.userAgent) ? " (in the Android app)" : "";
    return `App: website v${ver}${rn}\nScreen: ${pg}${v}${location.hash ? " " + location.hash : ""}\nLanguage: ${get("lang", "en")}\nDevice: ${navigator.userAgent}\nScreen size: ${innerWidth}x${innerHeight}\nTime: ${new Date().toString()}` +
      (e ? `\nLast error: ${e.m} [${e.p}${e.s ? " " + e.s : ""}] ${new Date(e.t).toISOString()}` : "");
  }
  const body = txt => `Bug report — The Mumin\n\n${txt.trim() || "(no description)"}\n\n— Details —\n${details()}`;

  // 3) UI
  const css = document.createElement("style");
  css.textContent = `#bgBg{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9998;display:flex;align-items:flex-end;justify-content:center}
#bgBg[hidden]{display:none}
#bgBox{width:100%;max-width:560px;background:var(--card,#fff);color:var(--ink,#222);border-radius:18px 18px 0 0;padding:16px 16px calc(18px + env(safe-area-inset-bottom));box-shadow:0 -8px 30px rgba(0,0,0,.25);max-height:90vh;overflow:auto}
#bgBox h3{margin:0 0 10px;font-size:18px}
#bgBox textarea{width:100%;min-height:110px;box-sizing:border-box;border:1px solid var(--line,#ccc);border-radius:12px;padding:10px;font:inherit;font-size:16px;background:var(--bg,#fff);color:inherit;resize:vertical}
#bgBox small{display:block;margin:8px 0 12px;color:var(--muted,#777);line-height:1.4}
#bgBox .r{display:flex;gap:8px;flex-wrap:wrap}
#bgBox button{flex:1;min-width:130px;padding:12px;border-radius:12px;border:1px solid var(--brand,#8a6d1c);background:var(--brand,#8a6d1c);color:#fff;font:inherit;font-weight:700;cursor:pointer}
#bgBox button.g{background:transparent;color:var(--brand,#8a6d1c)}
#bgBar{position:fixed;left:12px;right:12px;bottom:calc(76px + env(safe-area-inset-bottom));z-index:9997;max-width:520px;margin:0 auto;background:#2b2108;color:#fff;border-radius:14px;padding:10px 12px;display:flex;align-items:center;gap:10px;font-size:14px;box-shadow:0 6px 20px rgba(0,0,0,.3)}
#bgBar[hidden]{display:none}
#bgBar span{flex:1}#bgBar button{border:0;border-radius:10px;padding:8px 12px;font:inherit;font-weight:700;background:#e2b84a;color:#2b2108}#bgBar button.x{background:transparent;color:#fff;padding:8px}`;
  document.head.appendChild(css);
  let bg, barEl;
  function open() {
    const t = T();
    if (!bg) { bg = document.createElement("div"); bg.id = "bgBg"; bg.hidden = true; document.body.appendChild(bg); bg.addEventListener("click", e => { if (e.target === bg) bg.hidden = true; }); }
    bg.innerHTML = `<div id="bgBox" role="dialog" aria-modal="true" aria-label="${esc(t.h)}"><h3>${esc(t.h)}</h3><textarea id="bgTx" placeholder="${esc(t.ph)}"></textarea><small>${esc(t.info)}</small>
      <div class="r"><button id="bgWa">${esc(t.wa)}</button><button id="bgMl">${esc(t.ml)}</button><button class="g" id="bgX">${esc(t.x)}</button></div></div>`;
    bg.hidden = false; const tx = bg.querySelector("#bgTx");
    bg.querySelector("#bgWa").onclick = () => window.open(`https://wa.me/${WA}?text=${encodeURIComponent(body(tx.value))}`, "_blank", "noopener");
    bg.querySelector("#bgMl").onclick = () => { location.href = `mailto:${MAIL}?subject=${encodeURIComponent("Bug report — The Mumin")}&body=${encodeURIComponent(body(tx.value))}`; };
    bg.querySelector("#bgX").onclick = () => { bg.hidden = true; };
    setTimeout(() => tx.focus(), 50);
  }
  function bar() {
    if (!document.body) return addEventListener("DOMContentLoaded", bar);
    const t = T(); if (!barEl) { barEl = document.createElement("div"); barEl.id = "bgBar"; document.body.appendChild(barEl); }
    barEl.innerHTML = `<span>⚠️ ${esc(t.bar)}</span><button id="bgRep">${esc(t.rep)}</button><button class="x" aria-label="${esc(t.x)}">✕</button>`;
    barEl.hidden = false; barEl.querySelector("#bgRep").onclick = () => { barEl.hidden = true; open(); }; barEl.querySelector(".x").onclick = () => { barEl.hidden = true; };
    setTimeout(() => { if (barEl) barEl.hidden = true; }, 15000);
  }
  function slot() {   // Settings button (any element with id bugSlot)
    const s = document.getElementById("bugSlot"); if (!s) return;
    if (!s.firstChild) { const b = document.createElement("button"); b.className = "btn ghost"; b.onclick = open; s.appendChild(b); }
    s.firstChild.textContent = "🐞 " + T().btn;
  }
  addEventListener("DOMContentLoaded", slot);
  document.addEventListener("click", () => setTimeout(slot, 0));   // language change re-labels the button
  window.bugReport = { open, slot };
})();
