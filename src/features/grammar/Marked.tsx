// Frase cinese con alcuni tratti segnati (parole della struttura, o parti che cambiano); le parole si toccano.
import { TappableZh } from '../../app/TappableZh';
import type { DiffSegment } from '../../core/grammarView';

export function Marked({
  segments,
  className,
  translation,
}: {
  segments: DiffSegment[];
  className: string;
  translation?: string;
}) {
  return (
    <>
      {segments.map((s, i) =>
        s.changed ? (
          <mark key={i} className={className}>
            <TappableZh text={s.text} translation={translation} />
          </mark>
        ) : (
          <TappableZh key={i} text={s.text} translation={translation} />
        ),
      )}
    </>
  );
}
