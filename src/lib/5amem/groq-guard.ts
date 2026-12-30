/**
 * Garde-fou léger côté serveur pour l'API Groq (free tier partagé par toute l'organisation).
 * - Circuit breaker 403/404 par modèle (6h) : évite de marteler des modèles retirés ou bloqués.
 * - Cooldown 429 par modèle (Retry-After ou 60s) : évite les rafales sur 8K TPM / 10 RPM.
 * - Déduplication des appels concurrents identiques (in-flight).
 */

const MODEL_ACCESS_BLOCK_MS = 6 * 60 * 60 * 1000; // 6 heures pour 403/404
const DEFAULT_RATE_LIMIT_MS = 60 * 1000; // 60 secondes pour 429
const MAX_RATE_LIMIT_MS = 5 * 60 * 1000; // plafond 5 minutes

interface ModelBlockState {
  blockedUntil: number;
  reason: 'forbidden_403' | 'not_found_404' | 'rate_limited_429';
}

const modelStates = new Map<string, ModelBlockState>();
const inFlightRequests = new Map<string, Promise<unknown>>();
const keyCooldowns = new Map<string, number>();

export function isGroqModelAvailable(model: string, now = Date.now()): boolean {
  const state = modelStates.get(model);
  if (!state) return true;
  if (now >= state.blockedUntil) {
    modelStates.delete(model);
    return true;
  }
  return false;
}

export function getGroqModelBlockInfo(
  model: string,
  now = Date.now()
): { reason: ModelBlockState['reason']; retryAfterSeconds: number } | null {
  const state = modelStates.get(model);
  if (!state) return null;
  if (now >= state.blockedUntil) {
    modelStates.delete(model);
    return null;
  }
  return {
    reason: state.reason,
    retryAfterSeconds: Math.max(1, Math.ceil((state.blockedUntil - now) / 1000)),
  };
}

export function recordGroqModelStatus(
  model: string,
  status: number,
  retryAfterHeader?: string | null,
  now = Date.now()
): void {
  if (status === 403) {
    modelStates.set(model, {
      blockedUntil: now + MODEL_ACCESS_BLOCK_MS,
      reason: 'forbidden_403',
    });
    return;
  }
  if (status === 404) {
    modelStates.set(model, {
      blockedUntil: now + MODEL_ACCESS_BLOCK_MS,
      reason: 'not_found_404',
    });
    return;
  }
  if (status === 429) {
    const parsedHeader = retryAfterHeader ? parseFloat(retryAfterHeader) : NaN;
    const headerMs =
      Number.isFinite(parsedHeader) && parsedHeader > 0
        ? Math.min(MAX_RATE_LIMIT_MS, Math.max(30_000, Math.ceil(parsedHeader * 1000)))
        : DEFAULT_RATE_LIMIT_MS;
    modelStates.set(model, {
      blockedUntil: now + headerMs,
      reason: 'rate_limited_429',
    });
    return;
  }
  if (status >= 200 && status < 300) {
    modelStates.delete(model);
  }
}

export function getNextRetryAfterSeconds(models: string[], now = Date.now()): number {
  let minSeconds = 0;
  for (const m of models) {
    const info = getGroqModelBlockInfo(m, now);
    if (!info) return 0;
    if (info.reason === 'rate_limited_429') {
      if (minSeconds === 0 || info.retryAfterSeconds < minSeconds) {
        minSeconds = info.retryAfterSeconds;
      }
    }
  }
  return minSeconds > 0 ? minSeconds : 90;
}

/**
 * Calcule un cooldown proportionné après un échec de génération :
 * - si tous les modèles sont bloqués (429/403/404), respecte le délai exact du garde-fou ;
 * - si au moins un modèle est sain mais qu'un 429/timeout/erreur réseau est survenu, 30s ;
 * - pour un simple rejet de validation/formatage JSON alors que Groq répond, 15s (anti-spam).
 */
export function computeCapsuleRetryCooldownSeconds(
  models: string[],
  failureTrace: string[],
  now = Date.now()
): number {
  const guardWaitSec = getNextRetryAfterSeconds(models, now);
  if (guardWaitSec > 0) return guardWaitSec;
  const hadTransientInfraIssue = failureTrace.some(
    (tag) =>
      tag.includes('rate_limited_429') ||
      tag.includes('timeout') ||
      tag.includes('network_error')
  );
  return hadTransientInfraIssue ? 20 : 10;
}

export function getKeyCooldownRemainingSeconds(key: string, now = Date.now()): number {
  const until = keyCooldowns.get(key);
  if (!until) return 0;
  if (now >= until) {
    keyCooldowns.delete(key);
    return 0;
  }
  return Math.max(1, Math.ceil((until - now) / 1000));
}

export function setKeyCooldown(key: string, seconds: number, now = Date.now()): void {
  const clamped = Math.max(10, Math.min(600, Math.round(seconds)));
  keyCooldowns.set(key, now + clamped * 1000);
}

export async function withInFlightDedup<T>(key: string, factory: () => Promise<T>): Promise<T> {
  const existing = inFlightRequests.get(key) as Promise<T> | undefined;
  if (existing) {
    return existing;
  }
  const promise = factory().finally(() => {
    inFlightRequests.delete(key);
  });
  inFlightRequests.set(key, promise);
  return promise;
}

/** Utilitaire pour tests unitaires */
export function __resetGroqGuardForTests(): void {
  modelStates.clear();
  inFlightRequests.clear();
  keyCooldowns.clear();
}
