// Funzioni pure sul pinyin: analisi in sillabe, forma con diacritici, forma numerica, forma senza toni.

/*
 * Convenzioni interne:
 * - la ü è rappresentata con "v" (in input si accettano ü, v e u:);
 * - tono 1-4 = toni pieni, 5 = neutro; null = nessun tono indicato (trattato come neutro);
 * - "r" finale (erhua, per esempio diǎnr) è una sillaba speciale senza tono.
 */

const SYLLABLE_LIST = `a ai an ang ao
ba bai ban bang bao bei ben beng bi bian biao bie bin bing bo bu
ca cai can cang cao ce cen ceng cha chai chan chang chao che chen cheng chi chong chou chu chua chuai chuan chuang chui chun chuo ci cong cou cu cuan cui cun cuo
da dai dan dang dao de dei den deng di dia dian diao die ding diu dong dou du duan dui dun duo
e ei en eng er
fa fan fang fei fen feng fo fou fu
ga gai gan gang gao ge gei gen geng gong gou gu gua guai guan guang gui gun guo
ha hai han hang hao he hei hen heng hong hou hu hua huai huan huang hui hun huo
ji jia jian jiang jiao jie jin jing jiong jiu ju juan jue jun
ka kai kan kang kao ke kei ken keng kong kou ku kua kuai kuan kuang kui kun kuo
la lai lan lang lao le lei leng li lia lian liang liao lie lin ling liu lo long lou lu luan lun luo lv lve
ma mai man mang mao me mei men meng mi mian miao mie min ming miu mo mou mu
na nai nan nang nao ne nei nen neng ni nian niang niao nie nin ning niu nong nou nu nuan nun nuo nv nve
o ou
pa pai pan pang pao pei pen peng pi pian piao pie pin ping po pou pu
qi qia qian qiang qiao qie qin qing qiong qiu qu quan que qun
ran rang rao re ren reng ri rong rou ru rua ruan rui run ruo
sa sai san sang sao se sen seng sha shai shan shang shao she shei shen sheng shi shou shu shua shuai shuan shuang shui shun shuo si song sou su suan sui sun suo
ta tai tan tang tao te teng ti tian tiao tie ting tong tou tu tuan tui tun tuo
wa wai wan wang wei wen weng wo wu
xi xia xian xiang xiao xie xin xing xiong xiu xu xuan xue xun
ya yan yang yao ye yi yin ying yo yong you yu yuan yue yun
za zai zan zang zao ze zei zen zeng zha zhai zhan zhang zhao zhe zhei zhen zheng zhi zhong zhou zhu zhua zhuai zhuan zhuang zhui zhun zhuo zi zong zou zu zuan zui zun zuo
m n ng hm hng r`;

const SYLLABLES = new Set(SYLLABLE_LIST.split(/\s+/));
const MAX_SYLLABLE_LENGTH = 6;

const TONE_MARKS: Record<string, 1 | 2 | 3 | 4> = {
  '\u0304': 1,
  '\u0301': 2,
  '\u030C': 3,
  '\u0300': 4,
};
const MARK_FOR_TONE = ['', '\u0304', '\u0301', '\u030C', '\u0300'];

export type Tone = 1 | 2 | 3 | 4 | 5;

export interface Syllable {
  kind: 'syllable';
  /** Lettere minuscole senza tono, con "v" per ü (es. "lv", "xiang"). */
  base: string;
  /** Tono indicato (1-5) oppure null se non indicato. */
  tone: Tone | null;
  /** Prima lettera maiuscola nell'input (nomi propri). */
  upper: boolean;
}

export interface Separator {
  kind: 'separator';
  text: string;
}

export type PinyinToken = Syllable | Separator;

export interface ParsedPinyin {
  tokens: PinyinToken[];
  /** true se ogni parola è stata divisa in sillabe valide. */
  valid: boolean;
  /** true se almeno una sillaba ha un tono indicato (segno o numero). */
  hasTone: boolean;
}

interface Unit {
  ch: string; // lettera minuscola (v = ü) oppure cifra
  digit: boolean;
  tone: 1 | 2 | 3 | 4 | null; // segno diacritico sulla lettera
  upper: boolean;
}

/** Prepara il testo: unifica le forme di ü e scompone i diacritici (NFD). */
function prepare(input: string): string {
  return input
    .normalize('NFC')
    .replace(/u:/g, 'ü')
    .replace(/U:/g, 'Ü')
    .replace(/v/g, 'ü')
    .replace(/V/g, 'Ü')
    .normalize('NFD');
}

/** Converte una parola (senza separatori) in unità: lettera + eventuale segno di tono. */
function toUnits(word: string): Unit[] | null {
  const units: Unit[] = [];
  for (const c of word) {
    if (c in TONE_MARKS) {
      const last = units[units.length - 1];
      if (!last || last.digit || last.tone) return null;
      last.tone = TONE_MARKS[c];
    } else if (c === '\u0308') {
      const last = units[units.length - 1];
      if (!last || last.ch !== 'u') return null;
      last.ch = 'v';
    } else if (/[0-5]/.test(c)) {
      units.push({ ch: c, digit: true, tone: null, upper: false });
    } else if (/[a-zA-Z]/.test(c)) {
      units.push({
        ch: c.toLowerCase(),
        digit: false,
        tone: null,
        upper: c !== c.toLowerCase(),
      });
    } else {
      return null;
    }
  }
  return units;
}

/**
 * Divide una parola in sillabe, preferendo le più lunghe e tornando indietro se serve. Con `strict` una sillaba
 * interna non può iniziare per vocale né essere una nasale sola: l'ortografia vuole l'apostrofo (nǚ'ér), quindi
 * kěnéng è kě + néng e non kěn + éng. Dopo un tono scritto in cifre il confine è già chiaro.
 */
function segment(units: Unit[], start: number, strict: boolean): Syllable[] | null {
  if (start === units.length) return [];
  if (units[start].digit) return null;
  const maxLen = Math.min(MAX_SYLLABLE_LENGTH, units.length - start);
  for (let len = maxLen; len >= 1; len--) {
    const slice = units.slice(start, start + len);
    if (slice.some((u) => u.digit)) continue;
    const base = slice.map((u) => u.ch).join('');
    if (!SYLLABLES.has(base)) continue;
    if (
      strict &&
      start > 0 &&
      !units[start - 1].digit &&
      /^([aeo]|h?ng?$|h?m$)/.test(base)
    )
      continue;
    const marks = slice.filter((u) => u.tone !== null);
    if (marks.length > 1) continue;
    let tone: Tone | null = marks.length ? marks[0].tone : null;
    let next = start + len;
    const after = units[next];
    if (after?.digit) {
      const d = Number(after.ch);
      tone = d === 0 || d === 5 ? 5 : (d as Tone);
      next += 1;
    }
    if (base === 'r' && tone !== null) continue; // l'erhua non ha tono
    const rest = segment(units, next, strict);
    if (rest) return [{ kind: 'syllable', base, tone, upper: slice[0].upper }, ...rest];
  }
  return null;
}

/** Divide il testo in parole (lettere, cifre, segni combinanti) e separatori, come [parola, separatore]. */
function splitWords(text: string): [string | undefined, string | undefined][] {
  const isWordChar = (c: string) => {
    const code = c.charCodeAt(0);
    return /[a-zA-Z0-9]/.test(c) || (code >= 0x300 && code <= 0x36f);
  };
  const parts: [string | undefined, string | undefined][] = [];
  let current = '';
  let currentIsWord: boolean | null = null;
  for (const c of text) {
    const w = isWordChar(c);
    if (currentIsWord !== null && w !== currentIsWord) {
      parts.push(currentIsWord ? [current, undefined] : [undefined, current]);
      current = '';
    }
    current += c;
    currentIsWord = w;
  }
  if (current) parts.push(currentIsWord ? [current, undefined] : [undefined, current]);
  return parts;
}

/** Analizza una stringa di pinyin (con diacritici, numeri o senza toni). */
export function parsePinyin(input: string): ParsedPinyin {
  const text = prepare(input.trim());
  const tokens: PinyinToken[] = [];
  let valid = text.length > 0;
  // Le parole sono sequenze di lettere, cifre e segni combinanti; il resto è separatore.
  for (const m of splitWords(text)) {
    if (m[1] !== undefined) {
      const sep = m[1].replace(/\s+/g, ' ');
      tokens.push({ kind: 'separator', text: sep });
      continue;
    }
    const units = toUnits(m[0]!);
    // Senza apostrofo (nǚér) la divisione stretta può non esistere: allora vale quella libera.
    const syllables = units
      ? (segment(units, 0, true) ?? segment(units, 0, false))
      : null;
    if (!syllables) {
      valid = false;
      tokens.push({ kind: 'separator', text: m[0]!.normalize('NFC') });
      continue;
    }
    tokens.push(...syllables);
  }
  const hasTone = tokens.some((t) => t.kind === 'syllable' && t.tone !== null);
  return { tokens, valid, hasTone };
}

function placeMark(base: string, tone: Tone | null): string {
  const letters = base.replace(/v/g, 'ü');
  if (tone === null || tone === 5 || base === 'r') return letters;
  let idx: number;
  if (letters.includes('a')) idx = letters.indexOf('a');
  else if (letters.includes('e')) idx = letters.indexOf('e');
  else if (letters.includes('ou')) idx = letters.indexOf('o');
  else {
    idx = -1;
    for (let i = letters.length - 1; i >= 0; i--) {
      if ('iouü'.includes(letters[i])) {
        idx = i;
        break;
      }
    }
    if (idx === -1) idx = letters.search(/[mn]/); // sillabe nasali: m, n, ng, hm, hng
  }
  const marked = letters.slice(0, idx + 1) + MARK_FOR_TONE[tone] + letters.slice(idx + 1);
  return marked.normalize('NFC');
}

function capitalize(s: string, upper: boolean): string {
  return upper ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

/** Ricompone i token in testo: le sillabe di una parola sono attaccate, i separatori normalizzati. */
function render(
  tokens: PinyinToken[],
  syllable: (s: Syllable, prev: PinyinToken | undefined) => string,
  keepApostrophe: boolean,
): string {
  let out = '';
  let prev: PinyinToken | undefined;
  for (const t of tokens) {
    if (t.kind === 'separator') {
      const text = keepApostrophe ? t.text : t.text.replace(/['’]/g, '');
      out += text;
      if (text) prev = t; // un apostrofo da solo non separa le parole
    } else {
      out += syllable(t, prev);
      prev = t;
    }
  }
  return out.replace(/\s+/g, ' ').trim();
}

/**
 * Forma normalizzata con diacritici: "ni3 hao3" → "nǐ hǎo", "xi1an1" → "xī'ān".
 * Se il pinyin non è analizzabile restituisce il testo ripulito dagli spazi in eccesso.
 */
export function pinyinNormalize(input: string): string {
  const parsed = parsePinyin(input);
  if (!parsed.valid) return input.normalize('NFC').replace(/\s+/g, ' ').trim();
  return render(
    parsed.tokens,
    (s, prev) => {
      const apostrophe = prev?.kind === 'syllable' && /^[aeo]/.test(s.base) ? "'" : '';
      return apostrophe + capitalize(placeMark(s.base, s.tone), s.upper);
    },
    false,
  ).replace(/'{2,}/g, "'");
}

/**
 * Forma numerica: "yǐngxiǎng" → "ying3xiang3"; neutro = 5; ü = v; erhua "r" senza numero.
 * Se il pinyin non è analizzabile restituisce stringa vuota.
 */
export function pinyinToNumeric(input: string): string {
  const parsed = parsePinyin(input);
  if (!parsed.valid) return '';
  return render(
    parsed.tokens,
    (s) => capitalize(s.base === 'r' ? 'r' : `${s.base}${s.tone ?? 5}`, s.upper),
    false,
  );
}

/** Forma per la ricerca: minuscola, senza toni, senza spazi né apostrofi, ü → u. */
export function pinyinPlain(input: string): string {
  return prepare(input)
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/ü/g, 'u')
    .replace(/[^a-z]/g, '');
}

/**
 * Costruisce un confronto per la ricerca. Se la query contiene toni, confronta la forma
 * numerica (le sillabe senza tono valgono per qualsiasi tono); altrimenti la forma senza toni.
 */
export function pinyinMatcher(
  query: string,
): ((numeric: string, plain: string) => boolean) | null {
  const plainQuery = pinyinPlain(query);
  if (!plainQuery) return null;
  const parsed = parsePinyin(query);
  if (parsed.valid && parsed.hasTone) {
    const pattern = parsed.tokens
      .filter((t): t is Syllable => t.kind === 'syllable')
      .map((s) => (s.base === 'r' ? 'r' : `${s.base}${s.tone ?? '[1-5]'}`))
      .join('');
    const re = new RegExp(pattern);
    return (numeric) => re.test(numeric.toLowerCase().replace(/[^a-z0-9]/g, ''));
  }
  return (_numeric, plain) => plain.includes(plainQuery);
}

/** Pezzo del testo originale: una sillaba con il suo tono, oppure un separatore. */
export interface PinyinPiece {
  text: string;
  tone: number | null;
  /** Falso per spazi, punteggiatura e apostrofi. */
  syllable: boolean;
}

/** Lettera senza segni e in minuscolo, con ü come v (come nel pinyin numerico). */
const plainChar = (c: string) =>
  c
    .normalize('NFD')
    .toLowerCase()
    .replace(/^u(?=.*\u0308)/, 'v')
    .replace(/[\u0300-\u036f\d]/g, '');

/**
 * Divide il testo originale (con i segni) nelle sue sillabe, usando i token già letti dal parser.
 * Se la corrispondenza non torna, restituisce null: il testo resta senza colori.
 */
function piecesOf(text: string, tokens: PinyinToken[]): PinyinPiece[] | null {
  const out: PinyinPiece[] = [];
  let pos = 0;
  for (const token of tokens) {
    if (token.kind === 'separator') {
      const start = pos;
      while (pos < text.length && !/[\p{L}\d]/u.test(text[pos]!)) pos += 1;
      out.push({ text: text.slice(start, pos), tone: null, syllable: false });
      if (pos === start && token.text.length > 0) return null;
      continue;
    }
    const start = pos;
    let plain = '';
    while (plain.length < token.base.length) {
      const ch = text[pos];
      if (ch === undefined) return null;
      pos += 1;
      plain += plainChar(ch);
    }
    if (plain !== token.base) return null;
    // Segni combinanti e cifre del tono subito dopo la sillaba.
    while (pos < text.length && /[\u0300-\u036f\d]/.test(text[pos]!)) pos += 1;
    out.push({ text: text.slice(start, pos), tone: token.tone, syllable: true });
  }
  if (pos !== text.length) return null;
  return out;
}

/** Il testo in pinyin diviso nelle sue sillabe, con i segni di partenza; null se non si legge. */
export function splitPinyin(text: string): PinyinPiece[] | null {
  const parsed = parsePinyin(text);
  return parsed.valid ? piecesOf(text, parsed.tokens) : null;
}

/**
 * Una sillaba per ogni carattere cinese della frase, in ordine; null se i conti non tornano (frase con cifre o
 * lettere lette in cinese, pinyin incompleto). L'erhua (diǎnr) è già divisa dal parser sui suoi due caratteri.
 */
export function syllablesByCharacter(zh: string, pinyin: string): string[] | null {
  const han = zh.match(/\p{Script=Han}/gu) ?? [];
  const pieces = splitPinyin(pinyin)?.filter((p) => p.syllable);
  if (!pieces || !han.length) return null;
  return pieces.length === han.length ? pieces.map((p) => p.text) : null;
}
