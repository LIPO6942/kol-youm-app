/**
 * Gestionnaire de stockage persistant des images de tenues Stylek via IndexedDB.
 * Permet de conserver les visuels générés (Data URIs volumineux) sans être bloqué
 * par la limite stricte de 5 Mo de localStorage.
 */

const DB_NAME = 'kolyoum_stylek_images_v1';
const DB_VERSION = 1;
const STORE_NAME = 'outfit_images';

let dbInstance: IDBDatabase | null = null;
let dbPromise: Promise<IDBDatabase> | null = null;

function getDB(): Promise<IDBDatabase> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Window is undefined (SSR)'));
  }

  if (dbInstance) {
    return Promise.resolve(dbInstance);
  }

  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      try {
        const request = window.indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = (event) => {
          const db = (event.target as IDBOpenDBRequest).result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        };

        request.onsuccess = () => {
          dbInstance = request.result;
          resolve(request.result);
        };

        request.onerror = () => {
          console.warn('[Stylek Cache DB] Erreur ouverture IndexedDB:', request.error);
          reject(request.error);
        };
      } catch (err) {
        reject(err);
      }
    });
  }

  return dbPromise;
}

/**
 * Récupère une image sauvegardée par sa clé (cherche dans IndexedDB puis localStorage en repli).
 */
export async function getImageFromCache(key: string): Promise<string | null> {
  if (typeof window === 'undefined') return null;

  try {
    const db = await getDB();
    return await new Promise<string | null>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(key);

        req.onsuccess = () => {
          if (req.result && typeof req.result === 'string' && req.result.startsWith('data:image/')) {
            resolve(req.result);
          } else {
            // Repli vers localStorage si non trouvé dans IndexedDB
            try {
              const lsVal = localStorage.getItem(key);
              resolve(lsVal);
            } catch {
              resolve(null);
            }
          }
        };

        req.onerror = () => {
          try {
            resolve(localStorage.getItem(key));
          } catch {
            resolve(null);
          }
        };
      } catch {
        try {
          resolve(localStorage.getItem(key));
        } catch {
          resolve(null);
        }
      }
    });
  } catch {
    // Si IndexedDB indisponible, utiliser localStorage
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }
}

/**
 * Sauvegarde une image générée dans IndexedDB (espace illimité) et tente une copie dans localStorage.
 */
export async function saveImageToCache(key: string, dataUri: string): Promise<void> {
  if (typeof window === 'undefined' || !dataUri) return;

  // 1. Sauvegarde fiable dans IndexedDB
  try {
    const db = await getDB();
    await new Promise<void>((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.put(dataUri, key);

        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      } catch (err) {
        reject(err);
      }
    });
  } catch (err) {
    console.warn('[Stylek Cache DB] Erreur écriture IndexedDB:', err);
  }

  // 2. Sauvegarde opportuniste dans localStorage si le quota le permet
  try {
    localStorage.setItem(key, dataUri);
  } catch {
    // Quota localStorage dépassé : normal pour des images de haute qualité, IndexedDB assure la persistance
  }
}

/**
 * Supprime une image du cache (utile lors d'une régénération forcée).
 */
export async function removeImageFromCache(key: string): Promise<void> {
  if (typeof window === 'undefined') return;

  try {
    const db = await getDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(key);
  } catch {}

  try {
    localStorage.removeItem(key);
  } catch {}
}
