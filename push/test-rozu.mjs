// The "tomorrow" miqaat push names the kind of fast: "Rozu · Ayyam ul Biz & Salaat uz-Zawal"
import assert from "node:assert";
import { dueEvents } from "./worker.js";
import "../hijri.js";   // sets globalThis.H
const H = globalThis.H, h = H.fromAJD(H.gToAJD(2026, 11, 23));   // 23 Dec 2026 = 15 Rajab 1448
const miq = { [h.y + "-" + h.m]: [{ d: h.d, n: "Rozu", t: "Ayyam ul Biz & Salaat uz-Zawal" }, { d: h.d - 14, n: "Fasting", t: "Rozu" }] };
const s = { prefs: JSON.stringify({ miq: 1, t: { miq: "20:00" } }), lat: 22.7, lng: 75.8, tz: "Asia/Kolkata", lang: "en" };
const ws = Date.UTC(2026, 11, 22, 20) - 19800000;   // 22 Dec 20:00 IST
const e = dueEvents(s, ws, undefined, miq).find(x => x.tag === "miq-day");
assert.ok(e, "tomorrow push"); assert.ok(e.body.includes("Rozu · Ayyam ul Biz & Salaat uz-Zawal"), e.body);
console.log("rozu push ok:", e.body);
