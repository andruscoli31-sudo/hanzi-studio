// Frase cinese con alcuni tratti segnati (parole della struttura, o parti che cambiano).
import type { DiffSegment } from '../../core/grammarView';

export function Marked({
  segments,
  className,
}: {
  segments: DiffSegment[];
  className: string;
}) {
  return (
    <>
      {segments.map((s, i) =>
        s.changed ? (
          <mark key={i} className={className}>
            {s.text}
          </mark>
        ) : (
          s.text
        ),
      )}
    </>
  );
}
