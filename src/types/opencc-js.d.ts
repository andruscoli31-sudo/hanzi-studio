// Tipi minimi per opencc-js (conversione semplificato → tradizionale), usata nell'anatomia del carattere.
declare module 'opencc-js' {
  export function Converter(options: {
    from: string;
    to: string;
  }): (text: string) => string;
}
