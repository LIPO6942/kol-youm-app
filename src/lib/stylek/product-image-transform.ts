export type GarmentSubType =
  | 'auto'
  | 'pantalon'
  | 'chemise'
  | 't-shirt'
  | 'veste'
  | 'chaussures'
  | 'accessoire';

export interface WardrobeGarmentAnalysis {
  detectedCategory: Exclude<GarmentSubType, 'auto'> | 'autre';
  garmentLabelFr: string;
  garmentLabelEn: string;
  dominantColors: string[];
  cutAndFit: string;
  fabricAndTexture: string;
  keyDetails: string[];
  hasPersonOrMannequin: boolean;
  bodyPartsVisible: string[];
  hiddenZonesToReconstruct: string[];
  originalBackground: string;
  productPromptEn: string;
  analyzerModel: string;
  usedFallback?: boolean;
}

export interface WardrobeTransformValidation {
  isolatedCleanly: boolean;
  mannequinRemoved: boolean;
  cleanWhiteBackground: boolean;
  shapePreserved: boolean;
  colorsFaithful: boolean;
  detailsPreserved: boolean;
  ecommerceRealistic: boolean;
  scoreOutOf7: number;
  verdict: 'approved_candidate' | 'needs_review' | 'rejected';
  issues: string[];
  summary: string;
  validatorModel: string;
  validatedAt: number;
}

export interface WardrobeProductTransform {
  status: 'ready' | 'failed';
  /** Nouvelle URL Cloudinary distincte de photoDataUri (jamais d'écrasement). */
  transformedImageUrl?: string;
  /** public_id Cloudinary dans kolyoum/wardrobe-studio/ pour suppression isolée. */
  transformedPublicId?: string;
  /** Indique si le fichier est persisté dans Cloudinary ou seulement en aperçu local. */
  storageBackend?: 'cloudinary' | 'inline-preview';
  /** Modèle génératif réellement utilisé (ex: @cf/black-forest-labs/flux-2-klein-4b). */
  engine: string;
  createdAt: number;
  durationMs?: number;
  /** Reste false tant que l'utilisateur n'a pas validé explicitement le rendu. */
  approved?: boolean;
  requestedSubType?: GarmentSubType;
  analysis?: WardrobeGarmentAnalysis;
  validation?: WardrobeTransformValidation;
  error?: string;
  isExperimental: true;
}

export const GARMENT_SUBTYPE_OPTIONS: Array<{
  value: GarmentSubType;
  label: string;
  wardrobeHint?: 'haut' | 'bas' | 'chaussures' | 'accessoires';
}> = [
  { value: 'auto', label: 'Auto (IA)' },
  { value: 'pantalon', label: 'Pantalon', wardrobeHint: 'bas' },
  { value: 'chemise', label: 'Chemise', wardrobeHint: 'haut' },
  { value: 't-shirt', label: 'T-shirt', wardrobeHint: 'haut' },
  { value: 'veste', label: 'Veste', wardrobeHint: 'haut' },
  { value: 'chaussures', label: 'Chaussures', wardrobeHint: 'chaussures' },
  { value: 'accessoire', label: 'Accessoire', wardrobeHint: 'accessoires' },
];

export const TRANSFORM_CLOUDINARY_FOLDER = 'kolyoum/wardrobe-studio';

/**
 * Construit une URL Cloudinary redimensionnée à la volée (sans altérer l'original).
 * Utile pour respecter le plafond 512x512 des entrées FLUX.2 sur Cloudflare Workers AI
 * et limiter les tokens consommés sur Groq Vision.
 */
export function buildCloudinaryVariantUrl(
  originalUrl: string,
  options: { maxDim: number; format?: 'png' | 'jpg'; quality?: string }
): string {
  if (!originalUrl || !originalUrl.startsWith('https://res.cloudinary.com/')) {
    return originalUrl;
  }
  const marker = '/image/upload/';
  const idx = originalUrl.indexOf(marker);
  if (idx === -1) return originalUrl;

  const prefix = originalUrl.slice(0, idx + marker.length);
  const rest = originalUrl.slice(idx + marker.length);
  const fmt = options.format || 'png';
  const quality = options.quality || 'q_auto:good';
  const transform = `c_limit,w_${options.maxDim},h_${options.maxDim},${quality},f_${fmt}`;
  return `${prefix}${transform}/${rest}`;
}

export function sanitizeTransformPublicId(itemId: string): string {
  const safeId = String(itemId || 'item')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 48);
  return `${safeId}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function buildGhostMannequinPrompt(params: {
  analysis?: WardrobeGarmentAnalysis | null;
  fallbackType: 'haut' | 'bas' | 'chaussures' | 'accessoires';
  style: string;
  requestedSubType?: GarmentSubType;
}): string {
  const { analysis, fallbackType, style, requestedSubType } = params;
  const subType =
    requestedSubType && requestedSubType !== 'auto'
      ? requestedSubType
      : analysis?.detectedCategory && analysis.detectedCategory !== 'autre'
        ? analysis.detectedCategory
        : fallbackType === 'bas'
          ? 'pantalon'
          : fallbackType === 'chaussures'
            ? 'chaussures'
            : fallbackType === 'accessoires'
              ? 'accessoire'
              : 'chemise';

  const typeInstructions: Record<string, string> = {
    pantalon:
      'Present the trousers/pants alone in a natural 3D ghost-mannequin standing shape with hollow inner waistband cleanly reconstructed, straight aligned legs, crisp creases, and natural soft drop shadow beneath the hems.',
    chemise:
      'Present the shirt alone as a 3D invisible/ghost mannequin e-commerce shot: button placket neat, collar standing naturally, inner back collar and neck lining seamlessly reconstructed where any neck or mannequin was removed, sleeves softly draped.',
    't-shirt':
      'Present the t-shirt alone as a 3D invisible/ghost mannequin studio packshot: natural chest and shoulder volume, cleanly reconstructed inner back neckline and hem shadow, zero wrinkles from hands or hangers.',
    veste:
      'Present the jacket/coat alone in a structured 3D ghost-mannequin silhouette: crisp shoulders, reconstructed inner lining and collar cavity, authentic lapels, zippers, pockets, and stitching preserved verbatim.',
    chaussures:
      'Present the shoe(s) alone as a clean studio e-commerce packshot on pure white seamless background, three-quarter product angle, no human feet, legs, socks, or shoe box, realistic grounded contact shadow.',
    accessoire:
      'Present the single accessory alone centered in a luxury e-commerce studio packshot on pure white seamless background, no hands, face, neck, ears, or props, crisp material reflections and soft studio contact shadow.',
  };

  const subjectLine = analysis?.garmentLabelEn
    ? `exact ${analysis.garmentLabelEn}`
    : `exact ${style.toLowerCase()} ${subType} garment`;

  const colorLine =
    analysis?.dominantColors && analysis.dominantColors.length > 0
      ? `Preserve the EXACT original colors: ${analysis.dominantColors.join(', ')}.`
      : 'Preserve the EXACT original colors and hue without shifting saturation or tint.';

  const fabricLine = analysis?.fabricAndTexture
    ? `Preserve the exact material and texture: ${analysis.fabricAndTexture}.`
    : 'Preserve the exact fabric weave, texture, seams, and matte/gloss finish.';

  const detailsLine =
    analysis?.keyDetails && analysis.keyDetails.length > 0
      ? `Keep all original details intact: ${analysis.keyDetails.join(', ')}.`
      : 'Keep every original button, seam, zipper, pocket, logo, print, lace, and stitch intact.';

  const removalLine = analysis?.hasPersonOrMannequin
    ? `Completely remove the person, mannequin, skin, and visible body parts (${(analysis.bodyPartsVisible || []).join(', ') || 'head, neck, arms, hands, legs, feet'}) and reconstruct any hidden garment regions (${(analysis.hiddenZonesToReconstruct || []).join(', ') || 'inner collar, back lining, covered waist'}).`
    : 'Remove any hanger, surface, clutter, props, shadows from the room, or mannequin parts completely.';

  const aiCustomPrompt = analysis?.productPromptEn?.trim()
    ? ` Additional garment cues: ${analysis.productPromptEn.trim()}.`
    : '';

  return [
    `EXACT 1:1 GARMENT IDENTITY PRESERVATION: Reproduce the exact same clothing item shown in input_image_0 as a single professional e-commerce catalog studio product photograph of the ${subjectLine}.`,
    'CRITICAL FIDELITY LOCK: Do NOT redesign, restyle, simplify, recolor, crop, or invent any element. Keep the EXACT neckline shape, sleeve length, hem cut, proportions, button count and spacing, zipper hardware, pocket placement, topstitching color, logos, embroidery, prints, stripes/checks count and alignment, and fabric weave identically to input_image_0.',
    removalLine,
    typeInstructions[subType] || typeInstructions.chemise,
    colorLine,
    fabricLine,
    detailsLine,
    'Place the isolated garment centered on a pure seamless solid white background (#FFFFFF) with generous clean margin around the product.',
    'Soft diffused commercial studio lighting, authentic 3D volume, crisp focus, natural subtle contact shadow underneath.',
    'STRICTLY NO person, NO model, NO mannequin, NO plastic torso, NO skin, NO face, NO hands, NO feet, NO hanger, NO original background, NO text, NO watermark, NO collage.',
    aiCustomPrompt,
  ]
    .filter(Boolean)
    .join(' ');
}

export function computeValidationVerdict(criteria: {
  isolatedCleanly: boolean;
  mannequinRemoved: boolean;
  cleanWhiteBackground: boolean;
  shapePreserved: boolean;
  colorsFaithful: boolean;
  detailsPreserved: boolean;
  ecommerceRealistic: boolean;
}): { scoreOutOf7: number; verdict: WardrobeTransformValidation['verdict'] } {
  const values = [
    criteria.isolatedCleanly,
    criteria.mannequinRemoved,
    criteria.cleanWhiteBackground,
    criteria.shapePreserved,
    criteria.colorsFaithful,
    criteria.detailsPreserved,
    criteria.ecommerceRealistic,
  ];
  const scoreOutOf7 = values.filter(Boolean).length;
  // Rejeté si mannequin toujours présent OU vêtement pas isolé / forme non fidèle / score <= 3
  if (!criteria.mannequinRemoved || !criteria.isolatedCleanly || !criteria.shapePreserved || scoreOutOf7 <= 3) {
    return { scoreOutOf7, verdict: 'rejected' };
  }
  if (scoreOutOf7 >= 6 && criteria.cleanWhiteBackground && criteria.colorsFaithful) {
    return { scoreOutOf7, verdict: 'approved_candidate' };
  }
  return { scoreOutOf7, verdict: 'needs_review' };
}

export function getValidationCriteriaLabels(v: WardrobeTransformValidation): Array<{
  key: keyof Pick<
    WardrobeTransformValidation,
    | 'isolatedCleanly'
    | 'mannequinRemoved'
    | 'cleanWhiteBackground'
    | 'shapePreserved'
    | 'colorsFaithful'
    | 'detailsPreserved'
    | 'ecommerceRealistic'
  >;
  label: string;
  passed: boolean;
}> {
  return [
    { key: 'isolatedCleanly', label: 'Vêtement isolé correctement', passed: v.isolatedCleanly },
    { key: 'mannequinRemoved', label: 'Mannequin / personne disparu', passed: v.mannequinRemoved },
    { key: 'cleanWhiteBackground', label: 'Fond blanc propre', passed: v.cleanWhiteBackground },
    { key: 'shapePreserved', label: 'Forme originale conservée', passed: v.shapePreserved },
    { key: 'colorsFaithful', label: 'Couleurs fidèles', passed: v.colorsFaithful },
    { key: 'detailsPreserved', label: 'Détails & texture préservés', passed: v.detailsPreserved },
    { key: 'ecommerceRealistic', label: 'Rendu réaliste e-commerce', passed: v.ecommerceRealistic },
  ];
}
