// Self-check: Iftar push exactly at Maghrib on fasting days — 13 Rajab 1448 (= 21 Dec 2026, "Rozu" miqaat) and Ramazan; none on 16 Rajab (run: node test-iftar.mjs)
import assert from "node:assert";
import { dueEvents } from "./worker.js";
const s = { prefs: JSON.stringify({ sal: [], iftar: true, t: {} }), lat: 22.7196, lng: 75.8577, tz: "Asia/Kolkata", city: "Indore", lang: "en" };
const miq = { "1448-6": [{ d: 13, n: "Rozu", t: "Ayyam ul Biz" }] };
const day = (y, m, d) => { const out = []; const s0 = Date.UTC(y, m, d, 12, 0) - 19800000; for (let w = s0; w < s0 + 8 * 3600e3; w += 60000) for (const e of dueEvents(s, w, {}, miq)) if (e.tag === "iftar") out.push(new Date(w + 19800000).toISOString().slice(11, 16)); return out; };
const r = day(2026, 11, 21); assert.equal(r.length, 1, "one Iftar alert on 13 Rajab"); assert.match(r[0], /^1[78]:\d\d$/, "at Maghrib: " + r[0]);
assert.equal(day(2026, 11, 24).length, 0, "16 Rajab: no fast");
assert.equal(day(2027, 1, 20).length, 1, "a Ramazan day (20 Feb 2027)");
assert.equal(dueEvents({ ...s, prefs: JSON.stringify({ sal: [], iftar: false }) }, Date.UTC(2026, 11, 21, 12, 18) , {}, miq).filter(e => e.tag === "iftar").length, 0);
console.log("iftar push ok", r[0]);
