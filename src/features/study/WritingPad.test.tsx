// Test dell'area di scrittura: tocco simulato su hanzi-writer vero, tratti giusti, errore di ordine, cancellazioni.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import '../../i18n';
import type { WritingOutcome } from '../../core/handwriting';
import type { CharacterData, StrokeLoader } from '../../app/strokeData';
import { WritingPad } from './WritingPad';

const SIZE = 260;
const PADDING = 12;

/** Dati reali dal pacchetto hanzi-writer-data, letti dal disco (nessuna rete nei test). */
const loader: StrokeLoader = (char) => {
  try {
    return Promise.resolve(
      JSON.parse(
        readFileSync(`node_modules/hanzi-writer-data/${char}.json`, 'utf-8'),
      ) as CharacterData,
    );
  } catch {
    return Promise.resolve(null);
  }
};

/** Da coordinate del carattere (box 1024, y verso l'alto) a coordinate dello schermo, come hanzi-writer. */
function toScreen([x, y]: number[]) {
  const eff = SIZE - 2 * PADDING;
  const scale = Math.min(eff / 1024, eff / 1024);
  const xOffset = PADDING + (eff - scale * 1024) / 2;
  const yOffset = 124 * scale + PADDING + (eff - scale * 1024) / 2;
  return { clientX: xOffset + x * scale, clientY: SIZE - yOffset - y * scale };
}

/** Disegna un tratto con il dito: touchstart, touchmove sui punti, touchend. */
function drawTouch(svg: Element, points: number[][]) {
  const touch = (type: string, p: { clientX: number; clientY: number } | null) => {
    const ev = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(ev, 'touches', { value: p ? [p] : [] });
    return ev;
  };
  const pts = points.map(toScreen);
  fireEvent(svg, touch('touchstart', pts[0]));
  for (const p of pts.slice(1)) fireEvent(svg, touch('touchmove', p));
  fireEvent(document, touch('touchend', null));
}

const medians = (char: string) =>
  (
    JSON.parse(
      readFileSync(`node_modules/hanzi-writer-data/${char}.json`, 'utf-8'),
    ) as CharacterData
  ).medians;

async function setup(word = '十') {
  const onDone = vi.fn<(o: WritingOutcome) => void>();
  render(
    <WritingPad
      word={word}
      wordPinyin="shí"
      poolChars={['一', '二', '十', '干', '土', '人']}
      pinyinOf={new Map([['十', 'shí']])}
      onDone={onDone}
      loader={loader}
      size={SIZE}
    />,
  );
  const area = await screen.findByTestId('writing-area');
  await waitFor(() => expect(area.querySelector('svg')).not.toBeNull());
  return { onDone, svg: area.querySelector('svg')! };
}

describe('area di scrittura', () => {
  it('十 scritto nell’ordine giusto: due tratti accettati, esito corretto, carattere di riferimento', async () => {
    const { onDone, svg } = await setup();
    const [h, v] = medians('十');
    await act(async () => drawTouch(svg, h));
    expect(await screen.findByText('Tratto 1 di 2 giusto')).toBeTruthy();
    await act(async () => drawTouch(svg, v));
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    const outcome = onDone.mock.calls[0][0];
    expect(outcome.correct).toBe(true);
    expect(outcome.chars[0]).toMatchObject({ char: '十', completed: true, order: 0 });
    expect(outcome.candidates[0]).toHaveLength(3);
    expect(outcome.candidates[0][0]).toBe('十');
    expect(outcome.recognitionMs).toBeGreaterThanOrEqual(0);
    expect(screen.getByTestId('writing-result').textContent).toContain('Corretto');
    expect(
      screen.getByRole('img', { name: /Carattere corretto: 十 \(shí\)/ }),
    ).toBeTruthy();
  });

  it('il verticale prima dell’orizzontale è un errore di ordine; «Non lo so» chiude con esito sbagliato', async () => {
    const { onDone, svg } = await setup();
    const [, v] = medians('十');
    await act(async () => drawTouch(svg, v));
    expect(await screen.findByText(/errore di ordine/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Non lo so' }));
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    const outcome = onDone.mock.calls[0][0];
    expect(outcome).toMatchObject({ correct: false, graphicError: true });
    expect(outcome.chars[0]).toMatchObject({ order: 1, completed: false });
    expect(screen.getByTestId('writing-result').textContent).toContain('Sbagliato');
  });

  it('cancella ultimo tratto e cancella tutto riportano indietro il conteggio dei tratti', async () => {
    const { svg } = await setup();
    const [h] = medians('十');
    const undo = screen.getByRole('button', { name: 'Cancella ultimo tratto' });
    expect((undo as HTMLButtonElement).disabled).toBe(true);
    await act(async () => drawTouch(svg, h));
    await screen.findByText(/tratti 1 di 2/);
    fireEvent.click(undo);
    expect(await screen.findByText(/tratti 0 di 2/)).toBeTruthy();
    expect(screen.getByText('Ultimo tratto cancellato')).toBeTruthy();
    await act(async () => drawTouch(svg, h));
    await screen.findByText(/tratti 1 di 2/);
    fireEvent.click(screen.getByRole('button', { name: 'Cancella tutto' }));
    expect(await screen.findByText(/tratti 0 di 2/)).toBeTruthy();
  });

  it('tratti vuoti: «Non lo so» senza disegnare dà esito sbagliato e nessun candidato', async () => {
    const { onDone } = await setup();
    fireEvent.click(screen.getByRole('button', { name: 'Non lo so' }));
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(onDone.mock.calls[0][0]).toMatchObject({
      correct: false,
      graphicError: false,
      candidates: [[]],
    });
  });

  it('scegliere un candidato lo confronta con il carattere atteso, con il pinyin', async () => {
    const { svg } = await setup();
    const [h, v] = medians('十');
    await act(async () => drawTouch(svg, h));
    await screen.findByText(/tratti 1 di 2/);
    await act(async () => drawTouch(svg, v));
    const result = await screen.findByTestId('writing-result');
    const buttons = result.querySelectorAll('.writing__candidate');
    expect(buttons.length).toBeGreaterThanOrEqual(3);
    fireEvent.click(buttons[0]);
    expect(screen.getByTestId('writing-compare').textContent).toContain(
      '十 (shí) è il carattere atteso.',
    );
  });
});
