"""Build lafz.json (one Quran word a day: word, reading, meanings, a few words of its ayah) from the cache of tools/lafz-fetch.py.
Usage: python3 tools/lafz-make.py <cache-dir>"""
import json, re, random, sys, collections
from importlib import util
spec = util.spec_from_file_location('f', __file__.replace('lafz-make', 'lafz-fetch'))
SURAHS = [1, 36, 48, 18, 55, 56, 59, 62, 67, 72, 97, 103, 108, 112, 113, 114]
d = sys.argv[1]
HAR = re.compile('[ؐ-ًؚ-ٰٟۖ-ۭـ]')
def key(w):
    s = HAR.sub('', w).replace('ٱ', 'ا').replace('أ', 'ا').replace('إ', 'ا').replace('آ', 'ا').replace('ى', 'ي').replace('ة', 'ه')
    if len(s) > 4 and s[0] in 'وف': s = s[1:]
    if len(s) > 4 and s.startswith('ال'): s = s[2:]
    return s
STOP = set('we i you he she it they them him her us me our your his their its my indeed and so then not no nor or but that this those these who whom which what when where while if is are was were be been will shall do does did has have had to of in on at by for from with upon over about into than as all every one none there here verily surely certainly then thus also only even except like nay o oh say said lo'.split())
def clean(t): return re.sub(r'\s+', ' ', re.sub(r'\[[^\]]*\]|\([^)]*\)', '', t)).strip(' ,.;')
def lead(t): return bool(re.match(r'(and|so|then|indeed|but|or|nor)\b', t.strip(), re.I))
occ, cnt = collections.defaultdict(list), collections.Counter()
for n in SURAHS:
    L = {l: json.load(open(f'{d}/{n}-{l}.json')) for l in ['en', 'hi', 'ur']}
    for vi, v in enumerate(L['en']):
        ws = [w for w in v['words'] if w['char_type_name'] == 'word']
        hs = [w for w in L['hi'][vi]['words'] if w['char_type_name'] == 'word']
        us = [w for w in L['ur'][vi]['words'] if w['char_type_name'] == 'word']
        for i, w in enumerate(ws):
            k = key(w['text_uthmani']); en = clean(w['translation']['text'] or '')
            if len(k) < 3 or not en or all(x in STOP for x in re.findall(r"[a-z']+", en.lower())): continue
            cnt[k] += 1
            occ[k].append({'ar': w['text_uthmani'], 'tr': w['transliteration']['text'], 'en': en, 'hi': clean(hs[i]['translation']['text'] or ''),
                           'ur': clean(us[i]['translation']['text'] or ''), 'at': f'{n}:{v["verse_number"]}', 'ctx': [re.sub('[\u06d6-\u06ed]', '', x['text_uthmani']).strip() for x in ws[max(0, i - 3):i + 4]], 'ci': min(i, 3), 'lead': lead(en)})
PRON = re.compile(r"\b(you|they|we|he|she|i|it|be|been|being|have|has|had|will|shall|would|was|were|is|are|did|do|does|let|not)\b", re.I)
def noun(en): return not PRON.search(en) and not re.search(r"(ed|ing)$", en.split()[-1])
rows = []
for k, os_ in occ.items():
    good = [x for x in os_ if noun(x['en'])]
    if not good: continue
    o = next((x for x in good if not x['lead']), good[0])
    rows.append((cnt[k], [re.sub('[\u06d6-\u06ed]', '', o['ar']).strip(), o['tr'], o['en'], o['hi'], o['ur'], o['at'], o['ctx'], o['ci']]))
rows.sort(key=lambda r: -r[0])
pick = [r[1] for r in rows[:366]]
random.Random(52).shuffle(pick)
json.dump({'start': '2026-12-16', 'source': 'Word meanings and readings: Quran.com API (word-by-word)', 'f': ['ar', 'tr', 'en', 'hi', 'ur', 'ayah', 'ctx', 'ci'], 'w': pick},
          open('lafz.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(rows), 'distinct ->', len(pick))
