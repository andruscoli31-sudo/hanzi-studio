"""Genera hsk30.js: lista HSK 3.0 di complete-hsk-vocabulary (MIT), con le letture ufficiali di ivankra/hsk30 (MIT).
Uso, da questa cartella: python3 -I hsk30-build.py <complete.min.json> <hsk30-expanded.csv> > hsk30.js
Per ogni parola dei livelli nuovi (n1..n6, n7 = livelli 7-9): livello più basso, caratteri semplificati, pinyin e un
significato inglese (CC-CEDICT, come nella fonte), accorciato a 70 caratteri.
La fonte elenca più letture per parola e spesso mette per prima un cognome o una variante rara: si sceglie quella della
lista ufficiale HSK 3.0 e, dentro la lettura, il primo significato normale. Le eccezioni sono in LETTURE e SIGNIFICATI."""
import csv, json, re, sys, unicodedata

# Lettura decisa a mano: la lista ufficiale ne ammette due (还), oppure la fonte non ha quella giusta o la scrive male.
LETTURE = {
    "还": "hái",
    "奥运会": "Ào yùn huì",
    "闺女": "guī nü",
    "定为": "dìng wéi",
    "好处": "hǎo chù",
    "下载": "xià zài",
    "壳": "ké",
    "分量": "fèn liàng",
}
# Significato scritto a mano (non da CC-CEDICT), dove il primo della fonte non è quello della parola HSK.
SIGNIFICATI = {
    "个": "general classifier",
    "上": "on; above; to go up",
    "后": "after; behind",
    "过": "to pass; to celebrate",
    "里": "inside",
    "别": "don't; other",
    "钱": "money",
    "行": "OK; to go",
    "号": "number; day of the month",
    "正": "just (doing something); straight",
    "常": "often",
    "关": "to close; to turn off",
    "差": "poor; short of",
    "包": "bag; to wrap",
    "班": "class; shift",
    "比": "than; to compare",
    "好玩儿": "fun",
    "周": "week",
    "米": "metre; rice",
    "克": "gram",
    "节": "classifier for lessons; festival",
    "封": "classifier for letters",
    "好处": "benefit; advantage",
    "成": "to become; to succeed",
    "题": "question; topic",
    "遍": "time (classifier for repeated actions)",
    "闻": "to smell",
    "角": "corner; jiao (0.1 yuan)",
    "称": "to call; to weigh",
    "咱": "we (including you)",
    "场": "field; classifier for events",
    "张": "classifier for flat things; to open",
    "台": "classifier for machines; platform",
    "钟": "clock; o'clock; bell",
    "支": "classifier for pens and long thin things",
    "布": "cloth",
    "时": "time; hour; when",
    "祝": "to wish",
    "照": "to take (a photo); to shine",
    "合": "to close; to fit",
    "连": "even; to link",
    "纪录": "record (best result)",
    "项": "item; classifier for tasks",
    "应": "should; ought to",
    "底": "bottom; end",
    "咸": "salty",
    "帅": "handsome",
    "方": "square; side; direction",
    "归": "to return; to belong to",
    "宝": "treasure",
    "丑": "ugly",
    "戏": "play; drama",
    "挣": "to earn (money)",
    "凭": "relying on; on the basis of",
    "礼": "gift; courtesy",
    "神": "god; spirit; magical",
    "于": "in; at; to",
    "因": "because of; cause",
    "原": "original; former",
    "净": "clean; net",
    "阔": "wide; wealthy",
    "番": "classifier for times or rounds",
    "通道": "passage; channel",
    "野": "wild",
    "顾": "to look after; to consider",
    "档": "file; grade",
    "得意扬扬": "smug; triumphant",
    "体检": "physical examination",
    "纯朴": "simple and honest",
    "火暴": "fiery; hot-tempered",
    "做证": "to testify",
    "余": "surplus; remaining",
    "筑": "to build",
    "经": "via; to pass through",
    "分量": "weight",
    "家伙": "guy; fellow; tool",
    "俊": "handsome",
    "席": "seat; banquet",
    "秤": "scales",
    "墨": "ink",
    "罗": "to collect; net",
    "计": "to count; plan",
    "以": "with; by means of",
    "冷战": "cold war",
    "说道": "to discuss; to talk over",
}

RARO = re.compile(r"surname |variant of|^abbr\.|^\(archaic\)|^\(old\)", re.I)


def chiave(py):
    """Pinyin senza spazi, apostrofi e maiuscole, per confrontare le due fonti."""
    py = unicodedata.normalize("NFC", py).lower().replace("r5", "r")
    return re.sub(r"[\s'’∥·-]", "", py)


def scegli(e, ufficiali):
    """Lettura e significato di una parola."""
    s, forme = e["s"], e["f"]
    if s in LETTURE:
        volute = {chiave(LETTURE[s])}
    else:
        # Se la prima lettura è già ammessa resta; se nessuna coincide (di solito solo un tono neutro) resta la prima.
        prima = chiave(forme[0]["i"]["y"])
        volute = {prima} if prima in ufficiali.get(s, ()) else ufficiali.get(s, set())
    buone = [f for f in forme if chiave(f["i"]["y"]) in volute] or [
        f for f in forme if chiave(f["i"]["y"]) == chiave(forme[0]["i"]["y"])
    ]
    # Prima i nomi comuni: una maiuscola segna un nome proprio (Huā, cognome; huā, fiore).
    buone.sort(key=lambda f: f["i"]["y"][:1].isupper())
    for f in buone:
        for m in f.get("m") or []:
            if not RARO.search(m):
                return LETTURE.get(s, f["i"]["y"]), SIGNIFICATI.get(s, m)
    f = buone[0]
    return LETTURE.get(s, f["i"]["y"]), SIGNIFICATI.get(s, (f.get("m") or [""])[0])


parole = json.load(open(sys.argv[1], encoding="utf-8"))
livello_min, ufficiali = {}, {}
righe = list(csv.DictReader(open(sys.argv[2], encoding="utf-8-sig")))
for r in righe:
    lv = int(r["Level"][0])
    livello_min[r["Simplified"]] = min(lv, livello_min.get(r["Simplified"], lv))
for r in righe:
    if int(r["Level"][0]) == livello_min[r["Simplified"]]:
        ufficiali.setdefault(r["Simplified"], set()).add(chiave(r["Pinyin"]))

rows, seen = [], set()
for e in parole:
    lv = sorted(int(l[1:]) for l in e["l"] if l.startswith("n"))
    if not lv or e["s"] in seen:
        continue
    seen.add(e["s"])
    py, en = scegli(e, ufficiali)
    en = en.replace("\t", " ").replace("\n", " ")
    if len(en) > 70:
        en = en[:69].rstrip() + "…"
    rows.append((lv[0], e.get("q") or 10**6, e["s"], py.replace("\t", " "), en))
rows.sort(key=lambda r: (r[0], r[1], r[2]))
data = "\n".join("\t".join([str(r[0]), r[2], r[3], r[4]]) for r in rows)
print("/* Parole HSK 3.0 (livelli 1-6 e 7-9) per la griglia HSK e l'aggiunta automatica.")
print("   Fonte: complete-hsk-vocabulary di Yanis Zafirópulos (https://github.com/drkameleon/complete-hsk-vocabulary), licenza MIT")
print("   (LICENSE-hsk-vocabulary.txt). Letture scelte con hsk30 di Ivan Krasilnikov (https://github.com/ivankra/hsk30), licenza MIT")
print("   (LICENSE-hsk30.txt). Significati inglesi da CC-CEDICT (CC BY-SA 4.0, LICENSE-CEDICT.txt), tranne quelli scritti a mano nello script.")
print("   Generato con hsk30-build.py: una riga per parola, livello<TAB>caratteri<TAB>pinyin<TAB>significato, in ordine di livello e frequenza. */")
print("window.HSK30=" + json.dumps(data, ensure_ascii=False) + ";")
