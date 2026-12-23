'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import {
  SNOW_SHAKE_EVENT,
  SNOW_MOTION_PERMISSION_EVENT,
  dispatchSnowShake,
} from '@/lib/season-utils';

export type MotionPermissionState =
  | 'unknown'
  | 'prompt'
  | 'granted'
  | 'denied'
  | 'unsupported';

export interface SnowMotionSnapshot {
  /** Inclinaison gauche/droite normalisée [-1, +1] (+1 = penché à droite) */
  tiltX: number;
  /** Inclinaison avant/arrière normalisée [-1, +1] (+1 = penché vers l'avant) */
  tiltY: number;
  /** Accélération latérale instantanée normalisée [-1, +1] (déplacement du téléphone) */
  accelX: number;
  /** Accélération verticale instantanée normalisée [-1, +1] */
  accelY: number;
}

interface IOSDeviceEventWithPermission {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

let cachedPermissionState: MotionPermissionState = 'unknown';

function getOrientationCtor(): IOSDeviceEventWithPermission | null {
  if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) return null;
  return window.DeviceOrientationEvent as unknown as IOSDeviceEventWithPermission;
}

function getMotionCtor(): IOSDeviceEventWithPermission | null {
  if (typeof window === 'undefined' || !('DeviceMotionEvent' in window)) return null;
  return window.DeviceMotionEvent as unknown as IOSDeviceEventWithPermission;
}

function detectPermissionState(): MotionPermissionState {
  if (cachedPermissionState === 'granted' || cachedPermissionState === 'denied') {
    return cachedPermissionState;
  }
  const orient = getOrientationCtor();
  const motion = getMotionCtor();
  if (!orient && !motion) return 'unsupported';
  if (
    typeof orient?.requestPermission === 'function' ||
    typeof motion?.requestPermission === 'function'
  ) {
    return 'prompt';
  }
  return 'granted';
}

function getScreenOrientationAngle(): number {
  if (typeof window === 'undefined') return 0;
  if (typeof window.screen?.orientation?.angle === 'number') {
    return window.screen.orientation.angle;
  }
  const legacy = (window as unknown as { orientation?: number }).orientation;
  return typeof legacy === 'number' ? legacy : 0;
}

let pendingPermissionRequest: Promise<MotionPermissionState> | null = null;

/**
 * Demande la permission des capteurs de mouvement (iOS 13+ Safari).
 * Doit être appelé dans un geste utilisateur (clic / touchend).
 */
export async function requestSnowMotionPermission(): Promise<MotionPermissionState> {
  if (typeof window === 'undefined') return 'unsupported';
  if (cachedPermissionState === 'granted' || cachedPermissionState === 'denied') {
    return cachedPermissionState;
  }
  if (pendingPermissionRequest) {
    return pendingPermissionRequest;
  }

  const orient = getOrientationCtor();
  const motion = getMotionCtor();
  if (!orient && !motion) {
    cachedPermissionState = 'unsupported';
    return cachedPermissionState;
  }

  pendingPermissionRequest = (async () => {
    try {
      let orientResult: 'granted' | 'denied' = 'granted';
      let motionResult: 'granted' | 'denied' = 'granted';

      if (typeof orient?.requestPermission === 'function') {
        orientResult = await orient.requestPermission();
      }
      if (typeof motion?.requestPermission === 'function') {
        motionResult = await motion.requestPermission();
      }

      cachedPermissionState =
        orientResult === 'granted' || motionResult === 'granted' ? 'granted' : 'denied';
    } catch {
      cachedPermissionState = 'denied';
    } finally {
      pendingPermissionRequest = null;
    }

    window.dispatchEvent(
      new CustomEvent<MotionPermissionState>(SNOW_MOTION_PERMISSION_EVENT, {
        detail: cachedPermissionState,
      })
    );
    return cachedPermissionState;
  })();

  return pendingPermissionRequest;
}

const SHAKE_GRAVITY = 9.81;
const SHAKE_THRESHOLD_LINEAR = 10.5; // Plus sensible pour déclencher au premier vrai shake
const SHAKE_THRESHOLD_WITH_GRAVITY = 12.0;
const SHAKE_COOLDOWN_MS = 900;

/**
 * Hook léger exposant :
 * - `tiltRef` : inclinaison gauche/droite [-1, +1] (compatibilité arrière)
 * - `motionRef` : inclinaison + translation instantanée 60 FPS (tiltX, tiltY, accelX, accelY)
 * - `triggerShake` : déclenche manuellement l'effet "boule à neige"
 * - `onShakeCallback` : invoqué à chaque secousse détectée
 */
export function useSnowMotion(
  active: boolean,
  onShakeCallback?: (intensity: number) => void
) {
  const tiltRef = useRef<number>(0);
  const motionRef = useRef<SnowMotionSnapshot>({
    tiltX: 0,
    tiltY: 0,
    accelX: 0,
    accelY: 0,
  });
  const targetTiltXRef = useRef<number>(0);
  const targetTiltYRef = useRef<number>(0);
  const targetAccelXRef = useRef<number>(0);
  const targetAccelYRef = useRef<number>(0);
  const gravRef = useRef<{ x: number; y: number; z: number }>({ x: 0, y: 0, z: 0 });
  const hasHardwareOrientationRef = useRef<boolean>(false);
  const lastShakeAtRef = useRef<number>(0);
  const onShakeRef = useRef(onShakeCallback);
  onShakeRef.current = onShakeCallback;

  const [permissionState, setPermissionState] = useState<MotionPermissionState>(() =>
    detectPermissionState()
  );

  const triggerShake = useCallback((intensity: number = 1) => {
    void requestSnowMotionPermission();
    dispatchSnowShake(intensity);
  }, []);

  useEffect(() => {
    if (!active || typeof window === 'undefined') {
      tiltRef.current = 0;
      targetTiltXRef.current = 0;
      targetTiltYRef.current = 0;
      targetAccelXRef.current = 0;
      targetAccelYRef.current = 0;
      motionRef.current.tiltX = 0;
      motionRef.current.tiltY = 0;
      motionRef.current.accelX = 0;
      motionRef.current.accelY = 0;
      return;
    }

    const currentPerm = detectPermissionState();
    setPermissionState(currentPerm);

    let rafId: number | null = null;
    const smoothLoop = () => {
      const m = motionRef.current;
      // Réponse nerveuse au mouvement du smartphone (pas de latence molle)
      m.tiltX += (targetTiltXRef.current - m.tiltX) * 0.22;
      m.tiltY += (targetTiltYRef.current - m.tiltY) * 0.18;
      m.accelX += (targetAccelXRef.current - m.accelX) * 0.34;
      m.accelY += (targetAccelYRef.current - m.accelY) * 0.34;

      // Retour progressif de l'impulsion latérale au repos
      targetAccelXRef.current *= 0.86;
      targetAccelYRef.current *= 0.86;

      if (Math.abs(m.tiltX) < 0.002 && Math.abs(targetTiltXRef.current) < 0.002) {
        m.tiltX = 0;
      }
      if (Math.abs(m.tiltY) < 0.002 && Math.abs(targetTiltYRef.current) < 0.002) {
        m.tiltY = 0;
      }
      if (Math.abs(m.accelX) < 0.005) m.accelX = 0;
      if (Math.abs(m.accelY) < 0.005) m.accelY = 0;

      tiltRef.current = m.tiltX;
      rafId = window.requestAnimationFrame(smoothLoop);
    };
    rafId = window.requestAnimationFrame(smoothLoop);

    const handleOrientation = (event: DeviceOrientationEvent) => {
      const rawGamma = typeof event.gamma === 'number' && !Number.isNaN(event.gamma) ? event.gamma : null;
      const rawBeta = typeof event.beta === 'number' && !Number.isNaN(event.beta) ? event.beta : null;
      if (rawGamma === null && rawBeta === null) return;
      hasHardwareOrientationRef.current = true;

      const angle = getScreenOrientationAngle();
      let g = rawGamma ?? 0;
      let b = (rawBeta ?? 45) - 45; // Angle naturel de lecture smartphone ~45°

      if (angle === 90) {
        const tmp = g;
        g = b;
        b = -tmp;
      } else if (angle === -90 || angle === 270) {
        const tmp = g;
        g = -b;
        b = tmp;
      } else if (angle === 180) {
        g = -g;
        b = -b;
      }

      // Zone morte réduite + amplitude [-28°, +28°] pour un effet dynamique dès une légère inclinaison
      if (Math.abs(g) < 1.5) {
        targetTiltXRef.current = 0;
      } else {
        const clampedX = Math.max(-28, Math.min(28, g));
        const signX = clampedX > 0 ? 1 : -1;
        targetTiltXRef.current = signX * ((Math.abs(clampedX) - 1.5) / 26.5);
      }

      if (Math.abs(b) < 3) {
        targetTiltYRef.current = 0;
      } else {
        const clampedY = Math.max(-32, Math.min(32, b));
        const signY = clampedY > 0 ? 1 : -1;
        targetTiltYRef.current = signY * ((Math.abs(clampedY) - 3) / 29);
      }
    };

    const handleMotion = (event: DeviceMotionEvent) => {
      const lin = event.acceleration;
      const acc = event.accelerationIncludingGravity;
      let ax = 0;
      let ay = 0;
      let shakeDelta = 0;

      if (
        lin &&
        typeof lin.x === 'number' &&
        typeof lin.y === 'number' &&
        typeof lin.z === 'number'
      ) {
        ax = lin.x;
        ay = lin.y;
        const mag = Math.sqrt(lin.x * lin.x + lin.y * lin.y + lin.z * lin.z);
        if (mag > SHAKE_THRESHOLD_LINEAR) {
          shakeDelta = mag / SHAKE_THRESHOLD_LINEAR;
        }
      } else if (
        acc &&
        typeof acc.x === 'number' &&
        typeof acc.y === 'number' &&
        typeof acc.z === 'number'
      ) {
        // Filtre passe-haut pour isoler le déplacement réel du téléphone de la gravité
        const gv = gravRef.current;
        gv.x = gv.x * 0.8 + acc.x * 0.2;
        gv.y = gv.y * 0.8 + acc.y * 0.2;
        gv.z = gv.z * 0.8 + acc.z * 0.2;
        ax = acc.x - gv.x;
        ay = acc.y - gv.y;

        const mag = Math.sqrt(acc.x * acc.x + acc.y * acc.y + acc.z * acc.z);
        const diff = Math.abs(mag - SHAKE_GRAVITY);
        if (diff > SHAKE_THRESHOLD_WITH_GRAVITY) {
          shakeDelta = diff / SHAKE_THRESHOLD_WITH_GRAVITY;
        }
      }

      // Convertit l'accélération physique en impulsion visuelle normalisée (suit le sens du téléphone)
      if (Math.abs(ax) > 0.65) {
        targetAccelXRef.current = Math.max(-1, Math.min(1, ax / 6.5));
      }
      if (Math.abs(ay) > 0.65) {
        targetAccelYRef.current = Math.max(-1, Math.min(1, -ay / 6.5));
      }

      const now = Date.now();
      if (shakeDelta > 0 && now - lastShakeAtRef.current >= SHAKE_COOLDOWN_MS) {
        lastShakeAtRef.current = now;
        dispatchSnowShake(Math.min(2.0, Math.max(0.95, shakeDelta)));
      }
    };

    // Fallback desktop fluide au mouvement de la souris si aucun capteur gyroscopique n'est présent
    const handlePointerMove = (event: PointerEvent) => {
      if (hasHardwareOrientationRef.current) return;
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      const normX = (event.clientX / w) * 2 - 1;
      const normY = (event.clientY / h) * 2 - 1;
      targetTiltXRef.current = normX * 0.65;
      targetTiltYRef.current = normY * 0.28;
      if (Math.abs(event.movementX) > 1) {
        targetAccelXRef.current = Math.max(-1, Math.min(1, event.movementX / 24));
      }
    };

    const handlePointerLeave = () => {
      if (!hasHardwareOrientationRef.current) {
        targetTiltXRef.current = 0;
        targetTiltYRef.current = 0;
      }
    };

    const handleShakeEvent = (event: Event) => {
      const custom = event as CustomEvent<{ intensity?: number }>;
      const intensity =
        typeof custom.detail?.intensity === 'number' ? custom.detail.intensity : 1;
      onShakeRef.current?.(intensity);
    };

    const attachSensors = () => {
      window.addEventListener('deviceorientation', handleOrientation, { passive: true });
      window.addEventListener('deviceorientationabsolute', handleOrientation as EventListener, {
        passive: true,
      });
      window.addEventListener('devicemotion', handleMotion, { passive: true });
    };

    const detachSensors = () => {
      window.removeEventListener('deviceorientation', handleOrientation);
      window.removeEventListener('deviceorientationabsolute', handleOrientation as EventListener);
      window.removeEventListener('devicemotion', handleMotion);
    };

    const handlePermissionBroadcast = (event: Event) => {
      const custom = event as CustomEvent<MotionPermissionState>;
      const nextState = custom.detail || detectPermissionState();
      setPermissionState(nextState);
      if (nextState === 'granted') {
        detachSensors();
        attachSensors();
      }
    };

    // Sur iOS 13+ après un rechargement avec l'hiver déjà activé :
    // débloquer automatiquement les capteurs dès le premier geste tactile utilisateur.
    const handleFirstGestureUnlock = () => {
      window.removeEventListener('touchend', handleFirstGestureUnlock);
      window.removeEventListener('click', handleFirstGestureUnlock);
      if (detectPermissionState() === 'prompt') {
        void requestSnowMotionPermission();
      }
    };

    if (currentPerm === 'granted') {
      attachSensors();
    } else if (currentPerm === 'prompt') {
      window.addEventListener('touchend', handleFirstGestureUnlock, { passive: true, once: true });
      window.addEventListener('click', handleFirstGestureUnlock, { passive: true, once: true });
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('pointerleave', handlePointerLeave);
    window.addEventListener(SNOW_SHAKE_EVENT, handleShakeEvent);
    window.addEventListener(SNOW_MOTION_PERMISSION_EVENT, handlePermissionBroadcast);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      detachSensors();
      window.removeEventListener('touchend', handleFirstGestureUnlock);
      window.removeEventListener('click', handleFirstGestureUnlock);
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('pointerleave', handlePointerLeave);
      window.removeEventListener(SNOW_SHAKE_EVENT, handleShakeEvent);
      window.removeEventListener(SNOW_MOTION_PERMISSION_EVENT, handlePermissionBroadcast);
      tiltRef.current = 0;
      targetTiltXRef.current = 0;
      targetTiltYRef.current = 0;
      targetAccelXRef.current = 0;
      targetAccelYRef.current = 0;
      motionRef.current.tiltX = 0;
      motionRef.current.tiltY = 0;
      motionRef.current.accelX = 0;
      motionRef.current.accelY = 0;
    };
  }, [active]);

  return {
    tiltRef,
    motionRef,
    triggerShake,
    permissionState,
    supportsSensors: permissionState !== 'unsupported',
  };
}
