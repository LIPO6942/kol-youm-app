import { NextRequest, NextResponse } from 'next/server';
import { getFirestore, collection, query, where, getDocs, doc, updateDoc, arrayUnion } from 'firebase/firestore';
import { initializeApp, getApps, getApp } from 'firebase/app';

const firebaseConfig = {
  apiKey: process.env.FIREBASE_API_KEY || process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.FIREBASE_AUTH_DOMAIN || process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.FIREBASE_STORAGE_BUCKET || process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.FIREBASE_APP_ID || process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const MOMENTY_API_KEY = process.env.MOMENTY_API_KEY;
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const db = getFirestore(app);

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-API-Key, Authorization',
  };
}

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders() });
}

export async function POST(request: NextRequest) {
  return handlePassportSync(request);
}

export async function PUT(request: NextRequest) {
  return handlePassportSync(request);
}

export async function PATCH(request: NextRequest) {
  return handlePassportSync(request);
}

/**
 * Endpoint dédié pour recevoir les pays visités depuis « Passeport Momenty »
 * (isolation stricte par userEmail et authentification X-API-Key).
 */
async function handlePassportSync(request: NextRequest) {
  try {
    const apiKey = request.headers.get('X-API-Key');
    if (MOMENTY_API_KEY && apiKey !== MOMENTY_API_KEY) {
      return NextResponse.json(
        { success: false, error: 'Clé API invalide' },
        { status: 401, headers: corsHeaders() }
      );
    }

    const body = await request.json();
    const userEmail = body?.userEmail || body?.email;
    if (!userEmail) {
      return NextResponse.json(
        { success: false, error: 'Le champ userEmail est obligatoire.' },
        { status: 400, headers: corsHeaders() }
      );
    }

    const rawCountries =
      body?.visitedCountries ||
      body?.passportCountries ||
      body?.countries ||
      (body?.country ? [body.country] : []);

    const countryNames: string[] = [];
    const seenKeys = new Set<string>();
    if (Array.isArray(rawCountries)) {
      for (const item of rawCountries) {
        const rawName =
          typeof item === 'string'
            ? item
            : typeof item?.name === 'string'
              ? item.name
              : typeof item?.country === 'string'
                ? item.country
                : typeof item?.label === 'string'
                  ? item.label
                  : '';
        const cleaned = rawName.trim();
        const key = cleaned.toLowerCase();
        if (cleaned.length >= 2 && !seenKeys.has(key)) {
          seenKeys.add(key);
          countryNames.push(cleaned);
        }
      }
    }

    if (countryNames.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Aucun nom de pays valide fourni.' },
        { status: 400, headers: corsHeaders() }
      );
    }

    const trimmedEmail = String(userEmail).trim();
    const lowerEmail = trimmedEmail.toLowerCase();
    const usersRef = collection(db, 'users');

    let matchedDoc: any = null;
    const qExact = query(usersRef, where('email', '==', trimmedEmail));
    const exactSnap = await getDocs(qExact);
    if (!exactSnap.empty) {
      matchedDoc = exactSnap.docs[0];
    } else if (lowerEmail !== trimmedEmail) {
      const qLower = query(usersRef, where('email', '==', lowerEmail));
      const lowerSnap = await getDocs(qLower);
      if (!lowerSnap.empty) {
        matchedDoc = lowerSnap.docs[0];
      }
    }
    if (!matchedDoc) {
      const allUsersSnap = await getDocs(usersRef);
      matchedDoc =
        allUsersSnap.docs.find(
          (d) => String(d.data()?.email || '').trim().toLowerCase() === lowerEmail
        ) || null;
    }

    if (!matchedDoc) {
      return NextResponse.json(
        { success: false, error: 'Utilisateur non trouvé' },
        { status: 404, headers: corsHeaders() }
      );
    }

    const userRef = doc(db, 'users', matchedDoc.id);
    const replaceMode = body?.action === 'replace';
    if (replaceMode) {
      await updateDoc(userRef, { momentyPassportCountries: countryNames });
    } else {
      await updateDoc(userRef, { momentyPassportCountries: arrayUnion(...countryNames) });
    }

    return NextResponse.json(
      {
        success: true,
        countriesCount: countryNames.length,
        countries: countryNames,
      },
      { headers: corsHeaders() }
    );
  } catch (err) {
    console.error('[External Passport API] Unexpected error:', err);
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Erreur interne du serveur' },
      { status: 500, headers: corsHeaders() }
    );
  }
}
