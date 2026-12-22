/**
 * Moteur physique 1D pour l'accumulation réaliste de neige, le glissement
 * selon l'inclinaison du téléphone (tilt), la dispersion "boule à neige" (shake),
 * ainsi que le rendu procedural des flocons dendritiques et des bancs de neige.
 */

export interface SnowBank {
  bins: Float32Array;
  maxHeight: number;
  seed: number;
  phase: number;
  targetFillRatio: number;
}

export interface SnowBankStepOptions {
  /** Pas de temps en secondes (borné côté appelant, ex. <= 0.05s) */
  dt: number;
  /** Inclinaison normalisée [-1, +1] (négatif = gauche, positif = droite) */
  tilt: number;
  /** Taux de ré-accumulation douce en px/sec (0 pour désactiver) */
  accumulateRate?: number;
  /** Différence maximale de hauteur entre deux bacs voisins avant glissement */
  reposeSlope?: number;
  /** Force de glissement latéral induite par l'inclinaison */
  driftStrength?: number;
  /** Friction de relaxation de l'angle de repos */
  smoothing?: number;
}

export interface SnowBurstParticleSpec {
  normX: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  isGlint: boolean;
}

export type SnowflakeSpriteVariant = 'powder' | 'soft' | 'crystal' | 'festiveStar';

function seededNoise(i: number, seed: number): number {
  const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Crée un banc de neige 1D aux courbes organiques multi-harmoniques.
 */
export function createSnowBank(
  binCount: number,
  maxHeight: number,
  initialFillRatio: number = 0.52,
  seed: number = 17
): SnowBank {
  const count = Math.max(8, Math.floor(binCount));
  const bins = new Float32Array(count);
  const baseFill = Math.max(0.05, Math.min(0.95, initialFillRatio));

  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    // Courbes naturelles avec légères ondulations et bords légèrement plus doux
    const waveA = Math.sin(t * Math.PI * 2.2 + seed * 0.7) * 0.16;
    const waveB = Math.sin(t * Math.PI * 5.1 + seed * 1.9) * 0.08;
    const waveC = (seededNoise(i, seed) - 0.5) * 0.05;
    const edgeSoft = 0.78 + 0.22 * Math.sin(t * Math.PI);
    const ratio = Math.max(0.14, Math.min(0.92, (baseFill + waveA + waveB + waveC) * edgeSoft));
    bins[i] = ratio * maxHeight;
  }

  return {
    bins,
    maxHeight,
    seed,
    phase: 0,
    targetFillRatio: baseFill,
  };
}

/**
 * Ajoute localement de la neige avec un noyau gaussien doux.
 */
export function depositSnow(bank: SnowBank, normalizedX: number, amount: number): void {
  if (amount <= 0) return;
  const n = bank.bins.length;
  const center = Math.max(0, Math.min(1, normalizedX)) * (n - 1);
  const radius = 2.6;
  const twoSigmaSq = 2 * 1.25 * 1.25;
  const start = Math.max(0, Math.floor(center - radius));
  const end = Math.min(n - 1, Math.ceil(center + radius));

  for (let i = start; i <= end; i++) {
    const d = i - center;
    const w = Math.exp(-(d * d) / twoSigmaSq);
    bank.bins[i] = Math.min(bank.maxHeight, bank.bins[i] + amount * w);
  }
}

/**
 * Fait évoluer le banc de neige :
 * 1. Ré-accumulation légère vers la hauteur de croisière
 * 2. Glissement latéral conservatif sous l'effet de l'inclinaison (tilt)
 * 3. Lissage naturel par angle de repos (effet poudreuse veloutée)
 */
export function stepSnowBankPhysics(bank: SnowBank, opts: SnowBankStepOptions): void {
  const dt = Math.max(0, Math.min(0.06, opts.dt));
  if (dt === 0) return;

  const { bins, maxHeight } = bank;
  const n = bins.length;
  const tilt = Math.max(-1, Math.min(1, opts.tilt));
  const accumulateRate = opts.accumulateRate ?? maxHeight * 0.085;
  const reposeSlope = opts.reposeSlope ?? maxHeight * 0.095;
  const driftStrength = opts.driftStrength ?? 5.6;
  const smoothing = opts.smoothing ?? 0.34;

  bank.phase += dt;

  // 1. Accumulation douce vers un plafond organique pour se reconstituer après une secousse
  if (accumulateRate > 0) {
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const localWave =
        0.88 +
        0.16 * Math.sin(t * Math.PI * 2.4 + bank.seed * 0.7) +
        0.07 * Math.sin(t * Math.PI * 5.2 + bank.seed * 1.9);
      const target = Math.min(maxHeight * 0.9, maxHeight * bank.targetFillRatio * localWave);
      if (bins[i] < target) {
        const deficitFactor = Math.min(1, (target - bins[i]) / Math.max(1, maxHeight * 0.5));
        bins[i] = Math.min(target, bins[i] + accumulateRate * (0.35 + deficitFactor) * dt);
      }
    }
  }

  // 2. Glissement latéral conservatif dirigé par le tilt du téléphone
  const absTilt = Math.abs(tilt);
  if (absTilt > 0.04) {
    const dir = tilt > 0 ? 1 : -1;
    const effective = (absTilt - 0.04) / 0.96;
    const delta = new Float32Array(n);
    const rate = Math.min(0.45, effective * driftStrength * dt);

    for (let i = 0; i < n; i++) {
      const next = i + dir;
      if (next < 0 || next >= n) continue;
      // La neige au sommet des bosses glisse plus vite que la croûte collée en bas
      const headroom = Math.max(0, maxHeight - bins[next]);
      if (headroom <= 0.01) continue;
      const mobile = Math.max(0, bins[i] - maxHeight * 0.04);
      const flow = Math.min(mobile * rate, headroom * 0.42);
      delta[i] -= flow;
      delta[next] += flow;
    }

    for (let i = 0; i < n; i++) {
      bins[i] = Math.max(0, Math.min(maxHeight, bins[i] + delta[i]));
    }
  }

  // 3. Relaxation de l'angle de repos (évite les pics rigides et garde des courbes soyeuses)
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < n - 1; i++) {
      const diff = bins[i] - bins[i + 1];
      if (Math.abs(diff) > reposeSlope) {
        const excess = (Math.abs(diff) - reposeSlope) * smoothing;
        const sign = diff > 0 ? 1 : -1;
        bins[i] = Math.max(0, Math.min(maxHeight, bins[i] - excess * sign));
        bins[i + 1] = Math.max(0, Math.min(maxHeight, bins[i + 1] + excess * sign));
      }
    }
  }
}

/**
 * Calcule le centre de gravité normalisé [0, 1] de la masse de neige (utile pour les tests).
 */
export function computeSnowMassCenter(bank: SnowBank): number {
  let total = 0;
  let weighted = 0;
  const n = bank.bins.length;
  for (let i = 0; i < n; i++) {
    total += bank.bins[i];
    weighted += bank.bins[i] * (i / (n - 1));
  }
  return total > 0 ? weighted / total : 0.5;
}

/**
 * Effet "boule à neige" : fait éclater une grande partie du banc de neige
 * et retourne les particules éjectées vers le haut avec tourbillon latéral.
 */
export function shatterSnowBankOnShake(
  bank: SnowBank,
  intensity: number = 1,
  maxParticles: number = 44
): SnowBurstParticleSpec[] {
  const power = Math.max(0.4, Math.min(1.8, intensity));
  const keepRatio = Math.max(0.14, 0.36 - 0.14 * power);
  const particles: SnowBurstParticleSpec[] = [];
  const n = bank.bins.length;

  let releasedTotal = 0;
  for (let i = 0; i < n; i++) {
    const oldVal = bank.bins[i];
    const newVal = oldVal * keepRatio * (0.85 + Math.random() * 0.3);
    releasedTotal += Math.max(0, oldVal - newVal);
    bank.bins[i] = Math.max(bank.maxHeight * 0.05, newVal);
  }

  const count = Math.min(
    maxParticles,
    Math.max(12, Math.round((releasedTotal / Math.max(1, bank.maxHeight)) * 3.4 * power))
  );

  for (let i = 0; i < count; i++) {
    const normX = Math.max(0.02, Math.min(0.98, i / count + (Math.random() - 0.5) * 0.06));
    const speedUp = (52 + Math.random() * 98) * (0.75 + 0.35 * power);
    const swirlX = (Math.random() - 0.5) * 140 * (0.75 + 0.3 * power);
    particles.push({
      normX,
      vx: swirlX,
      vy: -speedUp,
      radius: 1.4 + Math.random() * 3.1,
      alpha: 0.72 + Math.random() * 0.28,
      isGlint: Math.random() < 0.22,
    });
  }

  return particles;
}

/**
 * Trace le chemin Bézier lissé du banc de neige depuis le bas vers le haut.
 */
function traceSmoothBankPath(
  ctx: CanvasRenderingContext2D,
  bins: Float32Array,
  width: number,
  baselineY: number,
  scaleY: number,
  offsetY: number = 0,
  invertDownward: boolean = false
): void {
  const n = bins.length;
  const dir = invertDownward ? 1 : -1;
  const stepX = width / (n - 1);

  ctx.beginPath();
  ctx.moveTo(0, baselineY);
  const y0 = baselineY + dir * (bins[0] * scaleY + offsetY);
  ctx.lineTo(0, y0);

  for (let i = 0; i < n - 1; i++) {
    const x1 = i * stepX;
    const y1 = baselineY + dir * (bins[i] * scaleY + offsetY);
    const x2 = (i + 1) * stepX;
    const y2 = baselineY + dir * (bins[i + 1] * scaleY + offsetY);
    const midX = (x1 + x2) * 0.5;
    const midY = (y1 + y2) * 0.5;
    ctx.quadraticCurveTo(x1, y1, midX, midY);
  }

  const lastY = baselineY + dir * (bins[n - 1] * scaleY + offsetY);
  ctx.lineTo(width, lastY);
  ctx.lineTo(width, baselineY);
  ctx.closePath();
}

function strokeSmoothBankCrest(
  ctx: CanvasRenderingContext2D,
  bins: Float32Array,
  width: number,
  baselineY: number,
  scaleY: number,
  offsetY: number = 0,
  invertDownward: boolean = false
): void {
  const n = bins.length;
  const dir = invertDownward ? 1 : -1;
  const stepX = width / (n - 1);

  ctx.beginPath();
  ctx.moveTo(0, baselineY + dir * (bins[0] * scaleY + offsetY));

  for (let i = 0; i < n - 1; i++) {
    const x1 = i * stepX;
    const y1 = baselineY + dir * (bins[i] * scaleY + offsetY);
    const x2 = (i + 1) * stepX;
    const y2 = baselineY + dir * (bins[i + 1] * scaleY + offsetY);
    const midX = (x1 + x2) * 0.5;
    const midY = (y1 + y2) * 0.5;
    ctx.quadraticCurveTo(x1, y1, midX, midY);
  }

  ctx.lineTo(width, baselineY + dir * (bins[n - 1] * scaleY + offsetY));
  ctx.stroke();
}

export interface RenderSnowBankOptions {
  /** Y de la base sur laquelle la neige repose */
  baselineY: number;
  /** True si la neige s'accroche depuis le bord supérieur vers le bas (ex. sommet de modale) */
  hanging?: boolean;
  /** Afficher une seconde couche arrière légèrement bleutée pour le relief */
  withBackLayer?: boolean;
  /** Afficher les micro-scintillements de givre le long de la crête */
  withGlints?: boolean;
  /** Temps en secondes pour faire scintiller les micro-cristaux */
  timeSec?: number;
  /** Multiplicateur d'opacité global */
  opacity?: number;
}

/**
 * Dessine un banc de neige réaliste avec volume, dégradé froid, liseré spéculaire
 * et micro-cristaux scintillants.
 */
export function renderSnowBankToCanvas(
  ctx: CanvasRenderingContext2D,
  bank: SnowBank,
  width: number,
  opts: RenderSnowBankOptions
): void {
  const {
    baselineY,
    hanging = false,
    withBackLayer = true,
    withGlints = true,
    timeSec = 0,
    opacity = 1,
  } = opts;

  ctx.save();
  ctx.globalAlpha = opacity;

  // 1. Couche de profondeur bleutée à l'arrière
  if (withBackLayer) {
    traceSmoothBankPath(ctx, bank.bins, width, baselineY, 1.18, 1.5, hanging);
    const gradBack = ctx.createLinearGradient(
      0,
      hanging ? baselineY : baselineY - bank.maxHeight * 1.25,
      0,
      hanging ? baselineY + bank.maxHeight * 1.25 : baselineY
    );
    if (hanging) {
      gradBack.addColorStop(0, 'rgba(219, 234, 254, 0.78)');
      gradBack.addColorStop(0.55, 'rgba(186, 230, 253, 0.45)');
      gradBack.addColorStop(1, 'rgba(125, 211, 252, 0.14)');
    } else {
      gradBack.addColorStop(0, 'rgba(224, 242, 254, 0.85)');
      gradBack.addColorStop(0.55, 'rgba(186, 230, 253, 0.62)');
      gradBack.addColorStop(1, 'rgba(125, 211, 252, 0.25)');
    }
    ctx.fillStyle = gradBack;
    ctx.fill();
  }

  // 2. Couche principale de neige fraîche veloutée
  ctx.save();
  ctx.shadowColor = 'rgba(56, 189, 248, 0.34)';
  ctx.shadowBlur = 7;
  ctx.shadowOffsetY = hanging ? 2 : -1;

  traceSmoothBankPath(ctx, bank.bins, width, baselineY, 1, 0, hanging);
  const gradFront = ctx.createLinearGradient(
    0,
    hanging ? baselineY : baselineY - bank.maxHeight,
    0,
    hanging ? baselineY + bank.maxHeight : baselineY
  );
  if (hanging) {
    gradFront.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
    gradFront.addColorStop(0.45, 'rgba(240, 249, 255, 0.9)');
    gradFront.addColorStop(1, 'rgba(186, 230, 253, 0.56)');
  } else {
    gradFront.addColorStop(0, 'rgba(255, 255, 255, 0.99)');
    gradFront.addColorStop(0.54, 'rgba(240, 249, 255, 0.96)');
    gradFront.addColorStop(1, 'rgba(186, 230, 253, 0.84)');
  }
  ctx.fillStyle = gradFront;
  ctx.fill();
  ctx.restore();

  // 3. Arête lumineuse blanche (specular ridge)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.lineWidth = hanging ? 1.2 : 1.8;
  strokeSmoothBankCrest(ctx, bank.bins, width, baselineY, 1, 0, hanging);

  // 4. Micro-grain et reflets de cristaux de givre le long du relief
  if (withGlints) {
    const n = bank.bins.length;
    const stepX = width / (n - 1);
    const dir = hanging ? 1 : -1;

    for (let i = 1; i < n - 1; i += 3) {
      const h = bank.bins[i];
      if (h < bank.maxHeight * 0.14) continue;
      const noise = seededNoise(i * 7, bank.seed);
      const pulse = 0.5 + 0.5 * Math.sin(timeSec * (1.8 + noise * 2.2) + noise * 12);
      const glintAlpha = pulse > 0.72 ? (pulse - 0.72) / 0.28 : 0.08;
      const x = i * stepX;
      const y = baselineY + dir * h * (0.55 + noise * 0.35);

      ctx.fillStyle = `rgba(255, 255, 255, ${(0.35 + glintAlpha * 0.65).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, pulse > 0.85 ? 1.7 : 0.9, 0, Math.PI * 2);
      ctx.fill();

      if (pulse > 0.9) {
        ctx.strokeStyle = `rgba(186, 230, 253, ${(glintAlpha * 0.85).toFixed(3)})`;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(x - 3.6, y);
        ctx.lineTo(x + 3.6, y);
        ctx.moveTo(x, y - 3.6);
        ctx.lineTo(x, y + 3.6);
        ctx.stroke();
      }
    }
  }

  ctx.restore();
}

/**
 * Pré-rend un sprite de flocon haute netteté sur canvas hors écran
 * pour un rendu fluide à 60 FPS sans recalculer les géométries.
 */
export function createSnowflakeSprite(
  size: number,
  variant: SnowflakeSpriteVariant
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.42;

  if (variant === 'powder') {
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
    grad.addColorStop(0.45, 'rgba(224, 242, 254, 0.55)');
    grad.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    return canvas;
  }

  if (variant === 'soft') {
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.32, 'rgba(240, 249, 255, 0.92)');
    grad.addColorStop(0.66, 'rgba(186, 230, 253, 0.42)');
    grad.addColorStop(1, 'rgba(125, 211, 252, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    return canvas;
  }

  if (variant === 'festiveStar') {
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 1.1);
    glow.addColorStop(0, 'rgba(255, 251, 235, 1)');
    glow.addColorStop(0.35, 'rgba(253, 224, 71, 0.55)');
    glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(254, 243, 199, 0.95)';
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1.2, size * 0.042);

    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 4;
      const len = i % 2 === 0 ? r * 0.88 : r * 0.5;
      ctx.beginPath();
      ctx.moveTo(cx - Math.cos(angle) * len, cy - Math.sin(angle) * len);
      ctx.lineTo(cx + Math.cos(angle) * len, cy + Math.sin(angle) * len);
      ctx.stroke();
    }

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(1.5, size * 0.065), 0, Math.PI * 2);
    ctx.fill();
    return canvas;
  }

  // Cristal dendritique réaliste à 6 branches symétriques
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 1.08);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
  halo.addColorStop(0.55, 'rgba(186, 230, 253, 0.2)');
  halo.addColorStop(1, 'rgba(125, 211, 252, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.08, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const armW = Math.max(1.2, size * 0.046);
  const barbW = Math.max(0.95, size * 0.032);

  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);

    // Branche principale
    ctx.lineWidth = armW;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r * 0.92);
    ctx.stroke();

    // Ramifications dendritiques (2 étages + micro pointe)
    ctx.lineWidth = barbW;
    const tiers = [
      { y: -r * 0.42, len: r * 0.31, angle: Math.PI / 3.15 },
      { y: -r * 0.68, len: r * 0.21, angle: Math.PI / 3.25 },
      { y: -r * 0.84, len: r * 0.11, angle: Math.PI / 3.4 },
    ];
    for (const tier of tiers) {
      const dx = Math.sin(tier.angle) * tier.len;
      const dy = Math.cos(tier.angle) * tier.len;
      ctx.beginPath();
      ctx.moveTo(-dx, tier.y - dy);
      ctx.lineTo(0, tier.y);
      ctx.lineTo(dx, tier.y - dy);
      ctx.stroke();
    }

    ctx.restore();
  }

  // Anneau hexagonal central délicat
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.9)';
  ctx.lineWidth = barbW;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 - Math.PI / 6;
    const hr = r * 0.2;
    const hx = Math.cos(a) * hr;
    const hy = Math.sin(a) * hr;
    if (i === 0) ctx.moveTo(hx, hy);
    else ctx.lineTo(hx, hy);
  }
  ctx.closePath();
  ctx.stroke();

  // Cœur blanc glacé
  ctx.fillStyle = 'rgba(255, 255, 255, 0.98)';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1.4, size * 0.055), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  return canvas;
}
