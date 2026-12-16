"""Add the city's coordinates ("ll": [lat, lng]) to every mazaar in ziyarat.json (OpenStreetMap Nominatim, 1 request/s),
so ziyarat.html can put the mazaraat nearest to the reader on top.  Usage: python3 tools/ziyarat-geo.py"""
import json, time, urllib.parse, urllib.request
Q = {"Chechat": "Chechat, Kota, Rajasthan", "Dongaon": "Dongaon, Ambad, Jalna, Maharashtra", "Kamlapur": "Kamlapur, Dewas, Madhya Pradesh",
     "Rampura": "Rampura, Neemuch, Madhya Pradesh", "Ranpur": "Ranpur, Botad, Gujarat", "Mandvi": "Mandvi, Kutch, Gujarat", "Pratapgarh": "Pratapgarh, Rajasthan",
     "Delmal": "Chanasma, Patan, Gujarat", "Selavi": "Selavi, Patan, Gujarat", "Pisawada": "Dholka, Gujarat",   # Delmal / Pisawada are not on OSM: nearest taluka town "Kalavad": "Kalavad, Jamnagar, Gujarat",
     "Halvad": "Halvad, Morbi, Gujarat", "Dandi": "Dandi, Navsari, Gujarat", "Galiakot": "Galiakot, Dungarpur, Rajasthan", "Aurangabad": "Chhatrapati Sambhajinagar, Maharashtra",
     "Ahmednagar": "Ahilyanagar, Maharashtra", "Cairo": "Cairo, Egypt", "Karbala": "Karbala, Iraq", "Najaf": "Najaf, Iraq"}
d = json.load(open("ziyarat.json")); cache = {}
for m in d["mazaraat"]:
    c = m["city"]
    if c not in cache:
        q = Q.get(c, f"{c}, {m['country']}")
        u = "https://nominatim.openstreetmap.org/search?format=json&limit=1&q=" + urllib.parse.quote(q)
        r = json.load(urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "mumin-ziyarat-build/1.0"}), timeout=30))
        cache[c] = [round(float(r[0]["lat"]), 4), round(float(r[0]["lon"]), 4)] if r else None
        print(c, "|", q, "→", cache[c], "|", r[0]["display_name"][:80] if r else "NOT FOUND"); time.sleep(1.1)
    if cache[c]: m["ll"] = cache[c]
json.dump(d, open("ziyarat.json", "w"), ensure_ascii=False, indent=1)
