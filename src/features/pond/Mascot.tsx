// La mascotte: livelli sovrapposti che si muovono (coda, pinne, occhi, baffi), con livrea e accessori. Nelle misure piccole, un disegno solo.
import { forwardRef } from 'react';
import type { CSSProperties } from 'react';
import type { MascotForm } from '../../core/pond/mascot';
import type { Look } from '../../core/pond/shop';
import { MASCOT_CANVAS, artUrl, isFish, mascotLayers, placeOn, smallArt } from './art';
import type { Layer } from './art';
import { ART_BOXES } from './artBoxes';
import type { ArtName } from './artBoxes';

/** Un disegno da solo, con le sue proporzioni. Decorativo: il testo accanto dice che cos'è. */
export function Art({
  name,
  className,
  style,
}: {
  name: ArtName;
  className?: string;
  style?: CSSProperties;
}) {
  const [, , width, height] = ART_BOXES[name];
  return (
    <img
      src={artUrl(name)}
      alt=""
      width={width}
      height={height}
      className={className}
      style={style}
      draggable={false}
    />
  );
}

const layerImage = (l: Layer) => (
  <img
    key={l.name}
    src={artUrl(l.name)}
    alt=""
    draggable={false}
    className="mascot__layer"
    data-motion={l.motion}
    style={placeOn(l.name, MASCOT_CANVAS, l.pivot)}
  />
);

interface MascotProps {
  form: MascotForm;
  look?: Look;
  /** Crescita dentro la forma: da 1 a 1,12. */
  scale?: number;
  className?: string;
  style?: CSSProperties;
}

export const Mascot = forwardRef<HTMLDivElement, MascotProps>(function Mascot(
  { form, look, scale = 1, className = '', style },
  ref,
) {
  const layers = mascotLayers(form, look);
  const body = layers.filter((l) => !l.head);
  // La testa del drago sta dopo il corpo e prima di perla e nuvola.
  const split = layers.findIndex((l) => l.head);
  const before = split < 0 ? body : layers.slice(0, split);
  const after = split < 0 ? [] : body.slice(split);
  return (
    <div
      ref={ref}
      className={`mascot ${className}`}
      data-form={form}
      data-kind={isFish(form) ? 'fish' : 'dragon'}
      style={style}
      aria-hidden="true"
    >
      <div className="mascot__size" style={{ transform: `scale(${scale})` }}>
        <div className="mascot__swim">
          {before.map(layerImage)}
          {split >= 0 && (
            <div className="mascot__head">
              {layers.filter((l) => l.head).map(layerImage)}
            </div>
          )}
          {after.map(layerImage)}
        </div>
      </div>
    </div>
  );
});

/** Mascotte piccola e ferma: elenchi, caricamenti, schermate vuote. */
export function MascotIcon({
  form,
  look,
  className = '',
}: {
  form: MascotForm;
  look?: Look;
  className?: string;
}) {
  return <Art name={smallArt(form, look)} className={`mascot-icon ${className}`} />;
}
