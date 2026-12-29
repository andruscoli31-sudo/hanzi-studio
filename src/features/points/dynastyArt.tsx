// Disegni originali delle dinastie: motivo a tessere e sagoma simbolo, tutti in SVG semplice.
import { useId } from 'react';
import type { ReactNode } from 'react';
import type { DynastyId } from '../../core/dynasties';

/** Motivo di ogni dinastia: una tessera che si ripete, disegnata con il colore corrente. */
const TILES: Record<DynastyId, { w: number; h: number; art: ReactNode }> = {
  // 雷纹: spirali quadrate dei bronzi rituali, a coppie specchiate.
  shang: {
    w: 56,
    h: 56,
    art: (
      <g strokeWidth="2.4">
        <path d="M3 25V3H25V21H8V8H20V16H13V12.5H16" />
        <path d="M53 25V3H31V21H48V8H36V16H43V12.5H40" />
        <path d="M3 31V53H25V35H8V48H20V40H13V43.5H16" />
        <path d="M53 31V53H31V35H48V48H36V40H43V43.5H40" />
      </g>
    ),
  },
  // 波曲纹: la fascia ondulata dei bronzi Zhou occidentali.
  zhou: {
    w: 72,
    h: 48,
    art: (
      <g>
        <path strokeWidth="5" d="M0 36C14 36 14 10 36 10S58 36 72 36" />
        <path strokeWidth="1.6" d="M0 44C20 44 20 18 36 18S52 44 72 44" />
        <path strokeWidth="2" d="M27 38c0-12 18-12 18 0-6-5-12-5-18 0Z" />
        <path strokeWidth="2" d="M0 6C8 6 8 20 0 20M72 6c-8 0-8 14 0 14" />
      </g>
    ),
  },
  // Lamelle dell'armatura dei guerrieri di terracotta, con i lacci.
  qin: {
    w: 40,
    h: 56,
    art: (
      <g strokeWidth="1.8">
        <path d="M2 2H18V24H2ZM22 2H38V24H22ZM-18 30H-2V52H-18M-2 30H-18" />
        <path d="M-1 30H-2M-18 52" />
        <path d="M-8 30H8V52H-8ZM12 30H28V52H12ZM32 30H48V52H32Z" />
        <path strokeWidth="3" d="M10 7v5M30 7v5M0 35v5M20 35v5M40 35v5" />
      </g>
    ),
  },
  // 云气纹: volute di nuvole delle lacche Han.
  han: {
    w: 84,
    h: 52,
    art: (
      <g strokeWidth="2.4">
        <path d="M0 38C16 38 18 14 36 14C50 14 50 32 38 32C30 32 30 23 36 23" />
        <path d="M36 14C54 4 62 12 62 22C62 30 74 38 84 38" />
        <path d="M62 22C70 14 80 18 77 25C75 30 68 28 70 24" />
        <path strokeWidth="1.4" d="M4 46C22 46 24 40 34 40M50 44C60 44 66 48 80 46" />
        <path strokeWidth="1.4" d="M8 10C14 4 22 8 18 14C16 17 12 15 13 12" />
      </g>
    ),
  },
  // Correnti parallele: il Grande Canale.
  sui: {
    w: 96,
    h: 36,
    art: (
      <g strokeWidth="1.8">
        <path d="M0 9C12 9 12 3 24 3S36 9 48 9 60 3 72 3 84 9 96 9" />
        <path d="M0 15C12 15 12 9 24 9S36 15 48 15 60 9 72 9 84 15 96 15" />
        <path d="M0 21C12 21 12 15 24 15S36 21 48 21 60 15 72 15 84 21 96 21" />
        <path strokeWidth="1" d="M10 30H38M58 30H70M78 33H90M44 34H52" />
      </g>
    ),
  },
  // 宝相花: rosetta composta delle sete e delle piastrelle Tang.
  tang: {
    w: 88,
    h: 88,
    art: (
      <g strokeWidth="1.8">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
          <g key={a} transform={`translate(44 44) rotate(${a})`}>
            <path d="M0-10C-9-18-8-28 0-34C8-28 9-18 0-10Z" />
            <path strokeWidth="1.2" d="M0-15V-27" />
          </g>
        ))}
        <circle cx="44" cy="44" r="8" />
        <circle cx="44" cy="44" r="3" fill="currentColor" />
        {[
          [0, 0],
          [88, 0],
          [0, 88],
          [88, 88],
        ].map(([x, y]) => (
          <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
            <path d="M0-13L4-4L13 0L4 4L0 13L-4 4L-13 0L-4-4Z" />
          </g>
        ))}
      </g>
    ),
  },
  // 开片: la rete di crepe degli smalti celadon.
  song: {
    w: 120,
    h: 120,
    art: (
      <g strokeWidth="1.2">
        <path d="M0 30L22 22L38 40L30 66L8 72L0 92M22 22L34 0M38 40L66 34L74 8L70 0M66 34L88 52L120 44" />
        <path d="M30 66L52 82L46 108L34 120M52 82L80 76L88 52M80 76L98 94L120 92M98 94L90 114L70 120" />
        <path d="M46 108L70 120M8 72L14 98L34 120M14 98L0 92M74 8L100 20L120 30M100 20L88 52M100 20L104 0M120 44V30M0 44V30M0 44L30 66" />
      </g>
    ),
  },
  // 缠枝莲: tralcio di loto dei bianchi e blu.
  yuan: {
    w: 100,
    h: 72,
    art: (
      <g strokeWidth="2">
        <path d="M0 36C12 12 38 12 50 36S88 60 100 36" />
        <path d="M25 20C16 6 32-2 34 10M25 20C40 24 40 34 30 34" />
        <path d="M75 52C66 66 82 74 84 62M75 52C90 48 90 38 80 38" />
        <g fill="currentColor" stroke="none">
          <path d="M8 24C2 14 10 8 14 14C16 18 12 22 8 24ZM43 24C52 20 50 10 44 14C41 17 42 21 43 24Z" />
          <path d="M58 48C52 58 60 64 64 58C66 54 62 50 58 48ZM93 48C102 52 100 62 94 58C91 55 92 51 93 48Z" />
        </g>
        <g transform="translate(25 48)">
          <path d="M0 8C-10 4-12-6-8-10C-4-8-2-4 0 0C2-4 4-8 8-10C12-6 10 4 0 8ZM0 0C-4-6-3-12 0-15C3-12 4-6 0 0Z" />
        </g>
        <g transform="translate(75 20) rotate(180)">
          <path d="M0 8C-10 4-12-6-8-10C-4-8-2-4 0 0C2-4 4-8 8-10C12-6 10 4 0 8ZM0 0C-4-6-3-12 0-15C3-12 4-6 0 0Z" />
        </g>
      </g>
    ),
  },
  // 古钱纹: monete intrecciate dei soffitti e dei broccati.
  ming: {
    w: 48,
    h: 48,
    art: (
      <g strokeWidth="2">
        <circle cx="24" cy="24" r="24" />
        <circle cx="0" cy="0" r="24" />
        <circle cx="48" cy="0" r="24" />
        <circle cx="0" cy="48" r="24" />
        <circle cx="48" cy="48" r="24" />
        <path fill="currentColor" d="M24 19L29 24L24 29L19 24Z" />
      </g>
    ),
  },
  // 海水江崖: onde a ventaglio e strisce d'acqua degli orli di corte.
  qing: {
    w: 64,
    h: 64,
    art: (
      <g strokeWidth="1.8">
        {[8, 15, 22, 29].map((r) => (
          <g key={r}>
            <path d={`M${32 - r} 32A${r} ${r} 0 0 1 ${32 + r} 32`} />
            <path d={`M${-r} 64A${r} ${r} 0 0 1 ${r} 64`} />
            <path d={`M${64 - r} 64A${r} ${r} 0 0 1 ${64 + r} 64`} />
          </g>
        ))}
      </g>
    ),
  },
};

/** Motivo a tutto campo: riempie il contenitore, prende il colore dal testo. */
export function DynastyPattern({
  id,
  scale = 1,
  className,
}: {
  id: DynastyId;
  scale?: number;
  className?: string;
}) {
  const uid = useId();
  const tile = TILES[id];
  return (
    <svg className={className} width="100%" height="100%" aria-hidden="true">
      <defs>
        <pattern
          id={uid}
          width={tile.w}
          height={tile.h}
          patternUnits="userSpaceOnUse"
          patternTransform={`scale(${scale})`}
        >
          <g
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {tile.art}
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${uid})`} />
    </svg>
  );
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Tetto a falde con gli spigoli rialzati: centro x, base y, mezza larghezza, altezza. */
function roof(x: number, y: number, half: number, h: number, top: number): string {
  return `M${x - half - 6} ${y - 5}Q${x - half + 4} ${y - 2} ${x - top} ${y - h}H${x + top}Q${x + half - 4} ${y - 2} ${x + half + 6} ${y - 5}L${x + half} ${y + 2}H${x - half}Z`;
}

/** Sagome in due toni: `a` piena (colore corrente), `b` dettagli (colore del fondo). Tela 160 × 160, base a y=150. */
const EMBLEMS: Record<DynastyId, ReactNode> = {
  // 方鼎, il tripode rettangolare.
  shang: (
    <>
      <path className="dy-a" d="M38 34H52V58H38ZM108 34H122V58H108Z" />
      <path className="dy-b" d="M42 40H48V58H42ZM112 40H118V58H112Z" />
      <path className="dy-a" d="M22 54H138V64H22ZM28 64H132L126 108H34Z" />
      <path className="dy-a" d="M36 108H52L49 150H39ZM108 108H124L121 150H111Z" />
      <g className="dy-l">
        <path d="M44 74H116V98H46Z" />
        <path d="M52 92V80H68V88H58M108 92V80H92V88H102" />
        <path d="M80 74V98M74 82h2M84 82h2" />
        <path d="M40 118H50M110 118H120" />
      </g>
    </>
  ),
  // 甬钟, la campana dei concerti rituali.
  zhou: (
    <>
      <path className="dy-a" d="M72 12H88L91 48H69ZM66 30H94V37H66Z" />
      <path className="dy-a" d="M46 48H114L128 150Q80 120 32 150Z" />
      <g className="dy-l">
        <path d="M70 48L66 104M90 48L94 104M43 74H67M42 88H66M93 74H117M94 88H118M39 104H121" />
      </g>
      <g className="dy-b">
        {[62, 81, 96].flatMap((y) =>
          [50, 59, 101, 110].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="3" />),
        )}
        <path d="M66 116Q80 110 94 116L92 126Q80 119 68 126Z" />
      </g>
    </>
  ),
  // Un guerriero di terracotta.
  qin: (
    <>
      <path className="dy-a" d="M84 14C94 10 100 18 95 26L90 32H72Z" />
      <path
        className="dy-a"
        d="M60 40C60 24 100 24 100 42V60C100 74 90 82 80 82S60 74 60 60Z"
      />
      <path
        className="dy-a"
        d="M62 78H98L104 88C124 92 132 102 134 118L138 150H22L26 118C28 102 36 92 56 88Z"
      />
      <g className="dy-l">
        <path d="M62 44C70 38 90 38 98 44M68 54H75M85 54H92M80 54V64H77M72 71Q80 68 88 71" />
        <path d="M58 90Q80 104 102 90M54 104H106M52 119H108M50 134H110M66 98V150M80 101V150M94 98V150" />
        <path d="M42 98C38 112 38 130 40 150M118 98C122 112 122 130 120 150" />
      </g>
    </>
  ),
  // 规矩镜, lo specchio di bronzo con i segni a T, L e V.
  han: (
    <>
      <circle className="dy-a" cx="80" cy="88" r="62" />
      <g className="dy-l">
        <circle cx="80" cy="88" r="53" />
        <circle cx="80" cy="88" r="45" />
        <path d="M58 66H102V110H58Z" />
        <path d="M80 66V56M72 56H88M80 110V120M72 120H88M58 88H48M48 80V96M102 88H112M112 80V96" />
        <path d="M80 43V49H88M80 133V127H72M35 88H41V80M125 88H119V96" />
      </g>
      <circle className="dy-b" cx="80" cy="88" r="9" />
      <g className="dy-b">
        {range(16).map((i) => {
          const a = (i * Math.PI) / 8;
          return (
            <circle
              key={i}
              cx={80 + Math.cos(a) * 57.5}
              cy={88 + Math.sin(a) * 57.5}
              r="1.8"
            />
          );
        })}
      </g>
    </>
  ),
  // 赵州桥, il ponte ad arco ribassato.
  sui: (
    <>
      <path className="dy-a" d="M0 104Q80 58 160 104V134H140Q80 72 20 134H0Z" />
      <g className="dy-b">
        <path d="M17 118Q17 102 26 101Q34 101 32 115L22 126ZM39 108Q40 95 47 93Q54 93 51 101Z" />
        <path d="M143 118Q143 102 134 101Q126 101 128 115L138 126ZM121 108Q120 95 113 93Q106 93 109 101Z" />
      </g>
      <path
        className="dy-t"
        d="M2 98Q80 52 158 98M14 92V84M32 83V75M52 76V67M80 72V63M108 76V67M128 83V75M146 92V84M14 84Q80 44 146 84"
      />
      <path
        className="dy-t"
        d="M8 146Q20 140 32 146T56 146T80 146T104 146T128 146T152 146"
      />
    </>
  ),
  // 大雁塔, la pagoda di Chang'an.
  tang: (
    <>
      <path className="dy-a" d="M78 6H82L84 18H76Z" />
      {range(7).map((i) => {
        const y = 18 + i * 17.5;
        const half = 17 + i * 5;
        return (
          <g key={i}>
            <path
              className="dy-a"
              d={`M${80 - half - 5} ${y + 4}L${80 - half + 3} ${y}H${80 + half - 3}L${80 + half + 5} ${y + 4}Z M${80 - half} ${y + 5.5}H${80 + half}L${80 + half + 2} ${y + 16.5}H${80 - half - 2}Z`}
            />
            <path
              className="dy-b"
              d={`M76 ${y + 16.5}V${y + 10}Q80 ${y + 6} 84 ${y + 10}V${y + 16.5}Z`}
            />
          </g>
        );
      })}
      <path className="dy-a" d="M18 141H142V150H18Z" />
    </>
  ),
  // 梅瓶, il vaso celadon con un ramo di pruno.
  song: (
    <>
      <path
        className="dy-t"
        d="M80 60C78 40 90 34 104 14M88 40C80 30 70 28 58 14M96 28C104 26 112 28 120 24"
      />
      <g className="dy-a">
        {[
          [104, 14],
          [58, 14],
          [120, 24],
          [72, 27],
          [97, 34],
        ].map(([x, y]) => (
          <g key={`${x}-${y}`}>
            {range(5).map((i) => {
              const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
              return (
                <circle
                  key={i}
                  cx={x + Math.cos(a) * 4}
                  cy={y + Math.sin(a) * 4}
                  r="3.2"
                />
              );
            })}
          </g>
        ))}
        <path d="M70 58H90V64Q90 68 96 70C118 76 120 98 110 116C104 128 100 138 100 150H60C60 138 56 128 50 116C40 98 42 76 64 70Q70 68 70 64Z" />
      </g>
      <path
        className="dy-l"
        d="M56 78L74 88L68 104L84 114L78 134M74 88L94 80L106 90M84 114L102 108M68 104L52 108M78 134L64 140M78 134L96 138"
      />
    </>
  ),
  // 白塔, lo stupa bianco di Dadu.
  yuan: (
    <>
      <path className="dy-a" d="M78 4H82L84 14H76ZM62 14H98L94 20H66Z" />
      <path className="dy-a" d="M72 20H88L96 60H64Z" />
      <path className="dy-a" d="M56 60H104V68H56Z" />
      <path
        className="dy-a"
        d="M50 70H110C126 82 122 104 112 116H48C38 104 34 82 50 70Z"
      />
      <path
        className="dy-a"
        d="M42 118H118V126H42ZM34 128H126V137H34ZM24 139H136V150H24Z"
      />
      <path
        className="dy-l"
        d="M70 30H90M69 38H91M67 46H93M66 54H94M44 90Q80 100 116 90M46 104H114"
      />
    </>
  ),
  // La porta di una città imperiale: mura, arcate e padiglione a doppio tetto.
  ming: (
    <>
      <path className="dy-a" d={roof(80, 40, 42, 18, 26)} />
      <path className="dy-a" d="M46 44H114V54H46Z" />
      <path className="dy-a" d={roof(80, 66, 56, 13, 40)} />
      <path className="dy-a" d="M30 70H130V90H30Z" />
      <path className="dy-b" d="M36 74H124V90H36Z" />
      <path
        className="dy-a"
        d="M40 74H46V90H40ZM56 74H62V90H56ZM72 74H88V90H72ZM98 74H104V90H98ZM114 74H120V90H114Z"
      />
      <path
        className="dy-a"
        d="M8 96V90H16V94H24V90H32V94H40V90H120V94H128V90H136V94H144V90H152V96L156 150H4Z"
      />
      <path
        className="dy-b"
        d="M70 150V126Q80 112 90 126V150ZM42 150V132Q50 121 58 132V150ZM102 150V132Q110 121 118 132V150ZM18 150V137Q24 129 30 137V150ZM130 150V137Q136 129 142 137V150Z"
      />
    </>
  ),
  // 祈年殿, la sala rotonda a tre tetti.
  qing: (
    <>
      <circle className="dy-a" cx="80" cy="12" r="6" />
      <path className="dy-a" d={roof(80, 44, 32, 27, 4)} />
      <path className="dy-a" d="M54 48H106V56H54Z" />
      <path className="dy-a" d={roof(80, 72, 44, 15, 28)} />
      <path className="dy-a" d="M44 76H116V84H44Z" />
      <path className="dy-a" d={roof(80, 100, 56, 15, 40)} />
      <path className="dy-a" d="M34 104H126V126H34Z" />
      <path
        className="dy-b"
        d="M44 108H54V126H44ZM60 108H70V126H60ZM75 108H85V126H75ZM90 108H100V126H90ZM106 108H116V126H106Z"
      />
      <path
        className="dy-a"
        d="M24 128H136V134H24ZM14 136H146V142H14ZM4 144H156V150H4Z"
      />
    </>
  ),
};

/** Sagoma simbolo della dinastia (decorativa). */
export function DynastyEmblem({ id, className }: { id: DynastyId; className?: string }) {
  return (
    <svg
      className={`dy-emblem ${className ?? ''}`}
      viewBox="0 0 160 152"
      aria-hidden="true"
    >
      {EMBLEMS[id]}
    </svg>
  );
}
