// Self-check: Daily Para push at 06:00 local, Hijri day → Juz, 29-day month → Juz 29 + 30, YouTube link (run: node test-para.mjs)
import assert from "node:assert";
import { dueEvents } from "./worker.js";
const s = (para, lang = "hi") => ({ prefs: JSON.stringify({ sal: [], para, t: {} }), lat: 22.7196, lng: 75.8577, tz: "Asia/Kolkata", city: "Indore", lang });
const ist = (y, m, d, hh, mm) => Date.UTC(y, m, d, hh, mm) - 19800000;
let e = dueEvents(s(true), ist(2026, 11, 17, 6, 0));   // 17 Dec 2026 = 9 Rajab 1448
assert.equal(e.length, 1); assert.equal(e[0].url, "https://www.youtube.com/watch?v=oBkBzmaoaZk"); assert.match(e[0].body, /^Juz 9 · 9 /);
assert.equal(dueEvents(s(true), ist(2026, 11, 17, 6, 1)).length, 0);
assert.equal(dueEvents(s(false), ist(2026, 11, 17, 6, 0)).length, 0);
// find a Gregorian day that is the 29th of a 29-day Hijri month, and one that is the 24th
let both = 0, j24 = 0;
for (let i = 0; i < 400 && (!both || !j24); i++) { const g = new Date(Date.UTC(2026, 11, 17 + i)), h = H.fromAJD(H.gToAJD(g.getUTCFullYear(), g.getUTCMonth(), g.getUTCDate()));
  const ev = () => dueEvents(s(true, "en"), ist(g.getUTCFullYear(), g.getUTCMonth(), g.getUTCDate(), 6, 0))[0];
  if (!both && h.d === 29 && H.daysInMonth(h.y, h.m) === 29) { const x = ev(); assert.match(x.body, /^Juz 29 \+ 30/); assert.ok(x.url.endsWith("hey-Y7CkkDs")); both = 1; }
  if (!j24 && h.d === 24) { assert.ok(ev().url.endsWith("cqVKCGhGfUE")); j24 = 1; } }
assert.ok(both && j24);
console.log("para push ok", e[0].title, "|", e[0].body);
