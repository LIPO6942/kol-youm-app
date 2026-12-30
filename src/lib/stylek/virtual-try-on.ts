import type { WardrobeItem } from '@/lib/firebase/firestore';
import {
  buildBodyProfileCacheToken,
  buildSilhouettePromptDescriptor,
} from '@/lib/stylek/body-profile';

export interface SmartWardrobeSelection {
  haut: WardrobeItem | null;
  bas: WardrobeItem | null;
  chaussures: WardrobeItem | null;
  accessoires: WardrobeItem | null;
}

export function getBestWardrobeImage(item: WardrobeItem): {
  url: string;
  isStudio: boolean;
  isApprovedStudio: boolean;
} {
  const t = item.productImageTransform;
  if (t?.status === 'ready' && t.transformedImageUrl) {
    return {
      url: t.transformedImageUrl,
      isStudio: true,
      isApprovedStudio: Boolean(t.approved),
    };
  }
  return {
    url: item.photoDataUri,
    isStudio: false,
    isApprovedStudio: false,
  };
}

export function resolvePreferredStyles(params: {
  dayPace?: 'Semaine' | 'Weekend';
  occasion?: string;
}): Array<WardrobeItem['style']> {
  const occ = String(params.occasion || '').toLowerCase();
  const isWorkOrChic =
    params.dayPace === 'Semaine' ||
    occ.includes('posé chic') ||
    occ.includes('pose chic') ||
    occ.includes('professionnel') ||
    occ.includes('bureau') ||
    occ.includes('travail') ||
    occ.includes('chic');

  if (isWorkOrChic) {
    return ['Professionnel', 'Chic', 'Décontracté', 'Sportif'];
  }
  return ['Décontracté', 'Sportif', 'Chic', 'Professionnel'];
}

function scoreWardrobeCandidate(
  item: WardrobeItem,
  preferredStyles: Array<WardrobeItem['style']>
): number {
  const styleIdx = preferredStyles.indexOf(item.style);
  const styleScore = styleIdx === -1 ? 0 : (preferredStyles.length - styleIdx) * 10;
  const imgMeta = getBestWardrobeImage(item);
  // Priorise fortement les pièces déjà détourées en studio fond blanc (bien meilleur rendu try-on)
  const studioBonus = imgMeta.isApprovedStudio ? 18 : imgMeta.isStudio ? 14 : 0;
  return styleScore + studioBonus;
}

/**
 * Sélectionne automatiquement la meilleure combinaison (haut / bas / chaussures / accessoires)
 * depuis le dressing réel selon le rythme (Semaine/Weekend), l'occasion et la qualité des photos studio.
 */
export function selectSmartWardrobeOutfit(
  wardrobe: WardrobeItem[] = [],
  options: {
    dayPace?: 'Semaine' | 'Weekend';
    occasion?: string;
    variationIndex?: number;
  } = {}
): SmartWardrobeSelection {
  const preferredStyles = resolvePreferredStyles(options);
  const vIdx = Math.max(0, Math.floor(options.variationIndex || 0));

  const pickBest = (type: WardrobeItem['type']): WardrobeItem | null => {
    const candidates = wardrobe
      .filter((w) => w.type === type && Boolean(w.photoDataUri))
      .sort((a, b) => {
        const scoreDiff =
          scoreWardrobeCandidate(b, preferredStyles) -
          scoreWardrobeCandidate(a, preferredStyles);
        if (scoreDiff !== 0) return scoreDiff;
        return (b.createdAt || 0) - (a.createdAt || 0);
      });
    if (candidates.length === 0) return null;
    // Rotation légère parmi les 3 meilleures pièces lorsque l'utilisateur change d'inspiration
    const topPool = candidates.slice(0, Math.min(3, candidates.length));
    return topPool[vIdx % topPool.length] || candidates[0];
  };

  return {
    haut: pickBest('haut'),
    bas: pickBest('bas'),
    chaussures: pickBest('chaussures'),
    accessoires: pickBest('accessoires'),
  };
}

export function buildVirtualTryOnCacheKey(params: {
  fullBodyPhotoUrl: string;
  closeupPhotoUrl?: string | null;
  useCloseupFace?: boolean;
  hautId?: string | null;
  basId?: string | null;
  chaussuresId?: string | null;
  dayPace?: string;
  occasion?: string;
  qualityMode?: 'max_fidelity' | 'fast';
  heightCm?: number;
  weightKg?: number;
}): string {
  const faceToken =
    params.useCloseupFace && params.closeupPhotoUrl
      ? `face_${params.closeupPhotoUrl.length}_${params.closeupPhotoUrl.slice(-24)}`
      : 'noface';
  const raw = [
    'vto_v3',
    params.qualityMode || 'max_fidelity',
    params.dayPace || '',
    params.occasion || '',
    buildBodyProfileCacheToken(params.heightCm, params.weightKg),
    `body_${params.fullBodyPhotoUrl.length}_${params.fullBodyPhotoUrl.slice(-32)}`,
    faceToken,
    params.hautId || 'none',
    params.basId || 'none',
    params.chaussuresId || 'none',
  ].join('|');
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return `kolyoum_vto_img_${hash.toString(36)}`;
}

export interface TryOnPromptSlot {
  inputIndex: number; // 1, 2, or 3
  role: 'haut' | 'bas' | 'chaussures';
  description?: string;
}

export function buildVirtualTryOnPrompt(params: {
  gender?: 'Homme' | 'Femme';
  dayPace?: 'Semaine' | 'Weekend';
  occasion?: string;
  weatherLabel?: string;
  slots: TryOnPromptSlot[];
  faceInputIndex?: number;
  extraShoeDescription?: string;
  accessoryNote?: string;
  heightCm?: number;
  weightKg?: number;
}): string {
  const occLower = String(params.occasion || '').toLowerCase();
  const weatherLower = String(params.weatherLabel || '').toLowerCase();
  const isWorkdaySmart =
    params.dayPace === 'Semaine' ||
    occLower.includes('posé chic') ||
    occLower.includes('pose chic') ||
    occLower.includes('professionnel') ||
    occLower.includes('bureau') ||
    occLower.includes('travail') ||
    occLower.includes('chic');
  const isCloudyOrRain =
    weatherLower.includes('nuage') ||
    weatherLower.includes('couvert') ||
    weatherLower.includes('pluie') ||
    weatherLower.includes('averse') ||
    weatherLower.includes('orage');

  const subjectWord = params.gender === 'Femme' ? 'woman' : 'man';

  const garmentLines = params.slots.map((slot) => {
    const labelSuffix = slot.description?.trim() ? ` (${slot.description.trim()})` : '';
    if (slot.role === 'haut') {
      return `Replace their upper-body clothing with the exact top/shirt/jacket shown in input_image_${slot.inputIndex}${labelSuffix}. Reproduce its exact color tone, surface weave/knit/grain texture, matte-or-gloss sheen, fabric thickness and weight, collar/neckline, placket, buttons, zippers, pockets, stitching, embroidery/logos, and original cut.`;
    }
    if (slot.role === 'bas') {
      return `Replace their lower-body clothing with the exact trousers/pants/skirt shown in input_image_${slot.inputIndex}${labelSuffix}. Reproduce its exact shade, denim/twill/wool/linen texture and weave, drape, waistband, pleats, seams, pockets, and hem length.`;
    }
    return `Replace their footwear with the exact shoes shown in input_image_${slot.inputIndex}${labelSuffix}. Reproduce exact color, leather/suede/canvas/mesh texture, sole profile, stitching, laces, and shape.`;
  });

  const textureLockLine =
    'FABRIC & TEXTURE FIDELITY (CRITICAL): Preserve the exact micro-texture, fabric weave, knit ribbing, denim twill, wool nap, linen slub, suede/leather grain, prints, stripes/checks, metallic hardware, seams, topstitching, and material sheen/matte finish directly from each garment reference photo. NEVER smooth out, blur, flatten, plasticize, or replace a textured fabric with generic plain cotton.';

  const hasShoePhoto = params.slots.some((s) => s.role === 'chaussures');
  const missingGarmentGuard = !params.slots.some((s) => s.role === 'bas')
    ? 'Keep natural tailored trousers matching the outfit style.'
    : !hasShoePhoto && params.extraShoeDescription?.trim()
      ? `Footwear: wear clean shoes matching this description: ${params.extraShoeDescription.trim()}.`
      : !hasShoePhoto
        ? 'Keep clean leather footwear matching the outfit style.'
        : '';

  const scene = isWorkdaySmart
    ? isCloudyOrRain
      ? 'Place the person standing naturally full-body head to toe on a refined modern city street with classic stone architecture under soft diffused natural overcast daylight.'
      : 'Place the person standing naturally full-body head to toe on an upscale modern urban avenue near office buildings in crisp natural morning daylight.'
    : isCloudyOrRain
      ? 'Place the person standing naturally full-body head to toe on a stylish urban street under soft natural daylight.'
      : 'Place the person standing naturally full-body head to toe outdoors in natural balanced daylight.';

  const accessoryLine = params.accessoryNote?.trim()
    ? `Subtle optional accessory cue: ${params.accessoryNote.trim()}.`
    : '';

  const silhouetteCue = buildSilhouettePromptDescriptor({
    gender: params.gender,
    heightCm: params.heightCm,
    weightKg: params.weightKg,
  });
  const bodyCueLine = silhouetteCue
    ? `SILHOUETTE MATCH: Keep garments tailored naturally to the user's real build (${silhouetteCue}) without slimming or altering body proportions.`
    : '';

  const hasCloseupFace = typeof params.faceInputIndex === 'number';
  const identityLine = hasCloseupFace
    ? `PRIMARY FACE IDENTITY LOCK (CRITICAL): Take the exact face, facial geometry, eyes, eyebrows, nose, lips, jawline, ears, cheekbones, beard/stubble or makeup, glasses if worn, exact hairline, hairstyle, skin tone, and apparent age strictly from the close-up portrait in input_image_${params.faceInputIndex}. DO NOT invent, beautify, smooth, or substitute a generic model face. Use input_image_0 ONLY for body proportions, posture, skin tone consistency, and stature.`
    : 'IDENTITY LOCK: Strictly preserve the exact face, facial features, expression, hairstyle, beard/makeup, skin tone, age, height, and natural body proportions of the person in input_image_0.';

  const framingLine = hasCloseupFace
    ? hasShoePhoto || params.extraShoeDescription?.trim()
      ? 'Full-length editorial fashion photography, head and feet completely visible inside frame, sharp well-lit face with clear facial resemblance to input_image_' +
        params.faceInputIndex +
        ', realistic fabric drape, shadows, folds, and contact shadows on the ground.'
      : `Medium full-length / three-quarter editorial fashion portrait (head to mid-calf clearly showing the top and trousers), keeping the face large, crisp, front-facing, and closely matching input_image_${params.faceInputIndex}, realistic fabric drape and natural lighting.`
    : 'Full-length editorial fashion photography, head and feet completely visible inside frame, realistic fabric drape, shadows, folds, and contact shadows on the ground.';

  return [
    hasCloseupFace
      ? `VIRTUAL TRY-ON PORTRAIT: Dress the exact ${subjectWord} whose face is in input_image_${params.faceInputIndex} and whose body build is in input_image_0 in the referenced wardrobe garments.`
      : `VIRTUAL TRY-ON PHOTOGRAPHY: Dress the exact ${subjectWord} from input_image_0 in the referenced wardrobe garments.`,
    identityLine,
    bodyCueLine,
    ...garmentLines,
    textureLockLine,
    missingGarmentGuard,
    accessoryLine,
    scene,
    framingLine,
    'STRICTLY ignore white studio backgrounds from garment reference images. NO extra people, NO different face, NO face blending, NO cropped head, NO duplicate garments, NO watermark, NO text, NO collage, NO deformed hands.',
  ]
    .filter(Boolean)
    .join(' ');
}
