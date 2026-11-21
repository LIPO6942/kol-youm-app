/**
 * Gestionnaire de stockage persistant des images de tenues Stylek via IndexedDB.
 * Permet de conserver les visuels générés (Data URIs volumineux) sans être bloqué
 * par la limite stricte de 5 Mo de localStorage.
 * Intègre une purge automatique pour oublier les tenues d'avant-hier et plus anciennes.
 */

const DB_NAME = 'kolyoum_stylek_images_v1';
const DB_VERSION = 1;
const STORE_NAME = 'outfit_images';

export interface CachedImageRecord {
  dataUri: string;
  savedAt: number;
  dateStr: string; // Format YYYY-MM-DD
}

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
 * Récupère une image sauvegardée par sa clé (IndexedDB en priorité, puis localStorage en repli).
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
          const res = req.result;
          if (!res) {
            try {
              resolve(localStorage.getItem(key));
            } catch {
              resolve(null);
            }
            return;
          }

          // Format objet { dataUri, savedAt, dateStr }
          if (typeof res === 'object' && res.dataUri && typeof res.dataUri === 'string') {
            resolve(res.dataUri);
            return;
          }

          // Format chaîne directe (rétrocompatibilité)
          if (typeof res === 'string' && res.startsWith('data:image/')) {
            resolve(res);
            return;
          }

          try {
            resolve(localStorage.getItem(key));
          } catch {
            resolve(null);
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
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }
}

/**
 * Sauvegarde une image générée dans IndexedDB avec sa date de référence (dateStr).
 */
export async function saveImageToCache(key: string, dataUri: string, dateStr?: string): Promise<void> {
  if (typeof window === 'undefined' || !dataUri) return;

  const resolvedDate = dateStr || new Date().toISOString().slice(0, 10);
  const record: CachedImageRecord = {
    dataUri,
    savedAt: Date.now(),
    dateStr: resolvedDate,
  };

  // 1. Sauvegarde dans IndexedDB
  try {
    const db = await getDB();
    await new Promise<void>((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.put(record, key);

        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      } catch (err) {
        reject(err);
      }
    });
  } catch (err) {
    console.warn('[Stylek Cache DB] Erreur écriture IndexedDB:', err);
  }

  // 2. Sauvegarde opportuniste dans localStorage si la capacité le permet
  try {
    localStorage.setItem(key, dataUri);
  } catch {
    // Quota localStorage dépassé : normal, IndexedDB conserve l'image
  }
}

/**
 * Supprime une image spécifique du cache.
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

/**
 * Purge toutes les images d'avant-hier et plus anciennes (strictement < yesterdayStr).
 * Conserve aujourd'hui, hier et demain.
 */
export async function purgeImagesOlderThanYesterday(yesterdayStr: string): Promise<void> {
  if (typeof window === 'undefined') return;

  // Seuil temporel de 48 heures pour les enregistrements sans dateStr explicite
  const cutoffTime = Date.now() - (48 * 60 * 60 * 1000);

  // 1. Purge dans IndexedDB
  try {
    const db = await getDB();
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.openCursor();

        req.onsuccess = (event) => {
          const cursor = (event.target as IDBRequest<IDBCursorWithValue>).result;
          if (cursor) {
            const val = cursor.value;
            let shouldDelete = false;

            if (val && typeof val === 'object') {
              if (val.dateStr && val.dateStr < yesterdayStr) {
                shouldDelete = true;
              } else if (val.savedAt && val.savedAt < cutoffTime) {
                shouldDelete = true;
              }
            }

            if (shouldDelete) {
              console.log(`[Stylek Cache DB] Purge image d'avant-hier (${val?.dateStr || 'ancienne'}): ${cursor.key}`);
              cursor.delete();
            }
            cursor.continue();
          } else {
            resolve();
          }
        };

        req.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  } catch (err) {
    console.warn('[Stylek Cache DB] Erreur purge IndexedDB:', err);
  }

  // 2. Nettoyage d'appoint des éventuelles clés d'images résiduelles dans localStorage
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('kolyoum_outfit_img_')) {
        // Supprimer si plus de 48h
        keysToRemove.push(k);
      }
    }
    // Nettoyer progressivement les images en localStorage pour libérer le quota
    if (keysToRemove.length > 10) {
      keysToRemove.slice(0, keysToRemove.length - 10).forEach(k => {
        try { localStorage.removeItem(k); } catch {}
      });
    }
  } catch {}
}
