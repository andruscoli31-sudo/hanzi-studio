// Base di relazioni fornita con l'app: coppie di parole comuni scritte per il progetto, da controllare su un dizionario prima di fidarsene.
import type { SeedPair } from './relationSeed';

/**
 * Origine: scritte per Hanzi Studio dall'assistente, non estratte da una fonte esterna.
 * Non sono verificate su un dizionario: ogni coppia va letta e corretta da chi studia.
 * Le coppie entrano solo se entrambe le parole sono già nell'archivio (vedi planSeedImport).
 */
export const SEED_SOURCE = 'base-curata-da-verificare';

export const SEED_RELATIONS: SeedPair[] = [
  // Contrari
  { from: '大', to: '小', kind: 'antonym' },
  { from: '好', to: '坏', kind: 'antonym' },
  { from: '快', to: '慢', kind: 'antonym' },
  { from: '高', to: '矮', kind: 'antonym' },
  { from: '多', to: '少', kind: 'antonym' },
  { from: '长', to: '短', kind: 'antonym' },
  { from: '新', to: '旧', kind: 'antonym' },
  { from: '热', to: '冷', kind: 'antonym' },
  { from: '开', to: '关', kind: 'antonym' },
  { from: '上', to: '下', kind: 'antonym' },
  { from: '进', to: '出', kind: 'antonym' },
  { from: '来', to: '去', kind: 'antonym' },
  { from: '买', to: '卖', kind: 'antonym' },
  { from: '贵', to: '便宜', kind: 'antonym' },
  { from: '远', to: '近', kind: 'antonym' },
  { from: '早', to: '晚', kind: 'antonym' },
  { from: '难', to: '容易', kind: 'antonym' },
  { from: '男', to: '女', kind: 'antonym' },
  { from: '前', to: '后', kind: 'antonym' },
  { from: '左', to: '右', kind: 'antonym' },
  { from: '内', to: '外', kind: 'antonym' },
  { from: '黑', to: '白', kind: 'antonym' },
  { from: '干净', to: '脏', kind: 'antonym' },
  { from: '忙', to: '闲', kind: 'antonym' },
  { from: '胖', to: '瘦', kind: 'antonym' },
  // Sinonimi
  { from: '高兴', to: '快乐', kind: 'synonym' },
  { from: '漂亮', to: '美丽', kind: 'synonym' },
  { from: '开始', to: '起始', kind: 'synonym' },
  { from: '喜欢', to: '爱', kind: 'synonym' },
  { from: '困难', to: '难', kind: 'synonym' },
  { from: '说', to: '讲', kind: 'synonym' },
  // Derivati (la parola nuova è costruita sulla base)
  { from: '学', to: '学生', kind: 'derived' },
  { from: '电', to: '电话', kind: 'derived' },
  { from: '电', to: '电脑', kind: 'derived' },
  { from: '火', to: '火车', kind: 'derived' },
  { from: '手', to: '手机', kind: 'derived' },
  { from: '书', to: '书店', kind: 'derived' },
  { from: '茶', to: '茶馆', kind: 'derived' },
  // Parole facili da confondere (grafia simile)
  { from: '人', to: '入', kind: 'confusable' },
  { from: '已', to: '己', kind: 'confusable' },
  { from: '未', to: '末', kind: 'confusable' },
  { from: '千', to: '干', kind: 'confusable' },
];
