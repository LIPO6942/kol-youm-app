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

/**
 * Demande la permission des capteurs de mouvement (iOS 13+ Safari).
 * Doit être appelé dans un geste utilisateur (ex. clic sur le bouton saisonnier).
 */
export async function requestSnowMotionPermission(): Promise<MotionPermissionState> {
  if (typeof window === 'undefined') return 'unsupported';

  const orient = getOrientationCtor();
  const motion = getMotionCtor();
  if (!orient && !motion) {
    cachedPermissionState = 'unsupported';
    return cachedPermissionState;
  }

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
    // Sur certains navigateurs desktop/privés, requestPermission peut lever sans bloquer
    cachedPermissionState = 'denied';
  }

  window.dispatchEvent(
    new CustomEvent<MotionPermissionState>(SNOW_MOTION_PERMISSION_EVENT, {
      detail: cachedPermissionState,
    })
  );
  return cachedPermissionState;
}

const SHAKE_GRAVITY = 9.81;
const SHAKE_THRESHOLD_LINEAR = 13.5; // m/s^2 sans gravité
const SHAKE_THRESHOLD_WITH_GRAVITY = 15.2; // |norme - 9.81|
const SHAKE_COOLDOWN_MS = 1200;

/**
 * Hook léger exposant :
 * - `tiltRef` : inclinaison normalisée [-1, +1] lue à 60 FPS sans re-render React
 * - `triggerShake` : déclenche manuellement l'effet "boule à neige"
 * - `onShakeCallback` : invoqué à chaque secousse détectée (accéléromètre ou event global)
 */
export function useSnowMotion(
  active: boolean,
  onShakeCallback?: (intensity: number) => void
) {
  const tiltRef = useRef<number>(0);
  const targetTiltRef = useRef<number>(0);
  const hasHardwareOrientationRef = useRef<boolean>(false);
  const lastShakeAtRef = useRef<number>(0);
  const onShakeRef = useRef(onShakeCallback);
  onShakeRef.current = onShakeCallback;

  const [permissionState, setPermissionState] = useState<MotionPermissionState>(() =>
    detectPermissionState()
  );

  const triggerShake = useCallback((intensity: number = 1) => {
    dispatchSnowShake(intensity);
  }, []);

  useEffect(() => {
    if (!active || typeof window === 'undefined') {
      tiltRef.current = 0;
      targetTiltRef.current = 0;
      return;
    }

    const currentPerm = detectPermissionState();
    setPermissionState(currentPerm);

    let rafId: number | null = null;
    const smoothTilt = () => {
      // Filtre passe-bas doux pour un glissement de neige naturel et sans saccades
      tiltRef.current += (targetTiltRef.current - tiltRef.current) * 0.14;
      if (Math.abs(tiltRef.current) < 0.002 && Math.abs(targetTiltRef.current) < 0.002) {
        tiltRef.current = 0;
      }
      rafId = window.requestAnimationFrame(smoothTilt);
    };
    rafId = window.requestAnimationFrame(smoothTilt);

    const handleOrientation = (event: DeviceOrientationEvent) => {
      if (typeof event.gamma !== 'number' || Number.isNaN(event.gamma)) return;
      hasHardwareOrientationRef.current = true;
      const gamma = event.gamma;
      // Zone morte pour éviter le tremblement au repos
      if (Math.abs(gamma) < 2) {
        targetTiltRef.current = 0;
        return;
      }
      const clamped = Math.max(-45, Math.min(45, gamma));
      const sign = clamped > 0 ? 1 : -1;
      targetTiltRef.current = sign * ((Math.abs(clamped) - 2) / 43);
    };

    const handleMotion = (event: DeviceMotionEvent) => {
      const now = Date.now();
      if (now - lastShakeAtRef.current < SHAKE_COOLDOWN_MS) return;

      let delta = 0;
      const lin = event.acceleration;
      if (
        lin &&
        typeof lin.x === 'number' &&
        typeof lin.y === 'number' &&
        typeof lin.z === 'number'
      ) {
        const mag = Math.sqrt(lin.x * lin.x + lin.y * lin.y + lin.z * lin.z);
        if (mag > SHAKE_THRESHOLD_LINEAR) {
          delta = mag / SHAKE_THRESHOLD_LINEAR;
        }
      } else {
        const acc = event.accelerationIncludingGravity;
        if (
          acc &&
          typeof acc.x === 'number' &&
          typeof acc.y === 'number' &&
          typeof acc.z === 'number'
        ) {
          const mag = Math.sqrt(acc.x * acc.x + acc.y * acc.y + acc.z * acc.z);
          const diff = Math.abs(mag - SHAKE_GRAVITY);
          if (diff > SHAKE_THRESHOLD_WITH_GRAVITY) {
            delta = diff / SHAKE_THRESHOLD_WITH_GRAVITY;
          }
        }
      }

      if (delta > 0) {
        lastShakeAtRef.current = now;
        dispatchSnowShake(Math.min(1.8, Math.max(0.75, delta)));
      }
    };

    // Fallback desktop très subtil au survol du pointeur si aucun capteur gyroscopique n'émet
    const handlePointerMove = (event: PointerEvent) => {
      if (hasHardwareOrientationRef.current) return;
      const w = Math.max(1, window.innerWidth);
      const norm = (event.clientX / w) * 2 - 1;
      targetTiltRef.current = norm * 0.36;
    };

    const handlePointerLeave = () => {
      if (!hasHardwareOrientationRef.current) {
        targetTiltRef.current = 0;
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
      window.addEventListener('devicemotion', handleMotion, { passive: true });
    };

    const detachSensors = () => {
      window.removeEventListener('deviceorientation', handleOrientation);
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

    if (currentPerm === 'granted') {
      attachSensors();
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('pointerleave', handlePointerLeave);
    window.addEventListener(SNOW_SHAKE_EVENT, handleShakeEvent);
    window.addEventListener(SNOW_MOTION_PERMISSION_EVENT, handlePermissionBroadcast);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      detachSensors();
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('pointerleave', handlePointerLeave);
      window.removeEventListener(SNOW_SHAKE_EVENT, handleShakeEvent);
      window.removeEventListener(SNOW_MOTION_PERMISSION_EVENT, handlePermissionBroadcast);
      tiltRef.current = 0;
      targetTiltRef.current = 0;
    };
  }, [active]);

  return {
    tiltRef,
    triggerShake,
    permissionState,
    supportsSensors: permissionState !== 'unsupported',
  };
}
