// Risposte di un'AI inventate, per le prove dei contenuti: un testo e un dialogo per il giorno richiesto.
const two = (n: number) => String(n).padStart(2, '0');
export const giorno = (piu = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + piu);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};

export const testo = (day = giorno()) => ({
  kind: 'reading',
  id: `${day}-tram`,
  day,
  minutes: 8,
  title: {
    zh: '第一次坐电车',
    pinyin: 'dì yī cì zuò diànchē',
    it: 'La prima volta in tram',
  },
  intro: 'Racconto breve con 忘记 e 重新.',
  sentences: [
    {
      zh: '昨天早上我起晚了。',
      pinyin: 'zuótiān zǎoshang wǒ qǐ wǎn le.',
      it: 'Ieri mattina mi sono alzata tardi.',
    },
    {
      zh: '公共汽车已经走了，所以我决定坐电车。',
      pinyin: 'gōnggòng qìchē yǐjīng zǒu le, suǒyǐ wǒ juédìng zuò diànchē.',
      it: 'L’autobus era già partito, così ho deciso di prendere il tram.',
    },
    {
      zh: '突然，一位老人对我说：“姑娘，你的书掉了。”',
      pinyin: 'tūrán, yí wèi lǎorén duì wǒ shuō: “gūniang, nǐ de shū diào le.”',
      it: 'All’improvviso un anziano mi ha detto: «Signorina, le è caduto il libro.»',
      paragraph: true,
    },
    {
      zh: '我谢谢他，然后重新看我的书。',
      pinyin: 'wǒ xièxie tā, ránhòu chóngxīn kàn wǒ de shū.',
      it: 'L’ho ringraziato e ho ripreso a leggere.',
    },
    {
      zh: '结果，我忘记下车了！',
      pinyin: 'jiéguǒ, wǒ wàngjì xià chē le!',
      it: 'Risultato: mi sono dimenticata di scendere!',
    },
  ],
  glossary: [{ zh: '电车', pinyin: 'diànchē', it: 'tram' }],
  words: ['忘记', '重新'],
  questions: [
    {
      type: 'choice',
      id: 'q1',
      it: 'Perché la protagonista prende il tram?',
      options: ['Costa meno', 'Ha perso l’autobus', 'Glielo consiglia un anziano'],
      answer: 'Ha perso l’autobus',
      explanation: '已经走了: era già partito.',
    },
    {
      type: 'trueFalse',
      id: 'q2',
      it: 'Alla fine arriva puntuale.',
      answer: false,
      reason: 'Si dimentica di scendere: 我忘记下车了.',
      explanation: '结果 introduce l’esito, qui inatteso.',
    },
  ],
});

export const risposta = (...activities: unknown[]) =>
  `Ecco il materiale:\n\`\`\`json\n${JSON.stringify(
    { schema: 'hanzi-studio/import@2', ai: 'Muse', activities },
    null,
    2,
  )}\n\`\`\``;
