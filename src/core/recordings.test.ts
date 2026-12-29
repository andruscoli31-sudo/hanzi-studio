// Test dell'elenco delle registrazioni: voce giusta, caratteri con più letture, elenco non valido.
import { describe, expect, it } from 'vitest';
import { findRecording, parseRecordingIndex } from './recordings';

const index = parseRecordingIndex({
  persona: ['朋友', '觉'],
  generate: ['你好', '得-de5'],
  letture: { 觉: { jiao4: '觉' }, 得: { de5: '得-de5' } },
})!;

describe('registrazioni', () => {
  it('distingue la voce di una persona da quella generata', () => {
    expect(findRecording(index, '朋友')).toEqual({ file: '朋友', source: 'person' });
    expect(findRecording(index, '你好', 'nǐ hǎo')?.source).toBe('generated');
    expect(findRecording(index, '网站')).toBeNull();
  });

  it('un carattere con più letture suona solo con quella giusta', () => {
    expect(findRecording(index, '觉', 'jiào')?.file).toBe('觉');
    expect(findRecording(index, '觉', 'jué')).toBeNull();
    expect(findRecording(index, '觉')).toBeNull();
    expect(findRecording(index, '得', 'de')?.file).toBe('得-de5');
  });

  it('scarta un elenco con un altro formato', () => {
    expect(parseRecordingIndex({ parole: [] })).toBeNull();
    expect(parseRecordingIndex(null)).toBeNull();
  });
});
