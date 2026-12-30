// Test dei dati tecnici e del collegamento email di «Aiuto e feedback».
import { describe, expect, it } from 'vitest';
import { deviceInfo, isContactKind, mailBody, mailLink, mailSubject } from './support';

describe('deviceInfo', () => {
  it('riconosce telefono Android, con o senza modello', () => {
    const ua = (m: string) =>
      `Mozilla/5.0 (Linux; Android 15; ${m}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36`;
    expect(deviceInfo(ua('Pixel 9'))).toEqual({
      system: 'Android 15',
      model: 'Pixel 9',
      browser: 'Chrome 140',
    });
    expect(deviceInfo(ua('K')).model).toBeNull();
  });
  it('riconosce iPhone e iPad che si presenta come Mac', () => {
    const iphone =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1';
    expect(deviceInfo(iphone)).toEqual({
      system: 'iOS 18.2',
      model: 'iPhone',
      browser: 'Safari 18',
    });
    const mac =
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
    expect(deviceInfo(mac, 5).model).toBe('iPad');
    expect(deviceInfo(mac, 0).system).toBe('macOS');
  });
  it('non confonde Edge con Chrome e non inventa ciò che non sa', () => {
    expect(
      deviceInfo('Mozilla/5.0 (Windows NT 10.0) Chrome/140.0 Safari/537.36 Edg/140.0')
        .browser,
    ).toBe('Edge 140');
    expect(deviceInfo('')).toEqual({
      system: 'sconosciuto',
      model: null,
      browser: 'sconosciuto',
    });
  });
});

it('il collegamento porta indirizzo, oggetto e dati in fondo al messaggio', () => {
  const link = new URL(
    mailLink(mailSubject('Problema'), mailBody([['Versione', '1 & 2']])),
  );
  expect(link.pathname).toBe('brusbrus.studio@gmail.com');
  expect(link.searchParams.get('subject')).toBe('[Hanzi Studio - Problema]');
  expect(link.searchParams.get('body')).toContain('----------\r\nVersione: 1 & 2');
});

it('accetta solo i quattro tipi di messaggio', () => {
  expect(isContactKind('idea')).toBe(true);
  expect(isContactKind('altro')).toBe(false);
  expect(isContactKind(undefined)).toBe(false);
});
