// Schede di grammatica della fase 7c (A1–B2): contenuto scritto da Claude Code in italiano e inglese, da verificare.
import type { GrammarCard } from './grammar';

/** Riferimento bibliografico su cui verificare le schede (citazione, nessun testo copiato). */
export const GRAMMAR_REFERENCE =
  'Li, C. N. & Thompson, S. A. (1981), Mandarin Chinese: A Functional Reference Grammar';

const ref = GRAMMAR_REFERENCE;

export const GRAMMAR_CARDS: GrammarCard[] = [
  {
    id: 'shi',
    title: {
      it: '是 shì: «essere» tra due nomi',
      en: '是 shì: "to be" between two nouns',
    },
    pattern: 'A 是 B',
    patternPinyin: 'A shì B',
    level: 1,
    explanation: {
      it: '是 shì collega due nomi o gruppi nominali: dice che cosa o chi è il soggetto. Non si usa davanti a un aggettivo: l’aggettivo fa da predicato da solo, di solito con 很 hěn.',
      en: '是 shì links two nouns or noun phrases: it says what or who the subject is. It is not used before an adjective: the adjective is the predicate on its own, usually with 很 hěn.',
    },
    conditions: [
      {
        it: 'Dopo 是 c’è un nome, non un aggettivo.',
        en: 'After 是 comes a noun, not an adjective.',
      },
      { it: 'La negazione è 不是 bú shì.', en: 'The negative is 不是 bú shì.' },
    ],
    register: { it: 'Neutro, in ogni registro.', en: 'Neutral, in every register.' },
    examples: [
      {
        zh: '我是学生。',
        pinyin: 'Wǒ shì xuéshēng.',
        tr: { it: 'Sono uno studente.', en: 'I am a student.' },
      },
      {
        zh: '他是我的老师。',
        pinyin: 'Tā shì wǒ de lǎoshī.',
        tr: { it: 'Lui è il mio insegnante.', en: 'He is my teacher.' },
      },
      {
        zh: '这不是我的书。',
        pinyin: 'Zhè bú shì wǒ de shū.',
        tr: { it: 'Questo non è il mio libro.', en: 'This is not my book.' },
      },
    ],
    contrastive: [
      {
        wrong: '我是很高兴。',
        wrongPinyin: 'Wǒ shì hěn gāoxìng.',
        right: '我很高兴。',
        rightPinyin: 'Wǒ hěn gāoxìng.',
        note: { it: 'Con un aggettivo non serve 是.', en: 'An adjective needs no 是.' },
      },
    ],
    interference: {
      it: 'In italiano «essere» regge anche gli aggettivi («sono contento»): tradotto parola per parola produce 我是很高兴, sbagliato.',
      en: 'Italian "essere" also takes adjectives ("sono contento"); a word-for-word translation gives the wrong 我是很高兴.',
    },
    words: ['是'],
    errorCategory: 'particle',
    reference: ref,
    status: 'toVerify',
    recognition: {
      options: [
        { zh: '我是学生。', pinyin: 'Wǒ shì xuéshēng.', correct: true },
        { zh: '我是很忙。', pinyin: 'Wǒ shì hěn máng.', correct: false },
        { zh: '她是漂亮。', pinyin: 'Tā shì piàoliang.', correct: false },
      ],
    },
    reorder: {
      segments: ['他', '是', '我的', '老师'],
      answers: ['他是我的老师'],
      pinyin: 'Tā shì wǒ de lǎoshī.',
    },
    translation: {
      source: { it: 'Lei è un’insegnante.', en: 'She is a teacher.' },
      answers: ['她是老师', '她是一个老师', '她是一位老师'],
      pinyin: 'Tā shì lǎoshī.',
    },
    production: {
      prompt: {
        it: 'Presentati in una frase con 是.',
        en: 'Introduce yourself in one sentence with 是.',
      },
      required: [['是']],
      checklist: [
        {
          it: 'Dopo 是 c’è un nome, non un aggettivo.',
          en: 'After 是 there is a noun, not an adjective.',
        },
        { it: 'Se nego, uso 不是.', en: 'If I negate, I use 不是.' },
      ],
    },
  },
  {
    id: 'de-attributivo',
    title: {
      it: '的 de attributivo: il modificatore prima del nome',
      en: 'Attributive 的 de: the modifier before the noun',
    },
    pattern: 'modificatore + 的 + nome',
    patternPinyin: '… de + N',
    level: 1,
    explanation: {
      it: '的 de unisce un modificatore (pronome, nome, aggettivo, frase intera) al nome che segue. Il modificatore viene sempre prima del nome, anche quando è una frase relativa.',
      en: '的 de joins a modifier (pronoun, noun, adjective, whole clause) to the following noun. The modifier always comes before the noun, even when it is a relative clause.',
    },
    conditions: [
      { it: 'Possesso: 我的书 wǒ de shū.', en: 'Possession: 我的书 wǒ de shū.' },
      {
        it: 'Frase relativa: 我买的书 wǒ mǎi de shū, «il libro che ho comprato».',
        en: 'Relative clause: 我买的书 wǒ mǎi de shū, "the book I bought".',
      },
      {
        it: 'Con i parenti stretti spesso si omette: 我妈妈 wǒ māma.',
        en: 'With close relatives it is often dropped: 我妈妈 wǒ māma.',
      },
    ],
    register: { it: 'Neutro.', en: 'Neutral.' },
    examples: [
      {
        zh: '这是我的书。',
        pinyin: 'Zhè shì wǒ de shū.',
        tr: { it: 'Questo è il mio libro.', en: 'This is my book.' },
      },
      {
        zh: '很好吃的菜',
        pinyin: 'hěn hǎochī de cài',
        tr: { it: 'un piatto molto buono', en: 'a very tasty dish' },
      },
      {
        zh: '我昨天买的衣服很贵。',
        pinyin: 'Wǒ zuótiān mǎi de yīfu hěn guì.',
        tr: {
          it: 'I vestiti che ho comprato ieri sono cari.',
          en: 'The clothes I bought yesterday are expensive.',
        },
      },
    ],
    contrastive: [
      {
        wrong: '这是书我昨天买的。',
        wrongPinyin: 'Zhè shì shū wǒ zuótiān mǎi de.',
        right: '这是我昨天买的书。',
        rightPinyin: 'Zhè shì wǒ zuótiān mǎi de shū.',
        note: {
          it: 'La relativa va prima del nome.',
          en: 'The relative clause goes before the noun.',
        },
      },
    ],
    interference: {
      it: 'In italiano il complemento e la relativa seguono il nome («il libro che ho comprato»); in cinese lo precedono.',
      en: 'In Italian the complement and the relative clause follow the noun; in Chinese they precede it.',
    },
    words: ['的'],
    errorCategory: 'order',
    reference: ref,
    status: 'toVerify',
    recognition: {
      options: [
        {
          zh: '这是我昨天买的书。',
          pinyin: 'Zhè shì wǒ zuótiān mǎi de shū.',
          correct: true,
        },
        {
          zh: '这是书我昨天买的。',
          pinyin: 'Zhè shì shū wǒ zuótiān mǎi de.',
          correct: false,
        },
        {
          zh: '这是书的我昨天买。',
          pinyin: 'Zhè shì shū de wǒ zuótiān mǎi.',
          correct: false,
        },
      ],
    },
    reorder: {
      segments: ['这是', '我', '昨天', '买的', '衣服'],
      answers: ['这是我昨天买的衣服'],
      pinyin: 'Zhè shì wǒ zuótiān mǎi de yīfu.',
    },
    translation: {
      source: { it: 'il libro del mio amico', en: 'my friend’s book' },
      answers: ['我朋友的书', '我的朋友的书'],
      pinyin: 'wǒ péngyou de shū',
    },
    production: {
      prompt: {
        it: 'Descrivi un oggetto con una relativa e 的 prima del nome.',
        en: 'Describe an object with a relative clause and 的 before the noun.',
      },
      required: [['的']],
      checklist: [
        {
          it: 'Il modificatore è prima di 的 e il nome dopo.',
          en: 'The modifier is before 的 and the noun after it.',
        },
      ],
    },
  },
  {
    id: 'classificatori',
    title: { it: 'Classificatori 个, 本, 只', en: 'Classifiers 个, 本, 只' },
    pattern: 'numero / 这 / 那 + classificatore + nome',
    patternPinyin: 'Num / zhè / nà + CL + N',
    level: 1,
    explanation: {
      it: 'Tra un numero (o 这 zhè, 那 nà, 几 jǐ) e il nome serve un classificatore. 个 ge è il più generale; 本 běn è per libri e quaderni; 只 zhī per molti animali.',
      en: 'A classifier is needed between a number (or 这 zhè, 那 nà, 几 jǐ) and the noun. 个 ge is the most general; 本 běn is for books and notebooks; 只 zhī for many animals.',
    },
    conditions: [
      {
        it: 'Davanti a un classificatore «due» è 两 liǎng, non 二 èr.',
        en: 'Before a classifier "two" is 两 liǎng, not 二 èr.',
      },
      {
        it: 'Il classificatore non si omette dopo un numero.',
        en: 'The classifier is not dropped after a number.',
      },
    ],
    register: {
      it: 'Neutro; 个 nel parlato sostituisce spesso altri classificatori.',
      en: 'Neutral; in speech 个 often replaces other classifiers.',
    },
    examples: [
      {
        zh: '三个人',
        pinyin: 'sān ge rén',
        tr: { it: 'tre persone', en: 'three people' },
      },
      { zh: '两本书', pinyin: 'liǎng běn shū', tr: { it: 'due libri', en: 'two books' } },
      {
        zh: '那只猫很可爱。',
        pinyin: 'Nà zhī māo hěn kě’ài.',
        tr: { it: 'Quel gatto è molto carino.', en: 'That cat is very cute.' },
      },
    ],
    contrastive: [
      {
        wrong: '我有两书。',
        wrongPinyin: 'Wǒ yǒu liǎng shū.',
        right: '我有两本书。',
        rightPinyin: 'Wǒ yǒu liǎng běn shū.',
        note: { it: 'Manca il classificatore.', en: 'The classifier is missing.' },
      },
      {
        wrong: '我有二本书。',
        wrongPinyin: 'Wǒ yǒu èr běn shū.',
        right: '我有两本书。',
        rightPinyin: 'Wǒ yǒu liǎng běn shū.',
        note: {
          it: 'Davanti al classificatore si usa 两.',
          en: 'Before a classifier use 两.',
        },
      },
    ],
    interference: {
      it: 'L’italiano non ha classificatori («due libri»): si tende a ometterli o a usare sempre 个.',
      en: 'Italian has no classifiers ("due libri"): learners tend to drop them or always use 个.',
    },
    words: ['个', '本', '只'],
    errorCategory: 'classifier',
    reference: ref,
    status: 'toVerify',
    recognition: {
      options: [
        { zh: '我有两本书。', pinyin: 'Wǒ yǒu liǎng běn shū.', correct: true },
        { zh: '我有两书。', pinyin: 'Wǒ yǒu liǎng shū.', correct: false },
        { zh: '我有二本书。', pinyin: 'Wǒ yǒu èr běn shū.', correct: false },
      ],
    },
    reorder: {
      segments: ['我', '买了', '三', '本', '书'],
      answers: ['我买了三本书'],
      pinyin: 'Wǒ mǎile sān běn shū.',
    },
    translation: {
      source: { it: 'Ho un gatto.', en: 'I have a cat.' },
      answers: ['我有一只猫'],
      pinyin: 'Wǒ yǒu yì zhī māo.',
    },
    production: {
      prompt: {
        it: 'Scrivi una frase con un numero e un nome, con il classificatore giusto.',
        en: 'Write a sentence with a number and a noun, with the right classifier.',
      },
      required: [['个', '本', '只']],
      checklist: [
        {
          it: 'C’è un classificatore tra il numero e il nome.',
          en: 'There is a classifier between the number and the noun.',
        },
        { it: '«Due» è 两.', en: '"Two" is 两.' },
      ],
    },
  },
  {
    id: 'le',
    title: { it: '了 le: azione compiuta', en: '了 le: completed action' },
    pattern: 'verbo + 了 (+ oggetto)',
    patternPinyin: 'V + le (+ O)',
    level: 2,
    explanation: {
      it: '了 le dopo il verbo indica che l’azione è compiuta. Non è un tempo passato: non si usa per le abitudini e scompare con la negazione 没 méi.',
      en: '了 le after the verb marks a completed action. It is not a past tense: it is not used for habits and disappears with the negation 没 méi.',
    },
    conditions: [
      { it: 'Azione singola e conclusa.', en: 'A single, finished action.' },
      { it: 'Negazione: 没 + verbo, senza 了.', en: 'Negation: 没 + verb, without 了.' },
      {
        it: 'A fine frase 了 può indicare un cambiamento: 下雨了 xià yǔ le.',
        en: 'At the end of a sentence 了 can mark a change: 下雨了 xià yǔ le.',
      },
    ],
    register: { it: 'Neutro.', en: 'Neutral.' },
    examples: [
      {
        zh: '我吃了早饭。',
        pinyin: 'Wǒ chīle zǎofàn.',
        tr: { it: 'Ho fatto colazione.', en: 'I had breakfast.' },
      },
      {
        zh: '他买了三本书。',
        pinyin: 'Tā mǎile sān běn shū.',
        tr: { it: 'Ha comprato tre libri.', en: 'He bought three books.' },
      },
      {
        zh: '下雨了。',
        pinyin: 'Xià yǔ le.',
        tr: { it: 'Si è messo a piovere.', en: 'It has started to rain.' },
      },
    ],
    contrastive: [
      {
        wrong: '我昨天没去了。',
        wrongPinyin: 'Wǒ zuótiān méi qùle.',
        right: '我昨天没去。',
        rightPinyin: 'Wǒ zuótiān méi qù.',
        note: { it: 'Con 没 non si usa 了.', en: 'No 了 with 没.' },
      },
      {
        wrong: '我每天都吃了早饭。',
        wrongPinyin: 'Wǒ měi tiān dōu chīle zǎofàn.',
        right: '我每天都吃早饭。',
        rightPinyin: 'Wǒ měi tiān dōu chī zǎofàn.',
        note: { it: 'Un’abitudine non vuole 了.', en: 'A habit takes no 了.' },
      },
    ],
    interference: {
      it: 'Si tende a usare 了 come il passato prossimo, su ogni verbo al passato e anche con la negazione.',
      en: 'Learners use 了 like the Italian passato prossimo, on every past verb and even with negation.',
    },
    words: ['了'],
    errorCategory: 'particle',
    reference: ref,
    status: 'toVerify',
    recognition: {
      options: [
        { zh: '我吃了早饭。', pinyin: 'Wǒ chīle zǎofàn.', correct: true },
        { zh: '我昨天没去了。', pinyin: 'Wǒ zuótiān méi qùle.', correct: false },
        {
          zh: '我每天都吃了早饭。',
          pinyin: 'Wǒ měi tiān dōu chīle zǎofàn.',
          correct: false,
        },
      ],
    },
    reorder: {
      segments: ['他', '买了', '三本', '书'],
      answers: ['他买了三本书'],
      pinyin: 'Tā mǎile sān běn shū.',
    },
    translation: {
      source: { it: 'Ho comprato due libri.', en: 'I bought two books.' },
      answers: ['我买了两本书'],
      pinyin: 'Wǒ mǎile liǎng běn shū.',
    },
    production: {
      prompt: {
        it: 'Racconta una cosa che hai fatto stamattina, con 了.',
        en: 'Say something you did this morning, with 了.',
      },
      required: [['了']],
      checklist: [
        {
          it: 'È un’azione singola e conclusa, non un’abitudine.',
          en: 'It is a single finished action, not a habit.',
        },
        { it: 'Non c’è 没 insieme a 了.', en: 'There is no 没 together with 了.' },
      ],
    },
  },
  {
    id: 'guo',
    title: { it: '过 guo: esperienza', en: '过 guo: experience' },
    pattern: 'verbo + 过',
    patternPinyin: 'V + guo',
    level: 2,
    explanation: {
      it: '过 guo dopo il verbo dice che un’esperienza è avvenuta almeno una volta nel passato. La negazione è 没(有) + verbo + 过.',
      en: '过 guo after the verb says an experience happened at least once in the past. The negative is 没(有) + verb + 过.',
    },
    conditions: [
      { it: '过 va subito dopo il verbo.', en: '过 goes right after the verb.' },
      { it: 'Negazione con 没, mai con 不.', en: 'Negation with 没, never with 不.' },
    ],
    register: { it: 'Neutro.', en: 'Neutral.' },
    examples: [
      {
        zh: '我去过中国。',
        pinyin: 'Wǒ qùguo Zhōngguó.',
        tr: { it: 'Sono stato in Cina.', en: 'I have been to China.' },
      },
      {
        zh: '你吃过饺子吗？',
        pinyin: 'Nǐ chīguo jiǎozi ma?',
        tr: {
          it: 'Hai mai mangiato i ravioli cinesi?',
          en: 'Have you ever eaten dumplings?',
        },
      },
      {
        zh: '我没看过这本书。',
        pinyin: 'Wǒ méi kànguo zhè běn shū.',
        tr: { it: 'Non ho mai letto questo libro.', en: 'I have never read this book.' },
      },
    ],
    contrastive: [
      {
        wrong: '我不去过中国。',
        wrongPinyin: 'Wǒ bú qùguo Zhōngguó.',
        right: '我没去过中国。',
        rightPinyin: 'Wǒ méi qùguo Zhōngguó.',
        note: { it: 'La negazione è 没.', en: 'The negative is 没.' },
      },
    ],
    interference: {
      it: 'In italiano «sono stato in Cina» non distingue esperienza e azione compiuta: si confonde 过 con 了.',
      en: 'Italian "sono stato in Cina" does not separate experience from completion: learners mix 过 and 了.',
    },
    words: ['过'],
    errorCategory: 'particle',
    reference: ref,
    status: 'toVerify',
    recognition: {
      options: [
        { zh: '我去过北京。', pinyin: 'Wǒ qùguo Běijīng.', correct: true },
        { zh: '我不去过北京。', pinyin: 'Wǒ bú qùguo Běijīng.', correct: false },
        { zh: '我去北京过。', pinyin: 'Wǒ qù Běijīng guo.', correct: false },
      ],
    },
    reorder: {
      segments: ['你', '吃过', '饺子', '吗'],
      answers: ['你吃过饺子吗'],
      pinyin: 'Nǐ chīguo jiǎozi ma?',
    },
    translation: {
      source: { it: 'Non ho mai visto questo film.', en: 'I have never seen this film.' },
      answers: [
        '我没看过这个电影',
        '我从来没看过这个电影',
        '我没看过这部电影',
        '我从来没看过这部电影',
      ],
      pinyin: 'Wǒ méi kànguo zhège diànyǐng.',
    },
    production: {
      prompt: {
        it: 'Racconta un’esperienza che hai fatto (o non hai mai fatto), con 过.',
        en: 'Talk about something you have (or have never) done, with 过.',
      },
      required: [['过']],
      checklist: [
        { it: '过 è subito dopo il verbo.', en: '过 is right after the verb.' },
        { it: 'Se nego, uso 没.', en: 'If I negate, I use 没.' },
      ],
    },
  },
  {
    id: 'zai-progressivo',
    title: {
      it: '在 zài progressivo: azione in corso',
      en: 'Progressive 在 zài: action in progress',
    },
    pattern: '在 / 正在 + verbo (+ 呢)',
    patternPinyin: 'zài / zhèngzài + V (+ ne)',
    level: 2,
    explanation: {
      it: '在 zài (o 正在 zhèngzài) davanti al verbo indica un’azione in corso. 呢 ne a fine frase può rafforzarlo.',
      en: '在 zài (or 正在 zhèngzài) before the verb marks an action in progress. 呢 ne at the end can reinforce it.',
    },
    conditions: [
      {
        it: '在 va prima del verbo, non dopo.',
        en: '在 goes before the verb, not after.',
      },
      {
        it: 'Non con i verbi di stato come 知道 zhīdào, 是 shì.',
        en: 'Not with stative verbs such as 知道 zhīdào, 是 shì.',
      },
    ],
    register: {
      it: 'Neutro; 正在 è un po’ più enfatico.',
      en: 'Neutral; 正在 is slightly more emphatic.',
    },
    examples: [
      {
        zh: '我在吃饭。',
        pinyin: 'Wǒ zài chī fàn.',
        tr: { it: 'Sto mangiando.', en: 'I am eating.' },
      },
      {
        zh: '他在看书呢。',
        pinyin: 'Tā zài kàn shū ne.',
        tr: { it: 'Sta leggendo.', en: 'He is reading.' },
      },
      {
        zh: '你在做什么？',
        pinyin: 'Nǐ zài zuò shénme?',
        tr: { it: 'Che cosa stai facendo?', en: 'What are you doing?' },
      },
    ],
    contrastive: [
      {
        wrong: '我在知道这件事。',
        wrongPinyin: 'Wǒ zài zhīdào zhè jiàn shì.',
        right: '我知道这件事。',
        rightPinyin: 'Wǒ zhīdào zhè jiàn shì.',
        note: { it: '知道 è un verbo di stato.', en: '知道 is a stative verb.' },
      },
    ],
    interference: {
      it: '«Stare + gerundio» si usa in italiano anche con verbi di stato; inoltre 在 come preposizione di luogo (我在家 wǒ zài jiā) si confonde con il progressivo.',
      en: 'Italian "stare + gerundio" also appears with stative verbs; and locative 在 (我在家 wǒ zài jiā) gets confused with the progressive.',
    },
    words: ['在', '正在'],
    errorCategory: 'order',
    reference: ref,
    status: 'toVerify',
    recognition: {
      options: [
        { zh: '他在看书。', pinyin: 'Tā zài kàn shū.', correct: true },
        { zh: '他看书在。', pinyin: 'Tā kàn shū zài.', correct: false },
        { zh: '我在知道这件事。', pinyin: 'Wǒ zài zhīdào zhè jiàn shì.', correct: false },
      ],
    },
    reorder: {
      segments: ['妈妈', '在', '做', '饭'],
      answers: ['妈妈在做饭'],
      pinyin: 'Māma zài zuò fàn.',
    },
    translation: {
      source: { it: 'Che cosa stai facendo?', en: 'What are you doing?' },
      answers: [
        '你在做什么',
        '你在干什么',
        '你在做什么呢',
        '你在干什么呢',
        '你正在做什么',
      ],
      pinyin: 'Nǐ zài zuò shénme?',
    },
    production: {
      prompt: {
        it: 'Descrivi che cosa sta facendo qualcuno in questo momento, con 在.',
        en: 'Describe what someone is doing right now, with 在.',
      },
      required: [['在']],
      checklist: [
        { it: '在 è prima del verbo.', en: '在 is before the verb.' },
        {
          it: 'Il verbo è un’azione, non uno stato.',
          en: 'The verb is an action, not a state.',
        },
      ],
    },
  },
  {
    id: 'ba',
    title: {
      it: '把 bǎ: che cosa si fa all’oggetto',
      en: '把 bǎ: what is done to the object',
    },
    pattern: 'S + 把 + oggetto + verbo + complemento',
    patternPinyin: 'S + bǎ + O + V + complement',
    level: 3,
    explanation: {
      it: 'Con 把 bǎ l’oggetto passa prima del verbo, e la frase dice che cosa gli succede (dove finisce, come cambia). Il verbo non può restare da solo: serve un complemento, 了, un luogo.',
      en: 'With 把 bǎ the object moves before the verb, and the sentence says what happens to it (where it ends up, how it changes). The verb cannot stand alone: it needs a complement, 了 or a place.',
    },
    conditions: [
      {
        it: 'L’oggetto è determinato (quel libro, il libro).',
        en: 'The object is definite (that book, the book).',
      },
      {
        it: 'Dopo il verbo c’è un risultato, un luogo o 了.',
        en: 'After the verb there is a result, a place or 了.',
      },
      { it: 'La negazione va prima di 把: 没把…', en: 'Negation goes before 把: 没把…' },
    ],
    register: {
      it: 'Neutro, frequente nelle istruzioni.',
      en: 'Neutral, common in instructions.',
    },
    examples: [
      {
        zh: '我把门关上了。',
        pinyin: 'Wǒ bǎ mén guānshang le.',
        tr: { it: 'Ho chiuso la porta.', en: 'I closed the door.' },
      },
      {
        zh: '请把书给我。',
        pinyin: 'Qǐng bǎ shū gěi wǒ.',
        tr: { it: 'Dammi il libro, per favore.', en: 'Please give me the book.' },
      },
      {
        zh: '他把杯子打破了。',
        pinyin: 'Tā bǎ bēizi dǎpò le.',
        tr: { it: 'Ha rotto il bicchiere.', en: 'He broke the glass.' },
      },
    ],
    contrastive: [
      {
        wrong: '我把作业写。',
        wrongPinyin: 'Wǒ bǎ zuòyè xiě.',
        right: '我把作业写完了。',
        rightPinyin: 'Wǒ bǎ zuòyè xiěwán le.',
        note: { it: 'Il verbo da solo non basta.', en: 'The bare verb is not enough.' },
      },
    ],
    interference: {
      it: 'L’italiano non ha un costrutto simile: si tende a evitare 把 o a usarlo con il verbo nudo.',
      en: 'Italian has no similar construction: learners avoid 把 or use it with a bare verb.',
    },
    words: ['把'],
    errorCategory: 'order',
    reference: ref,
    status: 'toVerify',
    recognition: {
      options: [
        { zh: '我把作业写完了。', pinyin: 'Wǒ bǎ zuòyè xiěwán le.', correct: true },
        { zh: '我把作业写。', pinyin: 'Wǒ bǎ zuòyè xiě.', correct: false },
        { zh: '我写把作业完了。', pinyin: 'Wǒ xiě bǎ zuòyè wán le.', correct: false },
      ],
    },
    reorder: {
      segments: ['请', '把', '门', '关上'],
      answers: ['请把门关上'],
      pinyin: 'Qǐng bǎ mén guānshang.',
    },
    translation: {
      source: { it: 'Ho messo il libro sul tavolo.', en: 'I put the book on the table.' },
      answers: [
        '我把书放在桌子上了',
        '我把书放在桌子上',
        '我把书放到桌子上了',
        '我把书放在桌上了',
      ],
      pinyin: 'Wǒ bǎ shū fàng zài zhuōzi shang le.',
    },
    production: {
      prompt: {
        it: 'Chiedi a qualcuno di fare qualcosa a un oggetto preciso, con 把.',
        en: 'Ask someone to do something to a specific object, with 把.',
      },
      required: [['把']],
      checklist: [
        { it: 'L’oggetto è determinato.', en: 'The object is definite.' },
        {
          it: 'Dopo il verbo c’è un risultato o un luogo.',
          en: 'After the verb there is a result or a place.',
        },
      ],
    },
  },
  {
    id: 'bei',
    title: { it: '被 bèi: passivo', en: '被 bèi: passive' },
    pattern: 'S + 被 (+ agente) + verbo + complemento',
    patternPinyin: 'S + bèi (+ agent) + V + complement',
    level: 3,
    explanation: {
      it: '被 bèi forma il passivo: il soggetto subisce l’azione, spesso con un effetto sgradito. Come con 把, il verbo vuole un complemento o 了.',
      en: '被 bèi forms the passive: the subject undergoes the action, often with an unwelcome effect. As with 把, the verb needs a complement or 了.',
    },
    conditions: [
      {
        it: 'Di solito per eventi negativi o che colpiscono il soggetto.',
        en: 'Usually for negative events or events that affect the subject.',
      },
      {
        it: 'L’agente si può omettere: 被偷了 bèi tōu le.',
        en: 'The agent can be omitted: 被偷了 bèi tōu le.',
      },
      {
        it: 'Un passivo neutro italiano spesso diventa 是…的 o una frase attiva.',
        en: 'A neutral Italian passive often becomes 是…的 or an active sentence.',
      },
    ],
    register: {
      it: 'Neutro; nello scritto anche per eventi non negativi.',
      en: 'Neutral; in writing also for non-negative events.',
    },
    examples: [
      {
        zh: '我的自行车被偷了。',
        pinyin: 'Wǒ de zìxíngchē bèi tōu le.',
        tr: { it: 'Mi hanno rubato la bicicletta.', en: 'My bike was stolen.' },
      },
      {
        zh: '杯子被他打破了。',
        pinyin: 'Bēizi bèi tā dǎpò le.',
        tr: {
          it: 'Il bicchiere è stato rotto da lui.',
          en: 'The glass was broken by him.',
        },
      },
      {
        zh: '他被老师批评了。',
        pinyin: 'Tā bèi lǎoshī pīpíng le.',
        tr: {
          it: 'È stato rimproverato dall’insegnante.',
          en: 'He was criticised by the teacher.',
        },
      },
    ],
    contrastive: [
      {
        wrong: '这本书被他写。',
        wrongPinyin: 'Zhè běn shū bèi tā xiě.',
        right: '这本书是他写的。',
        rightPinyin: 'Zhè běn shū shì tā xiě de.',
        note: {
          it: 'Passivo neutro: meglio 是…的.',
          en: 'Neutral passive: 是…的 is better.',
        },
      },
    ],
    interference: {
      it: 'Il passivo italiano è neutro e frequente («è stato scritto da»): tradurlo sempre con 被 suona innaturale.',
      en: 'The Italian passive is neutral and frequent: always translating it with 被 sounds unnatural.',
    },
    words: ['被'],
    errorCategory: 'logic',
    reference: ref,
    status: 'toVerify',
    recognition: {
      options: [
        { zh: '我的手机被偷了。', pinyin: 'Wǒ de shǒujī bèi tōu le.', correct: true },
        { zh: '我的手机被偷。', pinyin: 'Wǒ de shǒujī bèi tōu.', correct: false },
        { zh: '被我的手机偷了。', pinyin: 'Bèi wǒ de shǒujī tōu le.', correct: false },
      ],
    },
    reorder: {
      segments: ['杯子', '被', '他', '打破了'],
      answers: ['杯子被他打破了'],
      pinyin: 'Bēizi bèi tā dǎpò le.',
    },
    translation: {
      source: { it: 'Mi hanno rubato il portafoglio.', en: 'My wallet was stolen.' },
      answers: [
        '我的钱包被偷了',
        '我的钱包被人偷了',
        '我的钱包被偷走了',
        '我的钱包被人偷走了',
      ],
      pinyin: 'Wǒ de qiánbāo bèi tōu le.',
    },
    production: {
      prompt: {
        it: 'Racconta un piccolo incidente con 被.',
        en: 'Describe a small mishap with 被.',
      },
      required: [['被']],
      checklist: [
        { it: 'Il soggetto subisce l’azione.', en: 'The subject undergoes the action.' },
        {
          it: 'Dopo il verbo c’è un complemento o 了.',
          en: 'After the verb there is a complement or 了.',
        },
      ],
    },
  },
  {
    id: 'bi',
    title: { it: '比 bǐ: comparativo', en: '比 bǐ: comparison' },
    pattern: 'A 比 B + aggettivo (+ differenza)',
    patternPinyin: 'A bǐ B + Adj (+ difference)',
    level: 2,
    explanation: {
      it: 'A 比 bǐ B + aggettivo: A è più … di B. La differenza va dopo l’aggettivo (一点儿 yìdiǎnr, 得多 de duō, 三岁 sān suì). Davanti all’aggettivo non si mette 很.',
      en: 'A 比 bǐ B + adjective: A is more … than B. The difference goes after the adjective (一点儿 yìdiǎnr, 得多 de duō, 三岁 sān suì). No 很 before the adjective.',
    },
    conditions: [
      {
        it: 'Niente 很 o 非常 davanti all’aggettivo; si può usare 更 gèng o 还 hái.',
        en: 'No 很 or 非常 before the adjective; 更 gèng or 还 hái are allowed.',
      },
      { it: 'Negazione: A 没有 B + aggettivo.', en: 'Negation: A 没有 B + adjective.' },
    ],
    register: { it: 'Neutro.', en: 'Neutral.' },
    examples: [
      {
        zh: '他比我高。',
        pinyin: 'Tā bǐ wǒ gāo.',
        tr: { it: 'È più alto di me.', en: 'He is taller than me.' },
      },
      {
        zh: '今天比昨天冷一点儿。',
        pinyin: 'Jīntiān bǐ zuótiān lěng yìdiǎnr.',
        tr: {
          it: 'Oggi fa un po’ più freddo di ieri.',
          en: 'Today is a bit colder than yesterday.',
        },
      },
      {
        zh: '我哥哥比我大三岁。',
        pinyin: 'Wǒ gēge bǐ wǒ dà sān suì.',
        tr: {
          it: 'Mio fratello ha tre anni più di me.',
          en: 'My brother is three years older than me.',
        },
      },
    ],
    contrastive: [
      {
        wrong: '他比我很高。',
        wrongPinyin: 'Tā bǐ wǒ hěn gāo.',
        right: '他比我高得多。',
        rightPinyin: 'Tā bǐ wǒ gāo de duō.',
        note: {
          it: 'L’intensità va dopo l’aggettivo.',
          en: 'The degree goes after the adjective.',
        },
      },
      {
        wrong: '他比我不高。',
        wrongPinyin: 'Tā bǐ wǒ bù gāo.',
        right: '他没有我高。',
        rightPinyin: 'Tā méiyǒu wǒ gāo.',
        note: { it: 'La negazione è 没有.', en: 'The negative is 没有.' },
      },
    ],
    interference: {
      it: '«Molto più alto» porta a 很 davanti all’aggettivo; «non è più alto di me» porta a 比…不….',
      en: '"Molto più alto" leads to 很 before the adjective; "non è più alto" leads to 比…不….',
    },
    words: ['比'],
    errorCategory: 'order',
    reference: ref,
    status: 'toVerify',
    recognition: {
      options: [
        { zh: '今天比昨天热。', pinyin: 'Jīntiān bǐ zuótiān rè.', correct: true },
        { zh: '今天比昨天很热。', pinyin: 'Jīntiān bǐ zuótiān hěn rè.', correct: false },
        { zh: '今天热比昨天。', pinyin: 'Jīntiān rè bǐ zuótiān.', correct: false },
      ],
    },
    reorder: {
      segments: ['我', '哥哥', '比', '我', '大', '三岁'],
      answers: ['我哥哥比我大三岁'],
      pinyin: 'Wǒ gēge bǐ wǒ dà sān suì.',
    },
    translation: {
      source: {
        it: 'Il tè è più caro del caffè.',
        en: 'Tea is more expensive than coffee.',
      },
      answers: ['茶比咖啡贵', '茶比咖啡更贵'],
      pinyin: 'Chá bǐ kāfēi guì.',
    },
    production: {
      prompt: {
        it: 'Confronta due persone o due città con 比.',
        en: 'Compare two people or two cities with 比.',
      },
      required: [['比']],
      checklist: [
        {
          it: 'Non c’è 很 davanti all’aggettivo.',
          en: 'There is no 很 before the adjective.',
        },
        {
          it: 'La differenza, se c’è, viene dopo l’aggettivo.',
          en: 'The difference, if any, comes after the adjective.',
        },
      ],
    },
  },
  {
    id: 'yinwei-suoyi',
    title: { it: '因为…所以…: causa e conseguenza', en: '因为…所以…: cause and effect' },
    pattern: '因为 + causa, 所以 + conseguenza',
    patternPinyin: 'yīnwèi + cause, suǒyǐ + effect',
    level: 2,
    explanation: {
      it: '因为 yīnwèi introduce la causa, 所以 suǒyǐ la conseguenza. Di solito la causa viene prima; si può omettere uno dei due connettivi.',
      en: '因为 yīnwèi introduces the cause, 所以 suǒyǐ the effect. The cause usually comes first; one of the two connectives can be dropped.',
    },
    conditions: [
      { it: 'Ordine abituale: causa → conseguenza.', en: 'Usual order: cause → effect.' },
      {
        it: 'Se la causa va dopo, si usa solo 因为: 我很累，因为…',
        en: 'If the cause comes second, use only 因为: 我很累，因为…',
      },
    ],
    register: {
      it: 'Neutro; nel parlato spesso c’è un solo connettivo.',
      en: 'Neutral; in speech often only one connective.',
    },
    examples: [
      {
        zh: '因为下雨，所以我没去。',
        pinyin: 'Yīnwèi xià yǔ, suǒyǐ wǒ méi qù.',
        tr: {
          it: 'Siccome pioveva, non sono andato.',
          en: 'Because it rained, I didn’t go.',
        },
      },
      {
        zh: '因为他病了，所以没来上课。',
        pinyin: 'Yīnwèi tā bìng le, suǒyǐ méi lái shàngkè.',
        tr: {
          it: 'Era malato, quindi non è venuto a lezione.',
          en: 'He was ill, so he didn’t come to class.',
        },
      },
      {
        zh: '我很累，因为昨天睡得很晚。',
        pinyin: 'Wǒ hěn lèi, yīnwèi zuótiān shuì de hěn wǎn.',
        tr: {
          it: 'Sono stanco perché ieri sono andato a letto tardi.',
          en: 'I’m tired because I went to bed late yesterday.',
        },
      },
    ],
    contrastive: [
      {
        wrong: '所以下雨，因为我没去。',
        wrongPinyin: 'Suǒyǐ xià yǔ, yīnwèi wǒ méi qù.',
        right: '因为下雨，所以我没去。',
        rightPinyin: 'Yīnwèi xià yǔ, suǒyǐ wǒ méi qù.',
        note: {
          it: '因为 va con la causa, 所以 con la conseguenza.',
          en: '因为 goes with the cause, 所以 with the effect.',
        },
      },
    ],
    interference: {
      it: 'In italiano «perché» segue spesso la frase principale; in cinese la causa viene di norma prima, e si scambiano i connettivi.',
      en: 'In Italian "perché" often follows the main clause; in Chinese the cause usually comes first, and learners swap the connectives.',
    },
    words: ['因为', '所以'],
    errorCategory: 'logic',
    reference: ref,
    status: 'toVerify',
    recognition: {
      options: [
        {
          zh: '因为太忙，所以我没吃午饭。',
          pinyin: 'Yīnwèi tài máng, suǒyǐ wǒ méi chī wǔfàn.',
          correct: true,
        },
        {
          zh: '所以太忙，因为我没吃午饭。',
          pinyin: 'Suǒyǐ tài máng, yīnwèi wǒ méi chī wǔfàn.',
          correct: false,
        },
        {
          zh: '因为我没吃午饭，所以太忙。',
          pinyin: 'Yīnwèi wǒ méi chī wǔfàn, suǒyǐ tài máng.',
          correct: false,
        },
      ],
    },
    reorder: {
      segments: ['因为', '下雨', '所以', '我们', '不去了'],
      answers: ['因为下雨所以我们不去了'],
      pinyin: 'Yīnwèi xià yǔ, suǒyǐ wǒmen bú qù le.',
    },
    translation: {
      source: {
        it: 'Siccome era stanco, è andato a letto presto.',
        en: 'Because he was tired, he went to bed early.',
      },
      answers: [
        '因为他很累所以很早就睡了',
        '因为他很累所以他很早就睡了',
        '因为他累了所以很早就睡了',
        '因为他太累了所以很早就睡了',
      ],
      pinyin: 'Yīnwèi tā hěn lèi, suǒyǐ hěn zǎo jiù shuì le.',
    },
    production: {
      prompt: {
        it: 'Spiega perché studi il cinese, con 因为…所以….',
        en: 'Explain why you study Chinese, with 因为…所以….',
      },
      required: [['因为'], ['所以']],
      checklist: [
        {
          it: '因为 introduce la causa, 所以 la conseguenza.',
          en: '因为 introduces the cause, 所以 the effect.',
        },
        { it: 'La causa viene prima.', en: 'The cause comes first.' },
      ],
    },
  },
  {
    id: 'suiran-danshi',
    title: { it: '虽然…但是…: concessiva', en: '虽然…但是…: concession' },
    pattern: '虽然 + fatto, 但是 / 可是 + contrasto',
    patternPinyin: 'suīrán + fact, dànshì / kěshì + contrast',
    level: 3,
    explanation: {
      it: '虽然 suīrán presenta un fatto, 但是 dànshì (o 可是 kěshì) il contrasto. A differenza dell’italiano, i due connettivi compaiono di solito insieme.',
      en: '虽然 suīrán presents a fact, 但是 dànshì (or 可是 kěshì) the contrast. Unlike Italian, both connectives usually appear together.',
    },
    conditions: [
      {
        it: 'Nella seconda frase c’è 但是, 可是 o 但.',
        en: 'The second clause has 但是, 可是 or 但.',
      },
      { it: 'Non si combina con 所以.', en: 'It does not combine with 所以.' },
      {
        it: 'Si aggiunge spesso 还是 háishi: «lo stesso».',
        en: '还是 háishi ("still") is often added.',
      },
    ],
    register: {
      it: 'Neutro; 虽然…但是… è un po’ più formale di …，可是….',
      en: 'Neutral; 虽然…但是… is slightly more formal than …，可是….',
    },
    examples: [
      {
        zh: '虽然很贵，但是很好吃。',
        pinyin: 'Suīrán hěn guì, dànshì hěn hǎochī.',
        tr: {
          it: 'Anche se è caro, è molto buono.',
          en: 'Although it’s expensive, it’s delicious.',
        },
      },
      {
        zh: '虽然下雨了，但是我们还是去了。',
        pinyin: 'Suīrán xià yǔ le, dànshì wǒmen háishi qù le.',
        tr: {
          it: 'Anche se pioveva, siamo andati lo stesso.',
          en: 'Although it rained, we still went.',
        },
      },
      {
        zh: '虽然他是中国人，可是他不会说上海话。',
        pinyin: 'Suīrán tā shì Zhōngguórén, kěshì tā bú huì shuō Shànghǎihuà.',
        tr: {
          it: 'Anche se è cinese, non sa parlare shanghaiese.',
          en: 'Although he is Chinese, he can’t speak Shanghainese.',
        },
      },
    ],
    contrastive: [
      {
        wrong: '虽然很累，所以我很高兴。',
        wrongPinyin: 'Suīrán hěn lèi, suǒyǐ wǒ hěn gāoxìng.',
        right: '虽然很累，但是我很高兴。',
        rightPinyin: 'Suīrán hěn lèi, dànshì wǒ hěn gāoxìng.',
        note: {
          it: 'Dopo 虽然 viene un contrasto, non una conseguenza.',
          en: 'After 虽然 comes a contrast, not an effect.',
        },
      },
    ],
    interference: {
      it: '«Anche se…, …» in italiano non ha un secondo connettivo: si tende a omettere 但是.',
      en: 'Italian "anche se…, …" has no second connective, so learners drop 但是.',
    },
    words: ['虽然', '但是', '可是'],
    errorCategory: 'logic',
    reference: ref,
    status: 'toVerify',
    recognition: {
      options: [
        {
          zh: '虽然很累，但是我很高兴。',
          pinyin: 'Suīrán hěn lèi, dànshì wǒ hěn gāoxìng.',
          correct: true,
        },
        {
          zh: '虽然很累，所以我很高兴。',
          pinyin: 'Suīrán hěn lèi, suǒyǐ wǒ hěn gāoxìng.',
          correct: false,
        },
        {
          zh: '但是很累，虽然我很高兴。',
          pinyin: 'Dànshì hěn lèi, suīrán wǒ hěn gāoxìng.',
          correct: false,
        },
      ],
    },
    reorder: {
      segments: ['虽然', '中文', '很难', '但是', '很有意思'],
      answers: ['虽然中文很难但是很有意思'],
      pinyin: 'Suīrán Zhōngwén hěn nán, dànshì hěn yǒu yìsi.',
    },
    translation: {
      source: {
        it: 'Anche se piove, esco lo stesso.',
        en: 'Although it’s raining, I’m still going out.',
      },
      answers: [
        '虽然下雨但是我还是出去',
        '虽然下雨但是我还是要出去',
        '虽然下雨了但是我还是出去',
        '虽然在下雨但是我还是出去',
        '虽然下雨可是我还是出去',
      ],
      pinyin: 'Suīrán xià yǔ, dànshì wǒ háishi chūqu.',
    },
    production: {
      prompt: {
        it: 'Scrivi una frase su una cosa difficile ma piacevole, con 虽然…但是….',
        en: 'Write about something hard but enjoyable, with 虽然…但是….',
      },
      required: [['虽然'], ['但是', '可是', '但']],
      checklist: [
        {
          it: 'La seconda frase contrasta con la prima.',
          en: 'The second clause contrasts with the first.',
        },
        { it: 'Non c’è 所以.', en: 'There is no 所以.' },
      ],
    },
  },
  {
    id: 'jiran-jiu',
    title: { it: '既然…就…: «visto che»', en: '既然…就…: "since, given that"' },
    pattern: '既然 + fatto noto, (soggetto +) 就 + conclusione',
    patternPinyin: 'jìrán + known fact, (S +) jiù + conclusion',
    level: 4,
    explanation: {
      it: '既然 jìrán introduce un fatto già noto o accettato da chi parla; la seconda frase, con 就 jiù, ne trae una conclusione, spesso un consiglio o una proposta.',
      en: '既然 jìrán introduces a fact already known or accepted; the second clause, with 就 jiù, draws a conclusion, often advice or a suggestion.',
    },
    conditions: [
      {
        it: 'Il fatto è reale, non un’ipotesi (per le ipotesi: 如果…就… rúguǒ…jiù…).',
        en: 'The fact is real, not a hypothesis (for hypotheses: 如果…就… rúguǒ…jiù…).',
      },
      {
        it: '就 va dopo il soggetto della seconda frase, prima del verbo.',
        en: '就 goes after the subject of the second clause, before the verb.',
      },
    ],
    register: {
      it: 'Neutro, un po’ più formale nello scritto.',
      en: 'Neutral, a little more formal in writing.',
    },
    examples: [
      {
        zh: '既然你不舒服，就回家休息吧。',
        pinyin: 'Jìrán nǐ bù shūfu, jiù huí jiā xiūxi ba.',
        tr: {
          it: 'Visto che non stai bene, vai a casa a riposare.',
          en: 'Since you’re not well, go home and rest.',
        },
      },
      {
        zh: '既然来了，就多住几天吧。',
        pinyin: 'Jìrán lái le, jiù duō zhù jǐ tiān ba.',
        tr: {
          it: 'Visto che sei venuto, fermati qualche giorno in più.',
          en: 'Since you’ve come, stay a few more days.',
        },
      },
      {
        zh: '既然你已经决定了，我就不说什么了。',
        pinyin: 'Jìrán nǐ yǐjīng juédìng le, wǒ jiù bù shuō shénme le.',
        tr: {
          it: 'Visto che hai già deciso, non dico altro.',
          en: 'Since you’ve already decided, I won’t say anything more.',
        },
      },
    ],
    contrastive: [
      {
        wrong: '既然你累了，就你休息吧。',
        wrongPinyin: 'Jìrán nǐ lèi le, jiù nǐ xiūxi ba.',
        right: '既然你累了，你就休息吧。',
        rightPinyin: 'Jìrán nǐ lèi le, nǐ jiù xiūxi ba.',
        note: { it: '就 va dopo il soggetto.', en: '就 goes after the subject.' },
      },
      {
        wrong: '既然明天下雨，我们就不去了。',
        wrongPinyin: 'Jìrán míngtiān xià yǔ, wǒmen jiù bú qù le.',
        right: '如果明天下雨，我们就不去了。',
        rightPinyin: 'Rúguǒ míngtiān xià yǔ, wǒmen jiù bú qù le.',
        note: {
          it: 'Un fatto futuro incerto è un’ipotesi: 如果.',
          en: 'An uncertain future fact is a hypothesis: 如果.',
        },
      },
    ],
    interference: {
      it: '«Visto che» e «se» si confondono con 既然 e 如果; e «allora» porta a mettere 就 all’inizio della frase, prima del soggetto.',
      en: '"Since" and "if" get mixed up as 既然 and 如果; and "then" leads learners to put 就 at the start of the clause, before the subject.',
    },
    words: ['既然', '就'],
    errorCategory: 'logic',
    reference: ref,
    status: 'toVerify',
    recognition: {
      options: [
        {
          zh: '既然你知道，就告诉我吧。',
          pinyin: 'Jìrán nǐ zhīdào, jiù gàosu wǒ ba.',
          correct: true,
        },
        {
          zh: '既然你累了，就你休息吧。',
          pinyin: 'Jìrán nǐ lèi le, jiù nǐ xiūxi ba.',
          correct: false,
        },
        {
          zh: '既然你累了，但是你休息吧。',
          pinyin: 'Jìrán nǐ lèi le, dànshì nǐ xiūxi ba.',
          correct: false,
        },
      ],
    },
    reorder: {
      segments: ['既然', '你', '来了', '就', '多住', '几天吧'],
      answers: ['既然你来了就多住几天吧'],
      pinyin: 'Jìrán nǐ lái le, jiù duō zhù jǐ tiān ba.',
    },
    translation: {
      source: {
        it: 'Visto che hai tempo, vieni con noi.',
        en: 'Since you have time, come with us.',
      },
      answers: [
        '既然你有时间就跟我们一起去吧',
        '既然你有时间就和我们一起去吧',
        '既然你有时间就跟我们去吧',
        '既然你有空就跟我们一起去吧',
        '既然你有时间你就跟我们一起去吧',
      ],
      pinyin: 'Jìrán nǐ yǒu shíjiān, jiù gēn wǒmen yìqǐ qù ba.',
    },
    production: {
      prompt: {
        it: 'Dai un consiglio partendo da un fatto noto, con 既然…就….',
        en: 'Give advice based on a known fact, with 既然…就….',
      },
      required: [['既然'], ['就']],
      checklist: [
        {
          it: 'Il fatto dopo 既然 è reale, non un’ipotesi.',
          en: 'The fact after 既然 is real, not a hypothesis.',
        },
        {
          it: '就 è dopo il soggetto e prima del verbo.',
          en: '就 is after the subject and before the verb.',
        },
      ],
    },
  },
];

export function grammarCard(id: string): GrammarCard | undefined {
  return GRAMMAR_CARDS.find((c) => c.id === id);
}
