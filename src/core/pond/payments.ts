// Pagamenti veri: solo il contratto, senza implementazioni e senza nulla di visibile. Che cosa serve prima è in docs/negozio-futuro.md.
import type { CoinMove } from './coins';

export interface PaidProduct {
  productId: string;
  /** Prezzo già formattato dallo store, con la valuta della persona. */
  price: string;
}

export interface PaymentProvider {
  /** Prodotti che lo store vende davvero, tra quelli chiesti. */
  products(productIds: readonly string[]): Promise<PaidProduct[]>;
  /** Avvia l'acquisto. Il movimento arriva solo dopo la verifica sul server, con origine `purchased`. */
  buy(productId: string): Promise<CoinMove>;
  /** Acquisti già fatti con questo account, per un dispositivo nuovo. */
  restore(): Promise<CoinMove[]>;
}
