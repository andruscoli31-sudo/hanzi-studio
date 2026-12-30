// Animazione del buco nero su Oggi: lo schermo si frammenta e viene risucchiato in un disco di accrescimento (canvas, senza server).

export interface BlackHoleOptions {
  /** Elemento da fotografare e frammentare (la pagina dell'app). */
  root?: HTMLElement;
  /** Chiamato alla fine dell'animazione. */
  onComplete?: () => void;
  /** Durata complessiva in millisecondi. */
  durationMs?: number;
}

export interface BlackHoleHandle {
  start(): void;
  destroy(): void;
}

const TILE_COLS = 18;
const TILE_ROWS = 30;
const SPIRAL_MS = 1900;
const COLLAPSE_MS = 3400;

interface Fragment {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  x: number;
  y: number;
  rotation: number;
  spin: number;
  delay: number;
  distortion: number;
}

/** Crea l'animazione; `start()` la avvia (dopo il tocco sul buco nero). Si pulisce da sola a fine animazione. */
export function createBlackHoleExperience({
  root = document.body,
  onComplete = () => {},
  durationMs = 3600,
}: BlackHoleOptions = {}): BlackHoleHandle {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    onComplete();
    return { start() {}, destroy() {} };
  }
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100%',
    height: '100%',
    zIndex: '999999',
    display: 'block',
    pointerEvents: 'none',
    background: '#02010a',
  });
  document.body.appendChild(canvas);

  let width = 0;
  let height = 0;
  let dpr = 1;
  const center = { x: 0, y: 0 };

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    center.x = width / 2;
    center.y = height / 2;
  };
  resize();
  window.addEventListener('resize', resize);

  const stars = Array.from({ length: 200 }, () => ({
    x: Math.random(),
    y: Math.random(),
    size: Math.random() * 1.6,
    alpha: Math.random(),
    speed: Math.random() * 0.4 + 0.1,
  }));
  const particles = Array.from({ length: 140 }, () => ({
    angle: Math.random() * Math.PI * 2,
    radius: 100 + Math.random() * 240,
    speed: 0.001 + Math.random() * 0.003,
    size: Math.random() * 2.5,
    color: Math.random() > 0.5 ? '#a66bff' : '#ffad75',
  }));

  let screenshot: HTMLCanvasElement | null = null;
  let fragments: Fragment[] = [];
  let frame = 0;
  let startTime = 0;
  let acceleration = 1;
  let started = false;
  let finished = false;
  let vibrationTimer: number | undefined;
  let endTimer: number | undefined;

  const drawBackground = (time: number) => {
    const bg = ctx.createRadialGradient(
      center.x,
      center.y,
      20,
      center.x,
      center.y,
      Math.max(width, height),
    );
    bg.addColorStop(0, '#10091f');
    bg.addColorStop(0.5, '#080617');
    bg.addColorStop(1, '#010108');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
    for (const s of stars) {
      ctx.globalAlpha = Math.max(
        0,
        0.25 + Math.sin(time * 0.001 * s.speed + s.alpha * 10) * 0.35,
      );
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(s.x * width, s.y * height, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  const drawDisk = (time: number, intensity: number) => {
    ctx.save();
    ctx.translate(center.x, center.y);
    ctx.rotate(time * 0.0004 * acceleration);
    const glow = ctx.createRadialGradient(0, 0, 30, 0, 0, 270);
    glow.addColorStop(0, 'rgba(0,0,0,0)');
    glow.addColorStop(0.45, `rgba(111,50,255,${0.18 * intensity})`);
    glow.addColorStop(0.72, `rgba(255,117,65,${0.18 * intensity})`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-width, -height, width * 2, height * 2);
    const ringColors = ['#ffb36b', '#ff7c54', '#9a62ff', '#5b54ff', '#e6a5ff'];
    for (let i = 0; i < 9; i++) {
      const radius = 105 + i * 12;
      ctx.beginPath();
      ctx.ellipse(
        0,
        0,
        radius * 1.55,
        radius * 0.43,
        Math.sin(time * 0.0003 + i) * 0.12,
        0,
        Math.PI * 2,
      );
      ctx.strokeStyle = ringColors[i % 5];
      ctx.globalAlpha = Math.min(
        1,
        (0.25 + Math.sin(time * 0.002 + i) * 0.12) * intensity,
      );
      ctx.lineWidth = i < 3 ? 5 : 2;
      ctx.shadowBlur = 24 * intensity;
      ctx.shadowColor = ctx.strokeStyle;
      ctx.stroke();
    }
    for (const p of particles) {
      p.angle += p.speed * acceleration;
      ctx.beginPath();
      ctx.arc(
        Math.cos(p.angle) * p.radius,
        Math.sin(p.angle) * p.radius * 0.43,
        p.size,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = p.color;
      ctx.globalAlpha = Math.min(1, 0.7 * intensity);
      ctx.shadowBlur = 12;
      ctx.shadowColor = p.color;
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  };

  const drawHorizon = (time: number, intensity: number) => {
    ctx.save();
    ctx.translate(center.x, center.y);
    const radius = 83 * (1 + Math.sin(time * 0.003) * 0.025);
    ctx.beginPath();
    ctx.arc(0, 0, radius + 18, 0, Math.PI * 2);
    ctx.fillStyle = '#000000';
    ctx.shadowBlur = 65 * intensity;
    ctx.shadowColor = '#8b42ff';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fillStyle = '#000000';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 1.6, radius * 0.45, 0, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffb47c';
    ctx.lineWidth = 5;
    ctx.shadowBlur = 30;
    ctx.shadowColor = '#ff743e';
    ctx.stroke();
    ctx.restore();
    ctx.shadowBlur = 0;
  };

  const createFragments = () => {
    const tileW = width / TILE_COLS;
    const tileH = height / TILE_ROWS;
    fragments = [];
    for (let y = 0; y < TILE_ROWS; y++)
      for (let x = 0; x < TILE_COLS; x++) {
        const sx = x * tileW;
        const sy = y * tileH;
        fragments.push({
          sx,
          sy,
          sw: tileW + 2,
          sh: tileH + 2,
          x: sx,
          y: sy,
          rotation: (Math.random() - 0.5) * 0.2,
          spin: (Math.random() - 0.5) * 0.18,
          delay: Math.random() * 900,
          distortion: Math.random() * 130,
        });
      }
  };

  const drawFragments = (elapsed: number) => {
    if (!screenshot) return;
    for (const f of fragments) {
      const local = Math.max(0, elapsed - f.delay);
      if (local <= 0) {
        ctx.drawImage(
          screenshot,
          f.sx * dpr,
          f.sy * dpr,
          f.sw * dpr,
          f.sh * dpr,
          f.x,
          f.y,
          f.sw,
          f.sh,
        );
        continue;
      }
      const p = Math.min(local / SPIRAL_MS, 1);
      const ease = p * p * (3 - 2 * p);
      const dx = f.x + f.sw / 2 - center.x;
      const dy = f.y + f.sh / 2 - center.y;
      const angle = Math.atan2(dy, dx);
      const distance = Math.sqrt(dx * dx + dy * dy);
      const spiral = angle + ease * 8;
      const targetX = center.x + Math.cos(spiral) * distance * (1 - ease);
      const targetY = center.y + Math.sin(spiral) * distance * (1 - ease);
      const shake = (1 - ease) * f.distortion;
      const x =
        f.x + (targetX - f.x) * ease + Math.sin(elapsed * 0.03 + f.sy) * shake * 0.04;
      const y =
        f.y + (targetY - f.y) * ease + Math.cos(elapsed * 0.025 + f.sx) * shake * 0.04;
      const size = Math.max(0.001, 1 - ease * 0.98);
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - ease * 1.2);
      ctx.translate(x + f.sw / 2, y + f.sh / 2);
      ctx.rotate(f.rotation + local * f.spin * 0.01);
      ctx.scale(size, size);
      ctx.beginPath();
      ctx.moveTo(-f.sw / 2, -f.sh / 2);
      ctx.lineTo(f.sw / 2, -f.sh / 2);
      ctx.lineTo(f.sw / 2 + Math.sin(f.sx) * 8, f.sh / 2);
      ctx.lineTo(-f.sw / 2, f.sh / 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(
        screenshot,
        f.sx * dpr,
        f.sy * dpr,
        f.sw * dpr,
        f.sh * dpr,
        -f.sw / 2,
        -f.sh / 2,
        f.sw,
        f.sh,
      );
      ctx.restore();
    }
  };

  const cleanup = () => {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(frame);
    window.clearInterval(vibrationTimer);
    window.clearTimeout(endTimer);
    navigator.vibrate?.(0);
    window.removeEventListener('resize', resize);
    canvas.remove();
  };

  const collapse = () => {
    if (finished) return;
    const elapsed = performance.now() - startTime;
    const p = Math.min(elapsed / COLLAPSE_MS, 1);
    acceleration = 1 + p * 18;
    const now = performance.now();
    drawBackground(now);
    drawDisk(now, 1 + p * 2);
    drawHorizon(now, 1 + p * 3);
    drawFragments(elapsed);
    if (p > 0.7) {
      ctx.fillStyle = `rgba(145, 75, 255, ${(p - 0.7) * 0.3})`;
      ctx.fillRect(0, 0, width, height);
    }
    if (p > 0.85) {
      const k = (p - 0.85) / 0.15;
      const g = ctx.createRadialGradient(
        center.x,
        center.y,
        0,
        center.x,
        center.y,
        Math.max(width, height) * k,
      );
      g.addColorStop(0, '#000000');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
    }
    frame = requestAnimationFrame(collapse);
  };

  const idle = () => {
    if (started || finished) return;
    const now = performance.now();
    drawBackground(now);
    drawDisk(now, 1);
    drawHorizon(now, 1);
    frame = requestAnimationFrame(idle);
  };

  const start = () => {
    if (started) return;
    started = true;
    cancelAnimationFrame(frame);
    // Vibrazione a turbolenze mentre lo schermo viene risucchiato.
    const patterns = [
      [20, 15, 55, 10, 30],
      [70, 10, 20, 15, 90],
      [15, 10, 15, 10, 65],
      [100, 20, 35, 10, 50],
    ];
    let i = 0;
    navigator.vibrate?.([60, 30, 120]);
    vibrationTimer = window.setInterval(() => {
      navigator.vibrate?.(patterns[i++ % patterns.length]);
    }, 350);

    void import('html2canvas')
      .then(({ default: html2canvas }) =>
        html2canvas(root, {
          scale: Math.min(window.devicePixelRatio || 1, 2),
          useCORS: true,
          backgroundColor: '#080617',
          logging: false,
        }),
      )
      .then((shot) => {
        screenshot = shot;
        createFragments();
        startTime = performance.now();
        frame = requestAnimationFrame(collapse);
        endTimer = window.setTimeout(() => {
          cleanup();
          onComplete();
        }, durationMs);
      })
      .catch(() => {
        // Se la foto non riesce, si va comunque avanti senza frammenti.
        cleanup();
        onComplete();
      });
  };

  frame = requestAnimationFrame(idle);

  return { start, destroy: cleanup };
}
