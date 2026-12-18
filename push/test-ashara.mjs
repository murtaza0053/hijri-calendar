// Self-check: Ashara push at 08:00 local — 30, 7, 1 day(s) before 1 Muharram 1449 (= 5 Jun 2027), then days 1–10 (run: node test-ashara.mjs)
import assert from "node:assert";
import { dueEvents } from "./worker.js";
const s = { prefs: JSON.stringify({ sal: [], ashara: true, t: {} }), lat: 22.7196, lng: 75.8577, tz: "Asia/Kolkata", city: "Indore", lang: "en" };
const got = [];
for (let i = 0; i < 50; i++) { const g = new Date(Date.UTC(2027, 4, 1 + i)), ws = Date.UTC(g.getUTCFullYear(), g.getUTCMonth(), g.getUTCDate(), 8, 0) - 19800000;
  for (const e of dueEvents(s, ws)) got.push(`${g.toISOString().slice(0, 10)} ${e.body}`);
  assert.equal(dueEvents(s, ws + 60000).length, 0); }
assert.deepEqual(got, [
  "2027-05-06 Ashara Mubaraka 1449H starts in 30 days — after Maghrib on 4 Jun.",
  "2027-05-29 Ashara Mubaraka 1449H starts in 7 days — after Maghrib on 4 Jun.",
  "2027-06-04 Ashara Mubaraka begins tonight after Maghrib.",
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `2027-06-${String(4 + n).padStart(2, "0")} Day ${n} of 10`),
  "2027-06-14 Day 10 of 10 · Today is Yawme Ashura",
]);
assert.equal(dueEvents({ ...s, prefs: JSON.stringify({ sal: [], ashara: false }) }, Date.UTC(2027, 5, 6, 8, 0) - 19800000).length, 0);
console.log("ashara push ok");
