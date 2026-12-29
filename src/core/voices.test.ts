// Test della scelta della voce: mandarino e non cantonese, codici lingua diversi, voce preferita, nessuna voce.
import { describe, expect, it } from 'vitest';
import { isMandarin, mandarinVoices, pickVoice, voicePlatform } from './voices';

const v = (name: string, lang: string, localService = true) => ({
  name,
  lang,
  localService,
});

describe('voci cinesi', () => {
  it('riconosce il mandarino nei vari codici ed esclude il cantonese', () => {
    for (const lang of ['zh-CN', 'zh_CN', 'cmn-Hans-CN', 'zh', 'zh-TW', 'zh-CN-#Hans'])
      expect(isMandarin(v('x', lang))).toBe(true);
    for (const lang of ['zh-HK', 'zh_HK', 'yue-HK', 'en-US', 'zhx'])
      expect(isMandarin(v('x', lang))).toBe(false);
    expect(isMandarin(v('Google 粤語（香港）', 'zh'))).toBe(false);
  });

  it('preferisce la Cina continentale, poi le voci del dispositivo', () => {
    const list = [
      v('tw', 'zh-TW'),
      v('rete', 'zh-CN', false),
      v('hk', 'zh-HK'),
      v('locale', 'zh_CN'),
    ];
    expect(mandarinVoices(list).map((x) => x.name)).toEqual(['locale', 'rete', 'tw']);
  });

  it('usa la voce scelta solo se c’è ancora, e null senza voci cinesi', () => {
    const list = [v('a', 'zh-CN'), v('b', 'zh-CN')];
    expect(pickVoice(list, 'b')?.name).toBe('b');
    expect(pickVoice(list, 'sparita')?.name).toBe('a');
    expect(pickVoice([v('en', 'en-US')], 'en')).toBeNull();
  });

  it('riconosce il sistema, iPad compreso', () => {
    expect(voicePlatform('Mozilla/5.0 (Linux; Android 14)')).toBe('android');
    expect(voicePlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X)', 5)).toBe('ios');
    expect(voicePlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X)')).toBe('mac');
  });
});
