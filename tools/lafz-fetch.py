"""Download word-by-word data (Uthmani text, transliteration, English / Hindi / Urdu word meanings) for the surahs used in the app
from the Quran.com API into a cache folder; tools/lafz-make.py builds lafz.json from it.  Usage: python3 tools/lafz-fetch.py <cache-dir>"""
import json, os, sys, time, urllib.request
SURAHS = [1, 36, 48, 18, 55, 56, 59, 62, 67, 72, 97, 103, 108, 112, 113, 114]
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
def get(u):
    for i in range(4):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'hijri-calendar-pwa'}), timeout=30))
        except Exception as e: time.sleep(2 + i * 3); err = e
    raise err
for n in SURAHS:
    for lang in ['en', 'hi', 'ur']:
        f = f'{out}/{n}-{lang}.json'
        if os.path.exists(f): continue
        vs, page = [], 1
        while page:
            r = get(f'https://api.quran.com/api/v4/verses/by_chapter/{n}?words=true&language={lang}&word_fields=text_uthmani,text_indopak&per_page=50&page={page}')
            vs += r['verses']; page = r['pagination']['next_page']
        json.dump(vs, open(f, 'w'), ensure_ascii=False); print(n, lang, len(vs))
