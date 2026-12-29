// Stesura del resoconto per il tutor: Markdown leggibile con in fondo lo stesso contenuto in JSON. Sempre in italiano: è un documento, non l'interfaccia.
import { GRAMMAR_ERROR_CATEGORIES } from './grammar';
import { MASTERY_BANDS, REPORT_MIN_SAMPLE, STABILITY_BANDS } from './dailyReport';
import type {
  Confusion,
  ReportActivity,
  WordRef,
  AudioSourceCounts,
  DailyReport,
  ErrorCounts,
  LevelSnapshot,
  OutcomeStats,
  ReportLevel,
  WindowStats,
} from './dailyReport';
import type { ActivityKind, SelfGrade } from './activities';
import type { PointKey } from './points';
import { COMPETENCIES } from './model';
import type { Competency } from './model';

const COMPETENCY: Record<Competency, string> = {
  recognition: 'Riconoscimento',
  recall: 'Recupero',
  listening: 'Ascolto',
  pinyin: 'Pinyin',
  cloze: 'Frase con lacuna',
  writing: 'Scrittura a mano',
  production: 'Scrittura (produzione)',
};
const ACTIVITY: Record<ActivityKind, string> = {
  reading: 'testo',
  dialogue: 'dialogo',
  grammar: 'grammatica',
  weakness: 'punti deboli',
};
const SELF_GRADE: Record<SelfGrade, string> = {
  right: 'giusta',
  partly: 'in parte',
  wrong: 'sbagliata',
};
const POINT: Record<PointKey, string> = {
  ...COMPETENCY,
  dictation: 'Dettato',
  matching: 'Giri di accoppiamento',
  grammar: 'Esercizi di grammatica',
  formula: 'Formule grammaticali complete',
  reading: 'Testi e dialoghi',
  repeat: 'Carte ripetute',
  newWord: 'Extra parole nuove',
  longWord: 'Extra parole lunghe',
  hardWord: 'Extra parole difficili',
};
const GRAMMAR_ERROR = {
  order: 'ordine',
  particle: 'particella',
  logic: 'logica',
  classifier: 'classificatore',
} as const;

export const reportFileName = (date: string) => `hanzi-studio-report-${date}.md`;

const levelName = (level: ReportLevel) =>
  level === null ? 'Senza livello / fuori lista' : `HSK ${level}`;
const yesNo = (v: boolean) => (v ? 'sì' : 'no');
/** Un testo dell'archivio non deve rompere le tabelle. */
const cell = (text: string) => text.replace(/\s+/g, ' ').replace(/\|/g, '\\|').trim();

function table(head: string[], rows: (string | number)[][]): string {
  const line = (cells: (string | number)[]) => `| ${cells.join(' | ')} |`;
  return [line(head), line(head.map(() => '---')), ...rows.map(line)].join('\n');
}

const list = (items: string[]) => items.map((i) => `- ${i}`).join('\n');

function duration(ms: number): string {
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`;
}

function instant(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('it-IT', {
    timeZone,
    dateStyle: 'short',
    timeStyle: 'medium',
  }).format(new Date(iso));
}

const OUTCOME_HEAD = [
  'Risposte',
  'Di nuovo (1)',
  'Difficile (2)',
  'Bene (3)',
  'Facile (4)',
  'retention',
  'quality',
];
function outcomeCells(o: OutcomeStats): (string | number)[] {
  const small = o.smallSample && o.answers > 0;
  const shown = (v: number | null) =>
    v === null ? (small ? 'campione piccolo' : '–') : `${v}%${small ? ' *' : ''}`;
  return [
    o.answers,
    o.ratings[1],
    o.ratings[2],
    o.ratings[3],
    o.ratings[4],
    shown(o.retention),
    shown(o.quality),
  ];
}

const sources = (c: AudioSourceCounts) =>
  `audio importato ${c.imported}, registrazione dell’app ${c.recorded}, voce sintetica (TTS) ${c.tts}, fonte sconosciuta ${c.unknown}`;

function windowSection(w: WindowStats): string {
  return [
    `## Ultimi ${w.days} giorni (${w.from} → ${w.to})`,
    list([
      `Giorni attivi: ${w.activeDays} su ${w.days}; serie più lunga nella finestra: ${w.longestStreak} giorni`,
      `Parole nuove introdotte: ${w.newWords} (media ${w.newWordsPerDay} al giorno)`,
      `Minuti di studio (sessioni chiuse): ${w.studyMinutes}; sessioni non chiuse: ${w.openSessions}`,
    ]),
    table(
      ['Competenza', ...OUTCOME_HEAD],
      [
        ['**Tutte**', ...outcomeCells(w.outcomes)],
        ...COMPETENCIES.map((c) => [COMPETENCY[c], ...outcomeCells(w.byCompetency[c])]),
      ],
    ),
    `Percentuali solo con almeno ${REPORT_MIN_SAMPLE} risposte nella riga; altrimenti «campione piccolo».`,
  ].join('\n\n');
}

function levelSection(l: LevelSnapshot): string {
  const cards = l.stability.reduce((a, b) => a + b, 0);
  const out = [`#### ${levelName(l.level)}`];
  if (!cards) return `${out[0]}\n\nNessuna parola introdotta.`;
  out.push(
    table(
      [
        'Competenza',
        'Mai provata',
        'Nuova',
        'In apprendimento',
        'In ripasso',
        'In riapprendimento',
        ...STABILITY_BANDS.map((b) => `${b.replace('>=', '≥').replace('-', '–')} g`),
      ],
      [
        ...l.competencies.map((c) => [
          COMPETENCY[c.competency],
          c.neverTried,
          c.new,
          c.learning,
          c.review,
          c.relearning,
          ...c.stability,
        ]),
        ['**Totale stati**', '', '', '', '', '', ...l.stability],
      ],
    ),
    `Padronanza (parole): ${MASTERY_BANDS.map((b, i) => `${b.replace('-', '–')}%: ${l.mastery[i]}`).join(' · ')} · diamanti: ${l.diamonds}`,
  );
  return out.join('\n\n');
}

function errorRows(e: ErrorCounts): string[] {
  const { writing: w, production: p, listening: a, grammar: g } = e;
  return [
    `${w.wrong} sbagliate su ${w.answers}; tratti: ordine ${w.order}, direzione ${w.direction}, forma ${w.shape}; caratteri non completati ${w.incomplete}`,
    `${p.wrong} sbagliate su ${p.answers}; significato ${p.meaning}, carattere ${p.character}, pinyin ${p.pinyin}, non classificate ${p.unclassified}; da verificare ${p.unverified}`,
    `${a.wrong} sbagliate su ${a.answers}; tono ${a.tone}, sillaba ${a.syllable}, parola ${a.lexical}, vuote ${a.empty}`,
    GRAMMAR_ERROR_CATEGORIES.map((c) => `${GRAMMAR_ERROR[c]} ${g[c]}`).join(', '),
  ];
}

const word = (w: WordRef) =>
  `${cell(w.simplified)} (${[w.pinyin, w.meaning].map(cell).filter(Boolean).join(', ')})`;

const confusionList = (pairs: readonly Confusion[]) =>
  pairs.length
    ? list(pairs.map((p) => `${p.words.map(word).join(' ↔ ')}: ${p.count}`))
    : 'Nessuna.';

/** Risposte ai contenuti dell'AI. Il testo libero va in citazione: non può diventare un titolo o un blocco. */
function activitySection(a: ReportActivity): string {
  const out = [
    `### ${cell(a.title)} (${ACTIVITY[a.kind]}, ${a.completed ? 'completato' : 'non finito'}, ${a.minutes} min)`,
  ];
  if (a.answers.length)
    out.push(
      list(
        a.answers.map((x) => {
          const parts = [
            `${cell(x.question)} — risposta: ${cell(x.given)}, ${x.correct ? 'giusta' : `sbagliata (era: ${cell(x.expected)})`}`,
          ];
          if (x.reason) parts.push(`motivazione: «${cell(x.reason)}»`);
          if (x.selfGrade)
            parts.push(`giudicata dallo studente: ${SELF_GRADE[x.selfGrade]}`);
          return parts.join('; ');
        }),
      ),
    );
  return out.join('\n\n');
}

/** Una riga per sezione: compatto da incollare in chat e ancora ispezionabile. */
export function reportJson(report: DailyReport): string {
  const rows = Object.entries(report).map(
    ([key, value]) => `${JSON.stringify(key)}: ${JSON.stringify(value)}`,
  );
  return `{\n${rows.join(',\n')}\n}`;
}

export function reportMarkdown(r: DailyReport): string {
  const { metadata: m, today: t, extraReview: x, settings: s } = r;
  const tz = m.timeZone;
  const parts = [
    `# Hanzi Studio — resoconto del ${m.date}`,
    '## Metadati',
    list([
      `schemaVersion: ${r.schemaVersion}`,
      `Data del resoconto: ${m.date}`,
      `Fuso orario: ${tz} (giorni da mezzanotte a mezzanotte)`,
      `Generato: ${instant(m.generatedAt, tz)} (${m.generatedAt})`,
      `Versione dell’app: ${m.app.version}, commit ${m.app.commit}`,
      `Periodo coperto: ${m.period.from} → ${m.period.to}`,
      `Scadenze, istantanea e punti deboli: stato attuale al momento della generazione`,
      `Lista HSK: ${m.hskList} La copertura qui sotto non equivale alla prontezza d’esame sul syllabus ufficiale.`,
      '**retention** = risposte con voto ≥ 2 ÷ totale (ricordato, anche con difficoltà); **quality** = voto ≥ 3 ÷ totale (ricordato bene)',
      'Il ripasso infinito è escluso da tutto, tranne che dalla sua sezione',
    ]),
    '### Avvertenze sulla qualità dei dati',
    m.warnings.length ? list(m.warnings.map((w) => w.message)) : 'Nessuna.',

    ...(r.note
      ? [
          '## Nota dello studente',
          r.note
            .split('\n')
            .map((line) => `> ${line.trim()}`)
            .join('\n'),
        ]
      : []),
    '## Oggi',
    '### Sessioni e tempo',
    list([
      `Sessioni: ${t.sessions.sessions}; passaggi pianificati: ${t.sessions.plannedCards}; risposte completate: ${t.sessions.completedCards} (un giro di accoppiamento è un passaggio e vale più risposte)`,
      `Minuti di studio (sessioni chiuse): ${t.sessions.studyMinutes}`,
      `Sessioni non chiuse: ${t.sessions.openSessions} (tempo non contato)`,
      `Tempo di risposta: totale ${duration(t.responseTime.totalMs)}, mediano ${t.responseTime.medianMs === null ? '–' : duration(t.responseTime.medianMs)}, su ${t.responseTime.measured} misure`,
    ]),
    '### Parole nuove',
    `Introdotte: ${t.newWords.total}${
      t.newWords.byLevel.length
        ? ` (${t.newWords.byLevel.map((l) => `${levelName(l.level)}: ${l.count}`).join(', ')})`
        : ''
    }`,
    '### Ripassi',
    `Risposte: ${t.outcomes.answers}; lemmi distinti: ${t.outcomes.words}; dimenticanze («Di nuovo»): ${t.forgotten.total}`,
    table(
      ['Gruppo', ...OUTCOME_HEAD],
      [
        ['**Tutte**', ...outcomeCells(t.outcomes)],
        ...COMPETENCIES.map((c) => [COMPETENCY[c], ...outcomeCells(t.byCompetency[c])]),
        ...t.byLevel.map((l) => [levelName(l.level), ...outcomeCells(l.outcomes)]),
      ],
    ),
    `\\* meno di ${REPORT_MIN_SAMPLE} risposte: percentuale solo indicativa. Le dimenticanze per competenza sono nella colonna «Di nuovo (1)».`,
    '### Parole sbagliate',
    t.wrongWords.length
      ? table(
          ['Parola', 'Livello', 'Volte', 'Competenze'],
          t.wrongWords.map((w) => [
            word(w),
            levelName(w.level),
            w.times,
            w.competencies.map((c) => COMPETENCY[c]).join(', '),
          ]),
        )
      : 'Nessuna.',
    '### Scadenze (carte = parola × competenza)',
    list([
      `Scadute adesso: ${t.due.now}, di cui non proponibili ora: ${t.due.nowNotSchedulable}`,
      `Scadute da più di 7 giorni: ${t.due.overdueMoreThan7Days}`,
      `In scadenza entro fine giornata: ${t.due.laterToday}`,
    ]),
    table(
      t.due.next7Days.map((d) => d.date),
      [t.due.next7Days.map((d) => d.count)],
    ),
    '### Ascolto per fonte',
    `Risposte: ${sources(t.listeningBySource)}. Un audio importato ha la precedenza; senza, l’esercizio usa la voce sintetica del dispositivo, più facile da riconoscere di una voce reale.`,
    '### Ripasso infinito (escluso dalle metriche)',
    list([
      `Risposte oggi: ${x.today.answers} (voti 1/2/3/4: ${x.today.ratings[1]}/${x.today.ratings[2]}/${x.today.ratings[3]}/${x.today.ratings[4]}); minuti: ${x.today.studyMinutes}`,
      `Ultimi 7 giorni: ${x.last7}; ultimi 30 giorni: ${x.last30}`,
      `Ascolto: ${sources(x.today.listeningBySource)}`,
      `Aggiorna gli stati di ripasso: ${yesNo(x.updatesState)}`,
    ]),

    ...(r.aiActivities
      ? [
          '## Contenuti preparati dall’AI (risposte)',
          'La motivazione è corretta dallo studente stesso con la soluzione davanti. Queste risposte non cambiano le date di ripasso.',
          ...(r.aiActivities.length
            ? r.aiActivities.map(activitySection)
            : ['Nessun contenuto svolto.']),
        ]
      : []),
    ...(r.points
      ? [
          '## Punti',
          `Totale: ${r.points.total}${r.points.goal === null ? '' : `; obiettivo: ${r.points.goal}`}. Misurano l’attività svolta, non la padronanza.`,
          ...(r.points.rows.length
            ? [
                list(
                  r.points.rows.map((x) => `${POINT[x.key]}: ${x.points} (${x.count})`),
                ),
              ]
            : []),
        ]
      : []),

    `Serie attuale di giorni consecutivi: **${r.currentStreak}** (solo ripasso regolare; se oggi non hai ancora studiato si conta da ieri).`,
    windowSection(r.last7),
    windowSection(r.last30),

    '## Istantanea cumulativa (stato attuale)',
    '### Copertura della lista HSK dell’app',
    table(
      [
        'Livello',
        'Parole nella lista',
        'Introdotte',
        'Non introdotte',
        'di cui già in archivio',
        'Introdotte fuori lista',
      ],
      r.snapshot.levels.map((l) => [
        levelName(l.level),
        l.listWords ?? '–',
        l.listWords === null ? '–' : l.introduced,
        l.notIntroduced ?? '–',
        l.listWords === null ? '–' : l.notIntroducedInArchive,
        l.introducedOffList,
      ]),
    ),
    '### Stati e stabilità per livello',
    'Parole introdotte per stato FSRS, e stati per fascia di stabilità in giorni (g).',
    ...r.snapshot.levels.map(levelSection),

    '## Punti deboli',
    r.weakWords.length
      ? table(
          [
            'Parola',
            'Pinyin',
            'Significato',
            'Livello',
            'Competenza debole',
            'Lapse',
            '«Di nuovo» 30 g',
            'Stabilità (g)',
            'Scadenza',
          ],
          r.weakWords.map((w) => [
            cell(w.simplified),
            cell(w.pinyin),
            cell(w.meaning),
            levelName(w.level),
            COMPETENCY[w.weakCompetency],
            w.lapses,
            w.again30,
            w.stabilityDays,
            w.due,
          ]),
        )
      : 'Nessuna parola con dimenticanze recenti o lapse.',
    '### Parole confuse tra loro',
    'Oggi:',
    confusionList(r.confusions.today),
    'Ultimi 30 giorni:',
    confusionList(r.confusions.last30),
    '### Errori per tipo',
    (() => {
      const now = errorRows(r.errorsByType.today);
      const month = errorRows(r.errorsByType.last30);
      return table(
        ['Tipo', 'Oggi', 'Ultimi 30 giorni'],
        ['Scrittura a mano', 'Produzione', 'Ascolto', 'Grammatica'].map((name, i) => [
          name,
          now[i],
          month[i],
        ]),
      );
    })(),

    '## Grammatica (oggi)',
    'Avvertenza: le schede segnate toVerify, comprese le 12 iniziali, non sono state verificate su una fonte. Non vanno trattate come fonte autorevole.',
    t.grammar.structures.length
      ? table(
          ['Struttura', 'Livello', 'Verifica', 'Risposte', 'Errori', 'Tipi di errore'],
          t.grammar.structures.map((g) => [
            cell(g.title),
            g.level === null ? '–' : `HSK ${g.level}`,
            g.verified ? 'verified' : 'toVerify',
            g.answers,
            g.errors,
            GRAMMAR_ERROR_CATEGORIES.filter((c) => g.errorCategories[c])
              .map((c) => `${GRAMMAR_ERROR[c]} ${g.errorCategories[c]}`)
              .join(', ') || '–',
          ]),
        )
      : 'Nessuna struttura esercitata.',

    '## Impostazioni rilevanti',
    list([
      `newCardsPerDay: ${s.newCardsPerDay}`,
      `Minuti per sessione: ${s.sessionMinutes}`,
      `Competenze attive: ${s.competencies.map((c) => COMPETENCY[c]).join(', ')}`,
      `Accoppiamenti nel ripasso: ${yesNo(s.matching)}`,
      `Ripasso infinito: fino a ${s.extraPerDay} al giorno; aggiorna gli stati: ${yesNo(s.extraUpdatesState)}`,
      `Obiettivo di scrittura: ${s.writingGoalPerDay} al giorno`,
      `Introduzione automatica HSK: ${s.hskAuto.enabled ? 'attiva' : 'spenta'}; aggiunge ${s.hskAuto.batch} parole quando le nuove in attesa sono meno di ${s.hskAuto.threshold}`,
      `Livello obiettivo: non esiste nell’app, che segue l’ordine della lista; prossime parole da aggiungere: ${s.hskAuto.nextWordsLevel === null ? 'nessuna' : levelName(s.hskAuto.nextWordsLevel)}`,
      `Parole in archivio mai studiate: ${s.newWordsWaiting}`,
    ]),
    `Sincronizzazione: ${r.sync.active ? 'attiva' : 'non attiva'} (${r.sync.phase}); ultima riuscita: ${r.sync.lastAt ? instant(r.sync.lastAt, tz) : 'mai'}.`,

    '## Dati strutturati (JSON)',
    `\`\`\`json\n${reportJson(r)}\n\`\`\``,
  ];
  return `${parts.join('\n\n')}\n`;
}
