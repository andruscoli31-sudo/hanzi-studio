// Lo stagno illustrato: scena, decorazioni al loro posto, draghi delle generazioni passate e la mascotte in primo piano.
import type { ReactNode } from 'react';
import type { MascotForm } from '../../core/pond/mascot';
import type { Look } from '../../core/pond/shop';
import { DECOR_ORDER, SCENE_CANVAS, artUrl, placeOn, sceneArt } from './art';
import { MascotIcon } from './Mascot';

/** Bolle: posizione, misura e ritardo, sempre le stesse. */
const BUBBLES = [
  [12, 7, 0],
  [27, 4, 3.2],
  [68, 6, 1.4],
  [83, 9, 4.6],
  [91, 5, 2.4],
] as const;

const FRONDS = ['fronda_sx', 'fronda_dx'] as const;

export function PondScene({
  look,
  elders = [],
  children,
  className = '',
}: {
  look: Look;
  /** Draghi delle generazioni passate, dal più recente: nuotano sullo sfondo. */
  elders?: MascotForm[];
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`pond-scene ${className}`} data-scene={look.scene ?? 'giorno'}>
      <img
        className="pond-scene__back"
        src={artUrl(sceneArt(look.scene))}
        alt=""
        draggable={false}
      />
      {/* Nebbia e riflessi: livelli leggeri sopra il paesaggio, sotto arredi e mascotte. */}
      <div className="pond-scene__mist" aria-hidden="true" />
      <img
        className="pond-scene__ripples"
        src={artUrl('riflessi')}
        alt=""
        draggable={false}
        style={placeOn('riflessi', SCENE_CANVAS)}
      />
      {DECOR_ORDER.filter((id) => look.decor.includes(id)).map((id) => (
        <img
          key={id}
          className="pond-scene__decor"
          data-decor={id}
          src={artUrl(id)}
          alt=""
          draggable={false}
          style={placeOn(id, SCENE_CANVAS)}
        />
      ))}
      {FRONDS.map((name) => (
        <img
          key={name}
          className="pond-scene__frond"
          data-frond={name}
          src={artUrl(name)}
          alt=""
          draggable={false}
          style={placeOn(name, SCENE_CANVAS)}
        />
      ))}
      {elders.slice(0, 2).map((form, i) => (
        <div key={i} className="pond-scene__elder" data-place={i}>
          <MascotIcon form={form} />
        </div>
      ))}
      <div className="pond-scene__bubbles" aria-hidden="true">
        {BUBBLES.map(([x, size, delay]) => (
          <span
            key={x}
            style={{
              left: `${x}%`,
              width: `${size * 1.6}px`,
              height: `${size * 1.6}px`,
              animationDelay: `${delay}s`,
            }}
          />
        ))}
      </div>
      {children}
      {look.scene === 'neve' && (
        <div
          className="pond-scene__snow"
          style={{ backgroundImage: `url("${artUrl('fiocchi')}")` }}
          aria-hidden="true"
        />
      )}
    </div>
  );
}
