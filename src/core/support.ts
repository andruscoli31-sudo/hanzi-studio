// Aiuto e feedback: indirizzo, tipi di messaggio, dati tecnici del dispositivo e collegamento «mailto». Funzioni pure.
export const SUPPORT_EMAIL = 'brusbrus.studio@gmail.com';

export const CONTACT_KINDS = ['problema', 'idea', 'domanda', 'feedback'] as const;
export type ContactKind = (typeof CONTACT_KINDS)[number];

export const isContactKind = (x: string | undefined): x is ContactKind =>
  (CONTACT_KINDS as readonly string[]).includes(x ?? '');

export interface DeviceInfo {
  system: string;
  model: string | null;
  browser: string;
}

/** Sistema, modello e browser ricavati dallo user agent; ciò che non si capisce resta «sconosciuto». */
export function deviceInfo(ua: string, touchPoints = 0): DeviceInfo {
  const android = /Android ([\d.]+)(?:; ([^;)]+))?/.exec(ua);
  const ios = /(iPhone|iPad|iPod).*?OS ([\d_]+)/.exec(ua);
  let system = 'sconosciuto';
  let model: string | null = null;
  if (android) {
    system = `Android ${android[1]}`;
    // «K» è il nome generico che Chrome mette al posto del modello vero.
    const name = android[2]?.replace(/ Build.*/, '').trim();
    model = name && name !== 'K' ? name : null;
  } else if (ios) {
    system = `iOS ${ios[2].replace(/_/g, '.')}`;
    model = ios[1];
  } else if (/Macintosh/.test(ua)) {
    // L'iPad recente si presenta come un Mac: lo tradisce lo schermo a tocco.
    system = touchPoints > 1 ? 'iPadOS' : 'macOS';
    model = touchPoints > 1 ? 'iPad' : null;
  } else if (/Windows/.test(ua)) system = 'Windows';
  else if (/CrOS/.test(ua)) system = 'ChromeOS';
  else if (/Linux/.test(ua)) system = 'Linux';

  // L'ordine conta: quasi tutti si dichiarano anche Chrome o Safari.
  const browsers: [string, RegExp][] = [
    ['Edge', /Edg(?:A|iOS)?\/(\d+)/],
    ['Samsung Internet', /SamsungBrowser\/(\d+)/],
    ['Opera', /OPR\/(\d+)/],
    ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/],
    ['Chrome', /(?:Chrome|CriOS)\/(\d+)/],
    ['Safari', /Version\/(\d+).*Safari/],
  ];
  for (const [name, re] of browsers) {
    const m = re.exec(ua);
    if (m) return { system, model, browser: `${name} ${m[1]}` };
  }
  return { system, model, browser: 'sconosciuto' };
}

/** Oggetto uguale in tutte le app dello studio: «[Nome app - Tipo]», così la posta si filtra da sola. */
export const mailSubject = (label: string) => `[Hanzi Studio - ${label}]`;

/** Spazio per scrivere e, in fondo, i dati tecnici che la persona può leggere e cancellare. */
export const mailBody = (rows: readonly (readonly [string, string])[]) =>
  `\n\n\n\n----------\n${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n`;

export const mailLink = (subject: string, body: string) =>
  `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(
    body.replace(/\n/g, '\r\n'),
  )}`;
