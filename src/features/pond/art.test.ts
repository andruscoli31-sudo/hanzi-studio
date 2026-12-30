// Disegni dello stagno: ogni forma e ogni oggetto hanno il loro, i riquadri dicono il vero, e il peso resta contenuto.
// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { FORMS } from '../../core/pond/mascot';
import { EMPTY_LOOK, ITEMS, toggleItem } from '../../core/pond/shop';
import { DECOR_ORDER, SCENE_ART, accessoryArt, mascotLayers, smallArt } from './art';
import { ART_BOXES } from './artBoxes';

const DIR = 'src/features/pond/arte/';
const files = readdirSync(DIR);

describe('disegni dello stagno', () => {
  it('ogni file ha il suo riquadro, uguale al viewBox', () => {
    expect(files.map((f) => f.replace('.svg', '')).sort()).toEqual(
      Object.keys(ART_BOXES).sort(),
    );
    for (const [name, box] of Object.entries(ART_BOXES)) {
      const svg = readFileSync(`${DIR}${name}.svg`, 'utf-8');
      expect(svg).toContain(`viewBox="${box.join(' ')}"`);
      expect(svg).not.toMatch(/<script|href=|https?:\/\/(?!www\.w3\.org)/);
    }
  });

  it('ogni oggetto indossabile ha un disegno per ogni forma', () => {
    for (const form of FORMS)
      for (const item of ITEMS) {
        if (['decor', 'scene'].includes(item.slot)) continue;
        const layers = mascotLayers(form, toggleItem(EMPTY_LOOK, item));
        const plain = mascotLayers(form);
        const names = layers.map((l) => l.name);
        expect(new Set(names).size).toBe(names.length);
        if (item.slot === 'livery') {
          // Le livree valgono per le tre forme di pesce; il drago resta com'è.
          const same = JSON.stringify(layers) === JSON.stringify(plain);
          expect(same, `${item.id} ${form}`).toBe(form === 'dragon' || form === 'gold');
          expect(smallArt(form, toggleItem(EMPTY_LOOK, item))).toBeTruthy();
        } else {
          expect(layers).toHaveLength(plain.length + 1);
          expect(names).toContain(accessoryArt(item.id, form));
        }
      }
  });

  it('avannotto e drago hanno occhiali a due lenti', () => {
    expect(accessoryArt('occhiali_oro', 'fry')).toBe('occhiali_oro_avannotto');
    expect(accessoryArt('occhiali_oro', 'gold')).toBe('occhiali_oro_drago');
    expect(accessoryArt('occhiali_oro', 'whiskered')).toBe('occhiali_oro');
  });

  it('decorazioni e scene ci sono tutte', () => {
    const of = (slot: string) => ITEMS.filter((i) => i.slot === slot).map((i) => i.id);
    expect([...DECOR_ORDER].sort()).toEqual(of('decor').sort());
    expect(Object.keys(SCENE_ART).sort()).toEqual(of('scene').sort());
  });

  it('tutti i disegni insieme pesano meno di 200 KB compressi', () => {
    const size = files.reduce((n, f) => n + gzipSync(readFileSync(DIR + f)).length, 0);
    expect(size).toBeLessThan(200 * 1024);
  });
});
