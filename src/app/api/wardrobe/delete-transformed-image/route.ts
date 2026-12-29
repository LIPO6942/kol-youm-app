import { NextResponse } from 'next/server';
import { v2 as cloudinary } from 'cloudinary';
import { TRANSFORM_CLOUDINARY_FOLDER } from '@/lib/stylek/product-image-transform';

export const runtime = 'nodejs';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

function extractPublicId(imageUrl: string): string | null {
  try {
    const url = new URL(imageUrl);
    if (url.hostname !== 'res.cloudinary.com') return null;
    const parts = url.pathname.split('/');
    const uploadIdx = parts.indexOf('upload');
    if (uploadIdx === -1) return null;
    let rest = parts.slice(uploadIdx + 1);
    if (rest[0] && /^v\d+$/.test(rest[0])) {
      rest = rest.slice(1);
    }
    const joined = rest.join('/');
    const dotIdx = joined.lastIndexOf('.');
    return dotIdx > 0 ? joined.slice(0, dotIdx) : joined;
  } catch {
    return null;
  }
}

/**
 * Supprime UNIQUEMENT une image transformée expérimentale dans `kolyoum/wardrobe-studio/`.
 * Refuse catégoriquement de supprimer l'image originale ou tout autre dossier Cloudinary.
 */
export async function POST(request: Request) {
  try {
    const { transformedImageUrl, transformedPublicId, originalImageUrl } = await request.json();

    if (!transformedImageUrl && !transformedPublicId) {
      return NextResponse.json(
        { success: false, error: 'Référence de l’image transformée manquante.' },
        { status: 400 }
      );
    }

    if (originalImageUrl && transformedImageUrl && transformedImageUrl === originalImageUrl) {
      return NextResponse.json(
        { success: false, error: 'Protection active : impossible de supprimer l’image originale.' },
        { status: 403 }
      );
    }

    const resolvedPublicId =
      typeof transformedPublicId === 'string' && transformedPublicId.trim()
        ? transformedPublicId.trim()
        : typeof transformedImageUrl === 'string'
          ? extractPublicId(transformedImageUrl)
          : null;

    // Si c'était un simple aperçu inline (data URI), rien à supprimer sur Cloudinary
    if (!resolvedPublicId && typeof transformedImageUrl === 'string' && transformedImageUrl.startsWith('data:image/')) {
      return NextResponse.json({ success: true, skippedRemote: true });
    }

    if (!resolvedPublicId || !resolvedPublicId.startsWith(`${TRANSFORM_CLOUDINARY_FOLDER}/`)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Protection active : seuls les fichiers du dossier expérimental peuvent être supprimés.',
        },
        { status: 403 }
      );
    }

    const result = await cloudinary.uploader.destroy(resolvedPublicId);
    if (result.result !== 'ok' && result.result !== 'not found') {
      throw new Error(result.result);
    }

    return NextResponse.json({ success: true, deletedPublicId: resolvedPublicId });
  } catch (err: any) {
    console.error('[DeleteTransformedImage] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Suppression Cloudinary impossible.' },
      { status: 500 }
    );
  }
}
