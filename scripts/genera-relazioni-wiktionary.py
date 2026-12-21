# Genera src/data/relazioni-wiktionary-zh.json dall'estrazione cinese di Wiktionary (kaikki.org): relazioni tra parole del vocabolario HSK 3.0, con pinyin e significato delle parole collegate.
# Uso: python3 scripts/genera-relazioni-wiktionary.py <zh-extract.jsonl.gz> <hsk30.js>
import gzip, json, re, sys, collections

KINDS = {
    'synonyms': 'synonym',
    'antonyms': 'antonym',
    'related': 'related',
    'hypernyms': 'hypernym',
    'hyponyms': 'hyponym',
    'coordinate_terms': 'coordinate',
    'derived': 'derived',
}
GLOSS_MAX = 60


def hsk_words(path):
    src = open(path, encoding='utf8').read()
    body = src[src.index('window.HSK30="') + len('window.HSK30="'):src.rindex('";')]
    words = set()
    for line in body.split('\\n'):
        parts = line.split('\\t')
        if len(parts) >= 2:
            words.add(parts[1])
    return words


def pinyin_of(entry):
    for s in entry.get('sounds') or []:
        tags = s.get('tags') or []
        if 'Pinyin' in tags and s.get('zh_pron'):
            # «dà (da⁴)» → «dà»: la forma con i toni è la prima parte.
            return re.split(r'\s*\(', s['zh_pron'])[0].strip()
    return None


def gloss_of(entry):
    for sense in entry.get('senses') or []:
        for g in sense.get('glosses') or []:
            text = re.sub(r'\s+', ' ', g).strip()
            if text:
                return text[:GLOSS_MAX]
    return None


def main(gz_path, hsk_path):
    hsk = hsk_words(hsk_path)
    pairs = set()
    info = {}
    with gzip.open(gz_path, 'rt', encoding='utf-8') as f:
        for line in f:
            try:
                d = json.loads(line)
            except Exception:
                continue
            if d.get('lang_code') != 'zh':
                continue
            w = d.get('word')
            if not w or w.startswith('__'):
                continue
            if w not in info:
                info[w] = (pinyin_of(d), gloss_of(d))
            if w not in hsk:
                continue
            for key, kind in KINDS.items():
                for x in d.get(key) or []:
                    t = x.get('word')
                    if t and t != w and re.search(r'[\u4e00-\u9fff]', t):
                        pairs.add((w, t, kind))
    words = {}
    out_pairs = []
    for a, b, kind in sorted(pairs):
        out_pairs.append([a, b, kind])
        for x in (a, b):
            if x not in words:
                pin, gl = info.get(x, (None, None))
                words[x] = [pin or '', gl or '']
    doc = {
        '_commento': 'Relazioni tra parole cinesi tratte dall\'edizione cinese di Wiktionary (raccolta kaikki.org, estrazione zh-extract). Generato da scripts/genera-relazioni-wiktionary.py. Parole sorgente: vocabolario HSK 3.0. Approssimate: i collegamenti non distinguono sempre il significato.',
        'fonte': 'Wiktionary (edizione cinese) via kaikki.org, estrazione del 2026-10-01',
        'licenza': 'CC BY-SA 4.0',
        'kinds': sorted(set(KINDS.values())),
        'words': words,
        'pairs': out_pairs,
    }
    json.dump(doc, sys.stdout, ensure_ascii=False, separators=(',', ':'))


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
