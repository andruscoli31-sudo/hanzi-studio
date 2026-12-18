// Tempi del buco nero: risucchio verso il centro, tenuta sul nero, uscita al contrario verso Oggi.
/** Risucchio dell'intero disegno verso il centro (ms). Deve coincidere con la CSS. */
export const SUCTION_MS = 2200;
/** Tenuta sul nero prima di cambiare pagina (ms). */
export const HOLD_MS = 400;
export const BLACK_HOLE_MS = SUCTION_MS + HOLD_MS;
/** Uscita da Brain verso Oggi, al contrario del risucchio (ms). */
export const HOME_EXIT_MS = 900;
/** Durata dell'eruzione su Oggi quando si torna dal buco nero (ms). */
export const SPIT_MS = 1400;
