// Servizio del ponte con Interactive Hanzi: legge gli arrivi, scrive le risposte e tiene aggiornata la fotografia dei lemmi per i testi.
import {
  contextsOf,
  dayActivity,
  lemmaFromArrival,
  matchLemma,
  projectLemmas,
  proposeEdit,
} from '../core/bridge';
import type { ArrivalEdit } from '../core/bridge';
import type { Lemma } from '../core/model';
import { raggruppa, ultimeRicevute } from '../ponte/contratto';
import type { Arrivo, GruppoArrivi, Vetrina } from '../ponte/contratto';
import { giornoLocale, Ponte } from '../ponte/deposito';
import type { ArchiveRepository, ArrivalDecision } from './repository';

const PROJECT_DELAY_MS = 600;

/** Un gruppo da decidere, con il lemma di Studio a cui corrisponde e le parole di Studio contenute nella frase. */
export interface PendingArrival {
  group: GruppoArrivi;
  match: Lemma | null;
  inSentence: Lemma[];
  proposal: ArrivalEdit;
}

export class BridgeService {
  readonly ponte: Ponte;
  private stops: (() => void)[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly repo: ArchiveRepository,
    ponte = new Ponte(),
  ) {
    this.ponte = ponte;
  }

  start(): void {
    this.stop();
    this.stops.push(this.repo.subscribe(() => this.schedule()));
    this.schedule(0);
  }

  stop(): void {
    this.stops.forEach((f) => f());
    this.stops = [];
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  /** Avvisa quando cambia qualcosa nel ponte, da questa app o da Interactive. */
  subscribe(listener: () => void): () => void {
    return this.ponte.ascolta(listener);
  }

  private schedule(ms = PROJECT_DELAY_MS): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      // Se il deposito comune non si apre, Studio continua a funzionare da solo.
      void this.project().catch(() => undefined);
    }, ms);
  }

  /** Aggiorna la fotografia dei lemmi e l'attività di oggi. */
  async project(now = new Date()): Promise<void> {
    const { lemmas, states, events } = await this.repo.loadBridgeData(now);
    await this.ponte.scriviStati(projectLemmas(lemmas, states));
    const deviceId = await this.repo.getDeviceId();
    const today = dayActivity(events, deviceId);
    const giorno = giornoLocale(now);
    const id = `studio:${giorno}:${deviceId}`;
    const old = await this.ponte.db.giornate.get(id);
    if (!old && !today.attivita) return;
    if (
      old &&
      old.minuti === today.minuti &&
      old.attivita === today.attivita &&
      old.parole === today.parole
    )
      return;
    await this.ponte.db.giornate.put({
      id,
      app: 'studio',
      giorno,
      dispositivo: deviceId,
      ...today,
      aggiornato: now.toISOString(),
    });
    this.ponte.avvisa();
  }

  /** Toglie dal ponte ciò che ha scritto Studio. Gli arrivi di Interactive non si toccano. */
  async forgetStudio(): Promise<void> {
    const { db } = this.ponte;
    await db.transaction('rw', db.stati, db.giornate, async () => {
      await db.stati.clear();
      await db.giornate.filter((g) => g.app === 'studio').delete();
    });
    this.ponte.avvisa();
  }

  // ---------- letture ----------

  async pending(): Promise<PendingArrival[]> {
    const groups = raggruppa(await this.ponte.inAttesa());
    if (!groups.length) return [];
    const { lemmas } = await this.repo.loadBridgeData();
    const active = lemmas.filter((l) => !l.archived);
    return groups.map((group) => ({
      group,
      match: matchLemma(group.arrivi[0], lemmas),
      inSentence:
        group.tipo === 'frase'
          ? active.filter(
              (l) => l.simplified !== group.zh && group.zh.includes(l.simplified),
            )
          : [],
      proposal: proposeEdit(group),
    }));
  }

  async countPending(): Promise<number> {
    return raggruppa(await this.ponte.inAttesa()).length;
  }

  /** Dove si è incontrata una parola, dal più recente, senza gli arrivi scartati. */
  async encounters(zh: string): Promise<Arrivo[]> {
    const [found, receipts] = await Promise.all([
      this.ponte.incontri(zh),
      this.ponte.db.ricevute.toArray(),
    ]);
    const last = ultimeRicevute(receipts);
    return found.filter((a) => last.get(a.id)?.esito !== 'scartato');
  }

  async showcase(): Promise<Vetrina | null> {
    return (await this.ponte.db.vetrina.get('oggi')) ?? null;
  }

  /** Minuti passati oggi in Interactive, su tutti i dispositivi. */
  async minutesToday(now = new Date()): Promise<number> {
    const rows = await this.ponte.db.giornate
      .where('giorno')
      .equals(giornoLocale(now))
      .toArray();
    return rows
      .filter((g) => g.app === 'interactive')
      .reduce((sum, g) => sum + g.minuti, 0);
  }

  // ---------- risposte ----------

  /**
   * Accetta i gruppi. Prima si scrive l'archivio, poi le ricevute: se l'app si chiude in mezzo, l'arrivo resta in
   * attesa e accettarlo di nuovo aggiunge solo ciò che manca.
   * `asExample` = la frase diventa solo un esempio delle parole che contiene.
   */
  async accept(
    items: readonly {
      arrival: PendingArrival;
      edit?: ArrivalEdit;
      asExample?: boolean;
    }[],
  ): Promise<void> {
    const decisions = items.map(({ arrival, edit, asExample }): ArrivalDecision => {
      const { group, match, inSentence, proposal } = arrival;
      const example = asExample === true && inSentence.length > 0;
      return {
        arrivalIds: group.arrivi.map((a) => a.id),
        lemmaId: example ? null : (match?.id ?? null),
        create: example || match ? null : lemmaFromArrival(group, edit ?? proposal),
        linkTo: example ? inSentence.map((l) => l.id) : [],
        contexts: contextsOf(group),
      };
    });
    const lemmaIds = await this.repo.acceptArrivals(decisions);
    for (const [i, d] of decisions.entries()) {
      await this.ponte.rispondi(
        d.arrivalIds,
        d.create ? 'accettato' : 'contesto',
        lemmaIds[i] ?? d.linkTo[0] ?? null,
      );
    }
  }

  async discard(arrivalIds: readonly string[]): Promise<void> {
    await this.ponte.rispondi(arrivalIds, 'scartato', null);
  }

  async restore(arrivalIds: readonly string[]): Promise<void> {
    await this.ponte.rispondi(arrivalIds, 'ripristinato', null);
  }
}
