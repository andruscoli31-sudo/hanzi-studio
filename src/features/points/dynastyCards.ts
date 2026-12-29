// Schede storiche delle dinastie: date, testo breve, parole chiave, datazioni discusse e fonti (docs/dinastie.md).
import type { DynastyId } from '../../core/dynasties';
import type { Bilingual } from '../../core/grammar';

export interface DynastyCard {
  years: Bilingual;
  text: Bilingual;
  /** Datazione o interpretazione discussa tra gli storici. */
  debate?: Bilingual;
  terms: { zh: string; pinyin: string; text: Bilingual }[];
  /** Da dove vengono motivo e sagoma del disegno. */
  art: Bilingual;
  sources: { title: string; url: string }[];
}

const wiki = (title: string, page: string) => ({
  title: `Wikipedia, ${title}`,
  url: `https://en.wikipedia.org/wiki/${page}`,
});

export const DYNASTY_CARDS: Record<DynastyId, DynastyCard> = {
  shang: {
    years: { it: 'circa 1600–1046 a.C.', en: 'c. 1600–1046 BCE' },
    text: {
      it: 'È la prima dinastia cinese confermata da documenti scritti dell’epoca: le iscrizioni oracolari su ossa e gusci di tartaruga, la forma più antica di scrittura cinese che conosciamo.\nL’ultima capitale, Yīn (vicino all’odierna Anyang), ha restituito anche migliaia di bronzi rituali.',
      en: 'The earliest Chinese dynasty confirmed by writing of its own time: oracle inscriptions on bones and turtle shells, the oldest known form of Chinese writing.\nIts last capital, Yīn (near present-day Anyang), has also yielded thousands of ritual bronzes.',
    },
    debate: {
      it: 'L’inizio, intorno al 1600 a.C., è una stima. La fine nel 1046 a.C. è la data proposta dal Progetto cronologico Xia-Shang-Zhou; altri studiosi ne indicano di diverse, per esempio il 1045.',
      en: 'The start, around 1600 BCE, is an estimate. The end in 1046 BCE is the date proposed by the Xia–Shang–Zhou Chronology Project; other scholars prefer different years, such as 1045.',
    },
    terms: [
      {
        zh: '甲骨文',
        pinyin: 'jiǎgǔwén',
        text: {
          it: 'Iscrizioni su gusci e ossa usate per la divinazione.',
          en: 'Inscriptions on shells and bones used for divination.',
        },
      },
      {
        zh: '青铜器',
        pinyin: 'qīngtóngqì',
        text: {
          it: 'Bronzi, soprattutto recipienti per i riti agli antenati.',
          en: 'Bronzes, mostly vessels for ancestral rites.',
        },
      },
    ],
    art: {
      it: 'Nel disegno: un 鼎 (dǐng) rettangolare e il motivo a spirali quadrate 雷纹 (léiwén) dei bronzi.',
      en: 'In the drawing: a rectangular 鼎 (dǐng) and the square-spiral 雷纹 (léiwén) pattern of the bronzes.',
    },
    sources: [
      wiki('Shang dynasty', 'Shang_dynasty'),
      wiki('Oracle bone script', 'Oracle_bone_script'),
      wiki(
        'Xia–Shang–Zhou Chronology Project',
        'Xia%E2%80%93Shang%E2%80%93Zhou_Chronology_Project',
      ),
    ],
  },
  zhou: {
    years: { it: '1046–256 a.C.', en: '1046–256 BCE' },
    text: {
      it: 'La dinastia più lunga. I Zhou sconfissero gli Shang e giustificarono la conquista con il Mandato del Cielo, un’idea che accompagnerà tutta la storia imperiale.\nDopo lo spostamento della capitale a est, nel 770 a.C., il potere del re si ridusse: seguirono i periodi delle Primavere e Autunni e degli Stati Combattenti, l’epoca di Confucio.',
      en: 'The longest dynasty. The Zhou defeated the Shang and justified their conquest with the Mandate of Heaven, an idea that would run through all of imperial history.\nAfter the capital moved east in 770 BCE the king’s power shrank: the Spring and Autumn and Warring States periods followed, the age of Confucius.',
    },
    debate: {
      it: 'L’anno della vittoria sugli Shang (battaglia di Muye) è discusso: il 1046 a.C. è la proposta più diffusa. Gli Stati Combattenti proseguirono fino al 221 a.C., dopo la fine della casa Zhou.',
      en: 'The year of the victory over the Shang (battle of Muye) is debated: 1046 BCE is the most common proposal. The Warring States went on until 221 BCE, after the house of Zhou had ended.',
    },
    terms: [
      {
        zh: '天命',
        pinyin: 'tiānmìng',
        text: {
          it: 'Mandato del Cielo: il diritto di governare, che si può perdere.',
          en: 'Mandate of Heaven: the right to rule, which can be lost.',
        },
      },
      {
        zh: '编钟',
        pinyin: 'biānzhōng',
        text: {
          it: 'Serie di campane di bronzo accordate, per la musica rituale.',
          en: 'Sets of tuned bronze bells for ritual music.',
        },
      },
    ],
    art: {
      it: 'Nel disegno: una campana 甬钟 (yǒngzhōng) e la fascia a onde dei bronzi Zhou occidentali.',
      en: 'In the drawing: a 甬钟 (yǒngzhōng) bell and the wave band of Western Zhou bronzes.',
    },
    sources: [
      wiki('Zhou dynasty', 'Zhou_dynasty'),
      wiki('Mandate of Heaven', 'Mandate_of_Heaven'),
      wiki('Battle of Muye', 'Battle_of_Muye'),
    ],
  },
  qin: {
    years: { it: '221–206 a.C.', en: '221–206 BCE' },
    text: {
      it: 'Nel 221 a.C. il re di Qin completò l’unificazione e prese un titolo nuovo: Shǐ Huángdì, Primo Imperatore. Scrittura, pesi, misure e moneta furono uniformati in tutto l’impero.\nDurò appena una quindicina d’anni, ma il modello dell’impero unito rimase.',
      en: 'In 221 BCE the king of Qin completed unification and took a new title: Shǐ Huángdì, First Emperor. Writing, weights, measures and coinage were standardised across the empire.\nIt lasted only about fifteen years, but the model of a unified empire remained.',
    },
    debate: {
      it: 'La fine si trova indicata nel 207 o nel 206 a.C., secondo l’evento che si prende come limite.',
      en: 'The end is given as 207 or 206 BCE, depending on which event is taken as the limit.',
    },
    terms: [
      {
        zh: '小篆',
        pinyin: 'xiǎozhuàn',
        text: {
          it: 'Piccolo sigillo: la scrittura ufficiale unificata.',
          en: 'Small seal script: the unified official script.',
        },
      },
      {
        zh: '兵马俑',
        pinyin: 'bīngmǎyǒng',
        text: {
          it: 'L’esercito di terracotta accanto alla tomba del Primo Imperatore.',
          en: 'The terracotta army beside the First Emperor’s tomb.',
        },
      },
    ],
    art: {
      it: 'Nel disegno: un guerriero di terracotta e le lamelle della sua armatura.',
      en: 'In the drawing: a terracotta warrior and the plates of his armour.',
    },
    sources: [
      wiki('Qin dynasty', 'Qin_dynasty'),
      wiki('Terracotta Army', 'Terracotta_Army'),
      {
        title: 'The Met, Qin Dynasty',
        url: 'https://www.metmuseum.org/essays/qin-dynasty-221-206-b-c',
      },
    ],
  },
  han: {
    years: { it: '202 a.C.–220 d.C.', en: '202 BCE–220 CE' },
    text: {
      it: 'Quattro secoli che hanno dato il nome alla lingua e ai caratteri: 汉语 (Hànyǔ) e 汉字 (Hànzì). Le ambascerie di Zhāng Qiān verso occidente aprirono i contatti lungo quella che oggi chiamiamo Via della Seta.\nSīmǎ Qiān scrisse le Memorie storiche e, nel 105 d.C., Cài Lún presentò a corte un metodo migliorato per fare la carta.',
      en: 'Four centuries that gave their name to the language and its characters: 汉语 (Hànyǔ) and 汉字 (Hànzì). Zhāng Qiān’s embassies to the west opened contacts along what we now call the Silk Road.\nSīmǎ Qiān wrote the Records of the Grand Historian and, in 105 CE, Cài Lún presented the court with an improved way of making paper.',
    },
    debate: {
      it: 'Alcuni fanno partire gli Han dal 206 a.C., quando Liú Bāng divenne re di Han; nel 202 a.C. fu proclamato imperatore. Dal 9 al 23 d.C. governò Wáng Mǎng con la dinastia Xin. Quanto alla carta, gli scavi ne hanno trovata di più antica di Cài Lún.',
      en: 'Some date the Han from 206 BCE, when Liú Bāng became king of Han; he was proclaimed emperor in 202 BCE. From 9 to 23 CE Wáng Mǎng ruled as the Xin dynasty. As for paper, excavations have found some older than Cài Lún.',
    },
    terms: [
      {
        zh: '史记',
        pinyin: 'Shǐjì',
        text: {
          it: 'Memorie storiche di Sīmǎ Qiān, modello delle storie dinastiche.',
          en: 'Sīmǎ Qiān’s Records, the model for later dynastic histories.',
        },
      },
      {
        zh: '丝绸之路',
        pinyin: 'Sīchóu zhī lù',
        text: {
          it: 'Via della Seta: un nome nato nell’Ottocento.',
          en: 'Silk Road: a name coined in the nineteenth century.',
        },
      },
    ],
    art: {
      it: 'Nel disegno: uno specchio di bronzo 规矩镜 (guījǔjìng) e le nuvole a volute delle lacche.',
      en: 'In the drawing: a 规矩镜 (guījǔjìng) bronze mirror and the scrolling clouds of lacquerware.',
    },
    sources: [
      wiki('Han dynasty', 'Han_dynasty'),
      wiki('Cai Lun', 'Cai_Lun'),
      {
        title: 'The Met, Han Dynasty',
        url: 'https://www.metmuseum.org/essays/han-dynasty-206-b-c-220-a-d',
      },
    ],
  },
  sui: {
    years: { it: '581–618', en: '581–618' },
    text: {
      it: 'Nel 589 i Sui riunirono la Cina dopo quasi tre secoli di divisione tra nord e sud. In pochi decenni collegarono i fiumi con il Grande Canale e posero le basi degli esami imperiali.\nLe grandi opere e le campagne militari contro Goguryeo logorarono la dinastia, che cadde presto.',
      en: 'In 589 the Sui reunified China after almost three centuries of division between north and south. Within a few decades they linked the rivers with the Grand Canal and laid the ground for the imperial examinations.\nVast public works and the campaigns against Goguryeo wore the dynasty out, and it soon fell.',
    },
    debate: {
      it: 'L’inizio degli esami imperiali si trova indicato nel 605 o nel 607: il sistema prese forma piena solo più tardi.',
      en: 'The start of the imperial examinations is given as 605 or 607: the system took full shape only later.',
    },
    terms: [
      {
        zh: '大运河',
        pinyin: 'Dà Yùnhé',
        text: {
          it: 'Il Grande Canale, tra il nord e il basso Yangzi.',
          en: 'The Grand Canal, between the north and the lower Yangzi.',
        },
      },
      {
        zh: '科举',
        pinyin: 'kējǔ',
        text: {
          it: 'Gli esami per scegliere i funzionari, aboliti nel 1905.',
          en: 'The examinations for choosing officials, abolished in 1905.',
        },
      },
    ],
    art: {
      it: 'Nel disegno: il ponte di Zhàozhōu, ad arco ribassato, e le correnti del canale.',
      en: 'In the drawing: the Zhàozhōu bridge, with its shallow arch, and the currents of the canal.',
    },
    sources: [
      wiki('Sui dynasty', 'Sui_dynasty'),
      wiki('Anji Bridge', 'Anji_Bridge'),
      wiki('Imperial examination', 'Imperial_examination'),
      {
        title: 'The Met, China 500–1000',
        url: 'https://www.metmuseum.org/toah/ht/06/eac',
      },
    ],
  },
  tang: {
    years: { it: '618–907', en: '618–907' },
    text: {
      it: 'La capitale, Cháng’ān, era una delle città più popolose del mondo, con mercanti, monaci e studenti da tutta l’Asia. È l’età d’oro della poesia: la raccolta completa ne conserva circa 49.000.\nWǔ Zétiān fu l’unica donna a regnare con il titolo di imperatore. La ribellione di Ān Lùshān (755–763) segnò la svolta verso il declino.',
      en: 'The capital, Cháng’ān, was one of the most populous cities in the world, with merchants, monks and students from all over Asia. It was the golden age of poetry: the complete collection preserves some 49,000 poems.\nWǔ Zétiān was the only woman to reign with the title of emperor. The rebellion of Ān Lùshān (755–763) marked the turn towards decline.',
    },
    debate: {
      it: 'Dal 690 al 705 Wǔ Zétiān proclamò una propria dinastia, chiamata Zhou: di solito quegli anni si contano lo stesso nei Tang.',
      en: 'From 690 to 705 Wǔ Zétiān proclaimed a dynasty of her own, called Zhou: those years are usually still counted within the Tang.',
    },
    terms: [
      {
        zh: '唐诗',
        pinyin: 'Tángshī',
        text: { it: 'La poesia dei Tang.', en: 'Tang poetry.' },
      },
      {
        zh: '长安',
        pinyin: 'Cháng’ān',
        text: {
          it: 'La capitale, oggi Xi’an.',
          en: 'The capital, present-day Xi’an.',
        },
      },
    ],
    art: {
      it: 'Nel disegno: la pagoda 大雁塔 (Dàyàn tǎ) e il fiore composito 宝相花 (bǎoxiànghuā) di sete e piastrelle.',
      en: 'In the drawing: the 大雁塔 (Dàyàn tǎ) pagoda and the composite flower 宝相花 (bǎoxiànghuā) of silks and tiles.',
    },
    sources: [
      wiki('Tang dynasty', 'Tang_dynasty'),
      wiki('Giant Wild Goose Pagoda', 'Giant_Wild_Goose_Pagoda'),
      wiki('Complete Tang Poems', 'Complete_Tang_Poems'),
    ],
  },
  song: {
    years: { it: '960–1279', en: '960–1279' },
    text: {
      it: 'Città ricche, commerci sul mare e libri a stampa. Nel Sichuan circolò la prima carta moneta della storia, emessa dallo Stato dal 1024; intorno al 1040 Bì Shēng sperimentò i caratteri mobili.\nNel 1127 il nord passò ai Jīn e la corte si trasferì a sud, a Lín’ān, l’odierna Hangzhou.',
      en: 'Rich cities, sea trade and printed books. In Sichuan the first paper money in history circulated, issued by the state from 1024; around 1040 Bì Shēng experimented with movable type.\nIn 1127 the north fell to the Jīn and the court moved south, to Lín’ān, today’s Hangzhou.',
    },
    terms: [
      {
        zh: '交子',
        pinyin: 'jiāozǐ',
        text: { it: 'La prima carta moneta.', en: 'The first paper money.' },
      },
      {
        zh: '活字印刷',
        pinyin: 'huózì yìnshuā',
        text: { it: 'Stampa a caratteri mobili.', en: 'Movable-type printing.' },
      },
    ],
    art: {
      it: 'Nel disegno: un vaso 梅瓶 (méipíng) color celadon e le crepe sottili dello smalto, 开片 (kāipiàn).',
      en: 'In the drawing: a celadon 梅瓶 (méipíng) vase and the fine cracks of the glaze, 开片 (kāipiàn).',
    },
    sources: [
      wiki('Song dynasty', 'Song_dynasty'),
      wiki('Jiaozi', 'Jiaozi_(currency)'),
      wiki('Bi Sheng', 'Bi_Sheng'),
    ],
  },
  yuan: {
    years: { it: '1271–1368', en: '1271–1368' },
    text: {
      it: 'Kubilai, nipote di Gengis Khan, proclamò la dinastia nel 1271 e nel 1279 completò la conquista dei Song: per la prima volta tutta la Cina era governata da una dinastia non cinese. La capitale era Dàdū, l’odierna Pechino.\nFiorirono il teatro in versi e la porcellana bianca e blu.',
      en: 'Kublai, grandson of Genghis Khan, proclaimed the dynasty in 1271 and in 1279 completed the conquest of the Song: for the first time all of China was ruled by a non-Han dynasty. The capital was Dàdū, today’s Beijing.\nVerse drama and blue-and-white porcelain flourished.',
    },
    debate: {
      it: 'Si trovano anche il 1260 (Kubilai gran khan) o il 1279 (fine dei Song) come anno d’inizio. Per questo le date degli Yuan e dei Song si sovrappongono.',
      en: 'You may also find 1260 (Kublai as great khan) or 1279 (end of the Song) as the starting year. That is why Yuan and Song dates overlap.',
    },
    terms: [
      {
        zh: '杂剧',
        pinyin: 'zájù',
        text: {
          it: 'Teatro Yuan in quattro atti, con canto e recitazione.',
          en: 'Yuan drama in four acts, sung and spoken.',
        },
      },
      {
        zh: '青花瓷',
        pinyin: 'qīnghuācí',
        text: {
          it: 'Porcellana bianca dipinta con il blu di cobalto.',
          en: 'White porcelain painted in cobalt blue.',
        },
      },
    ],
    art: {
      it: 'Nel disegno: lo stupa bianco 白塔 (Báitǎ) di Pechino e un tralcio di loto da porcellana.',
      en: 'In the drawing: Beijing’s white stupa 白塔 (Báitǎ) and a lotus scroll from porcelain.',
    },
    sources: [
      wiki('Yuan dynasty', 'Yuan_dynasty'),
      wiki('Miaoying Temple', 'Miaoying_Temple'),
    ],
  },
  ming: {
    years: { it: '1368–1644', en: '1368–1644' },
    text: {
      it: 'Zhū Yuánzhāng, nato in una famiglia contadina povera, fondò la dinastia. Il suo quarto figlio, l’imperatore Yǒnglè, spostò la capitale a Pechino e fece costruire la Città Proibita (1406–1420).\nTra il 1405 e il 1433 Zhèng Hé guidò sette spedizioni navali fino all’Africa orientale.',
      en: 'Zhū Yuánzhāng, born into a poor peasant family, founded the dynasty. His fourth son, the Yǒnglè emperor, moved the capital to Beijing and had the Forbidden City built (1406–1420).\nBetween 1405 and 1433 Zhèng Hé led seven naval expeditions as far as East Africa.',
    },
    terms: [
      {
        zh: '故宫',
        pinyin: 'Gùgōng',
        text: {
          it: 'L’antico palazzo: il nome di oggi della Città Proibita.',
          en: 'The former palace: today’s name for the Forbidden City.',
        },
      },
      {
        zh: '郑和下西洋',
        pinyin: 'Zhèng Hé xià Xīyáng',
        text: {
          it: 'I viaggi di Zhèng Hé nell’Oceano Indiano.',
          en: 'Zhèng Hé’s voyages across the Indian Ocean.',
        },
      },
    ],
    art: {
      it: 'Nel disegno: una porta di palazzo a doppio tetto e il motivo a monete intrecciate 古钱纹 (gǔqiánwén).',
      en: 'In the drawing: a palace gate with a double roof and the interlocking-coin pattern 古钱纹 (gǔqiánwén).',
    },
    sources: [
      wiki('Ming dynasty', 'Ming_dynasty'),
      wiki('Forbidden City', 'Forbidden_City'),
      wiki('Ming treasure voyages', 'Ming_treasure_voyages'),
      {
        title: 'National Geographic, Zheng He',
        url: 'https://www.nationalgeographic.com/history/history-magazine/article/china-zheng-he-naval-explorer-sailed-treasure-fleet-east-africa',
      },
    ],
  },
  qing: {
    years: { it: '1644–1912', en: '1644–1912' },
    text: {
      it: 'L’ultima dinastia, fondata dai Mancesi. Sotto Kāngxī, Yōngzhèng e Qiánlóng l’impero raggiunse la massima estensione; il dizionario voluto da Kāngxī, del 1716, raccoglie più di 47.000 caratteri.\nNell’Ottocento arrivarono le guerre dell’oppio e la rivolta dei Taiping. L’ultimo imperatore, Pǔyí, abdicò il 12 febbraio 1912.',
      en: 'The last dynasty, founded by the Manchus. Under Kāngxī, Yōngzhèng and Qiánlóng the empire reached its greatest extent; the dictionary commissioned by Kāngxī, finished in 1716, holds over 47,000 characters.\nThe nineteenth century brought the Opium Wars and the Taiping rebellion. The last emperor, Pǔyí, abdicated on 12 February 1912.',
    },
    debate: {
      it: 'Il nome Qing fu proclamato nel 1636, in Manciuria; il 1644 è l’anno della presa di Pechino.',
      en: 'The name Qing was proclaimed in 1636, in Manchuria; 1644 is the year Beijing was taken.',
    },
    terms: [
      {
        zh: '康熙字典',
        pinyin: 'Kāngxī zìdiǎn',
        text: {
          it: 'Il dizionario che fissò l’ordine dei 214 radicali.',
          en: 'The dictionary that settled the order of the 214 radicals.',
        },
      },
      {
        zh: '红楼梦',
        pinyin: 'Hónglóu mèng',
        text: {
          it: 'Il sogno della camera rossa, romanzo di Cáo Xuěqín.',
          en: 'Dream of the Red Chamber, a novel by Cáo Xuěqín.',
        },
      },
    ],
    art: {
      it: 'Nel disegno: la sala 祈年殿 (Qíniándiàn), ricostruita sotto i Qing dopo l’incendio del 1889, e le onde degli abiti di corte.',
      en: 'In the drawing: the 祈年殿 (Qíniándiàn) hall, rebuilt under the Qing after the 1889 fire, and the waves of court robes.',
    },
    sources: [
      wiki('Qing dynasty', 'Qing_dynasty'),
      wiki('Kangxi Dictionary', 'Kangxi_Dictionary'),
      wiki('Temple of Heaven', 'Temple_of_Heaven'),
    ],
  },
};
