export interface BodyProfileParams {
  gender?: 'Homme' | 'Femme';
  heightCm?: number | null;
  weightKg?: number | null;
}

export function normalizeBodyMetrics(params: {
  heightCm?: number | null;
  weightKg?: number | null;
}): { heightCm?: number; weightKg?: number } {
  const h = Number(params.heightCm);
  const w = Number(params.weightKg);
  return {
    heightCm: Number.isFinite(h) && h >= 120 && h <= 230 ? Math.round(h) : undefined,
    weightKg: Number.isFinite(w) && w >= 35 && w <= 220 ? Math.round(w) : undefined,
  };
}

export function buildBodyProfileCacheToken(
  heightCm?: number | null,
  weightKg?: number | null
): string {
  const { heightCm: h, weightKg: w } = normalizeBodyMetrics({ heightCm, weightKg });
  if (!h && !w) return '';
  return `h${h || 0}_w${w || 0}`;
}

export function buildSilhouettePromptDescriptor(params: BodyProfileParams): string {
  const { heightCm, weightKg } = normalizeBodyMetrics(params);
  if (!heightCm && !weightKg) return '';

  const isFemale = params.gender === 'Femme';
  const parts: string[] = [];

  if (heightCm) {
    if (heightCm < (isFemale ? 158 : 168)) {
      parts.push(`short compact stature (around ${heightCm} cm)`);
    } else if (heightCm > (isFemale ? 174 : 186)) {
      parts.push(`tall long-limbed stature (around ${heightCm} cm)`);
    } else {
      parts.push(`average height (around ${heightCm} cm)`);
    }
  }

  if (heightCm && weightKg) {
    const heightM = heightCm / 100;
    const bmi = weightKg / (heightM * heightM);

    if (bmi < 18.5) {
      parts.push('slender, lean frame');
    } else if (bmi < 22.5) {
      parts.push('slim, balanced build');
    } else if (bmi < 25) {
      parts.push('well-proportioned average build');
    } else if (bmi < 28) {
      parts.push(
        isFemale
          ? 'medium-full curvy balanced silhouette'
          : 'solid, slightly broad-built silhouette'
      );
    } else if (bmi < 32) {
      parts.push(
        isFemale
          ? 'curvy, fuller figure with natural proportions'
          : 'broad-shouldered, sturdy fuller build'
      );
    } else {
      parts.push(
        isFemale
          ? 'plus-size, full-figured curvy silhouette with natural proportions'
          : 'plus-size, full-figured broad build with natural proportions'
      );
    }
  } else if (weightKg) {
    if (weightKg < (isFemale ? 52 : 63)) {
      parts.push('slim, light build');
    } else if (weightKg > (isFemale ? 78 : 94)) {
      parts.push('fuller, sturdy build with natural proportions');
    } else {
      parts.push('well-proportioned average build');
    }
  }

  return parts.join(', ');
}
