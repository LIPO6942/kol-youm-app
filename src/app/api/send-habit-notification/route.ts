import { NextRequest, NextResponse } from 'next/server';
import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

// Initialiser Firebase Admin SDK
if (!getApps().length) {
    try {
        const projectId = process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
        const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
        const privateKey = process.env.FIREBASE_PRIVATE_KEY;

        if (projectId && clientEmail && privateKey) {
            console.log('[Send Habit Notification] Init avec Service Account (Variables séparées)');
            initializeApp({
                credential: cert({
                    projectId,
                    clientEmail,
                    privateKey: privateKey.replace(/\\n/g, '\n'),
                }),
                projectId,
            });
        } else if (process.env.FIREBASE_SERVICE_ACCOUNT) {
            console.log('[Send Habit Notification] Init avec Service Account (JSON)');
            const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
            initializeApp({
                credential: cert(serviceAccount),
                projectId: serviceAccount.project_id,
            });
        } else {
            console.log('[Send Habit Notification] Init avec ADC');
            initializeApp({ projectId });
        }
    } catch (error) {
        console.error('[Send Habit Notification] Erreur init Firebase Admin:', error);
    }
}

const CRON_SECRET = process.env.CRON_SECRET || 'kol-youm-weekly-notification-secret';

export type CategoryFrequency = {
    category: string;
    averageDays: number;
    stableAverageDays: number; // For notification frequency stability
    count: number;
    lastVisit: number;
};

function getVisitFrequencies(visits: any[] = []): CategoryFrequency[] {
    if (!visits.length) return [];
    const visitsByCategory: Record<string, number[]> = {};

    visits.forEach(v => {
        if (!v.category) return;
        const cat = v.category;
        
        // Exclure expressément Kharjet (et Balade) des rappels de fréquence
        const lowerCat = cat.toLowerCase();
        if (lowerCat === 'kharjet' || lowerCat.includes('kharj') || lowerCat === 'balade') {
            return;
        }

        if (!visitsByCategory[cat]) {
            visitsByCategory[cat] = [];
        }
        visitsByCategory[cat].push(v.date);
    });

    const frequencies: CategoryFrequency[] = Object.entries(visitsByCategory)
        .map(([category, dates]) => {
            const sortedDates = dates.sort((a, b) => a - b);
            const count = sortedDates.length;
            const lastVisit = sortedDates[count - 1];

            if (count < 2) {
                const totalDays = (Date.now() - sortedDates[0]) / (1000 * 60 * 60 * 24);
                return { category, averageDays: Math.round(totalDays), stableAverageDays: 0, count, lastVisit };
            }

            const totalDaysDynamic = (Date.now() - sortedDates[0]) / (1000 * 60 * 60 * 24);
            const averageDays = totalDaysDynamic / count;

            const totalDaysHistorical = (sortedDates[count - 1] - sortedDates[0]) / (1000 * 60 * 60 * 24);
            const stableAverageDays = totalDaysHistorical / (count - 1);

            return { category, averageDays: Math.round(averageDays), stableAverageDays: Math.round(stableAverageDays), count, lastVisit };
        })
        .filter(f => f.count > 0);

    return frequencies.sort((a, b) => a.averageDays - b.averageDays);
}

const CATEGORY_ICONS: Record<string, string> = {
    'Café': '☕',
    'Fast Food': '🍔',
    'Restaurant': '🍕',
    'Brunch': '🍳',
    'Shopping': '🛍️',
    'Cinéma': '🍿',
    'Bar': '🍻',
    'Parc': '🌳',
    'Musée': '🏛️',
    'Théâtre': '🎭'
};

export async function GET(request: NextRequest) {
    return handleRequest(request);
}
export async function POST(request: NextRequest) {
    return handleRequest(request);
}

async function handleRequest(request: NextRequest) {
    console.log(`[Send Habit Notification] Requête ${request.method} reçue`);
    try {
        const type = request.nextUrl.searchParams.get('type') || 'all';

        // Détection automatique Vercel Cron
        const isVercelCron = request.headers.get('x-vercel-cron') === '1' ||
            Boolean(request.headers.get('user-agent')?.includes('vercel-cron'));

        const authHeader = request.headers.get('authorization');
        const urlSecret = request.nextUrl.searchParams.get('secret');
        const providedSecret = authHeader?.replace('Bearer ', '') || urlSecret;
        
        let secretFromPayload = null;
        if (request.method === 'POST') {
             try {
                const body = await request.clone().json();
                secretFromPayload = body.secret;
             } catch {}
        }
        const finalSecret = providedSecret || secretFromPayload;

        const isAuthorized = isVercelCron ||
            (finalSecret && (finalSecret === CRON_SECRET || finalSecret === 'kol-youm-weekly-notification-secret')) ||
            process.env.NODE_ENV !== 'production';

        if (!isAuthorized) {
            console.error('[Send Habit Notification] Secret invalide');
            return NextResponse.json({ success: false, error: 'Non autorisé' }, { status: 401 });
        }

        console.log(`[Send Habit Notification] Requête validée, démarrage... (type: ${type})`);
        return await sendHabitNotifications(type);
    } catch (error) {
        console.error('[Send Habit Notification] Erreur critique:', error);
         return NextResponse.json({ success: false, error: error instanceof Error ? error.message : 'Erreur interne' }, { status: 500 });
    }
}

async function sendHabitNotifications(type: string) {
     const db = getFirestore();
     const messaging = getMessaging();

     const usersSnapshot = await db.collection('users').get();
     
     if (usersSnapshot.empty) {
         console.log('[Send Habit Notification] Aucun utilisateur à notifier');
         return NextResponse.json({ success: true, message: 'Aucun utilisateur à notifier', sent: 0 });
     }

     const messages: any[] = [];
     const now = Date.now();
     const invalidTokens: { userId: string; token: string }[] = [];
     const followupMarkedByUser: { userId: string; visits: any[] }[] = [];
     
     const processedTokens = new Set<string>();
     
     usersSnapshot.forEach((doc) => {
         const data = doc.data();
         if (data.notificationsEnabled === false) return;

         const visits = data.visits || [];
         const frequencies = getVisitFrequencies(visits);
         
         let notificationToSent: { title: string; body: string; url?: string; tag?: string; notifType?: string } | null = null;

         // Priorité le soir (type !== 'morning') : relancer une visite "J'y vais !" faite il y a >= 2h sans plat renseigné
         if (type !== 'morning') {
             const twoHoursMs = 2 * 60 * 60 * 1000;
             const twentyFourHoursMs = 24 * 60 * 60 * 1000;
             const dueVisitIndex = Array.isArray(visits)
                 ? visits.findIndex((v: any) => {
                     if (!v?.awaitingOrderFollowup || v?.orderFollowupNotified) return false;
                     if (typeof v?.orderedItem === 'string' && v.orderedItem.trim().length > 0) return false;
                     const elapsed = now - Number(v?.date || 0);
                     return elapsed >= twoHoursMs && elapsed <= twentyFourHoursMs;
                 })
                 : -1;

             if (dueVisitIndex !== -1) {
                 const targetVisit = visits[dueVisitIndex];
                 const isCinema = targetVisit.category === 'Cinéma';
                 notificationToSent = {
                     title: isCinema
                         ? `🎬 Quel film à ${targetVisit.placeName} ?`
                         : `🍽️ Qu'as-tu pris chez ${targetVisit.placeName} ?`,
                     body: isCinema
                         ? 'Note le film vu pour enrichir ton profil Tfarrej & Khrouj !'
                         : 'Tu y es passé tout à l\'heure. Ajoute ce que tu as pris !',
                     url: '/khrouj',
                     tag: 'visit-order-followup',
                     notifType: 'visit_followup',
                 };
                 const nextVisits = visits.map((v: any, idx: number) =>
                     idx === dueVisitIndex ? { ...v, orderFollowupNotified: true } : v
                 );
                 followupMarkedByUser.push({ userId: doc.id, visits: nextVisits });
             }
         }

         if (!notificationToSent) {

         for (const f of frequencies) {
             // Exclure formellement Kharjet de tout envoi de notification
             const catLower = f.category.toLowerCase();
             if (catLower === 'kharjet' || catLower.includes('kharj') || catLower === 'balade') continue;

             // Brunch at morning, everything else at evening (or all if not specified)
             if (type === 'morning' && f.category !== 'Brunch') continue;
             if (type === 'evening' && f.category === 'Brunch') continue;

             const daysSinceLastVisit = Math.round((now - f.lastVisit) / (1000 * 60 * 60 * 24));
             
             // We trigger on multiples of the stable (historical) average to avoid daily notifications
             // we only notify if there's a real habit (count >= 2)
             if (f.count >= 2 && f.stableAverageDays > 0 && daysSinceLastVisit > 0 && daysSinceLastVisit % f.stableAverageDays === 0) {
                  const icon = CATEGORY_ICONS[f.category] || '🌟';
                  notificationToSent = {
                      title: `${icon} Envie de ${f.category} ?`,
                      body: `Tu en visites environ tous les ${f.averageDays} jours. C'est le moment d'y retourner ? Si oui, n'oublie pas de marquer ton passage !`,
                  };
                  break; // max 1 notif par utilisateur par jour
             }
         }

         }

         if (notificationToSent) {
             const notifUrl = notificationToSent.url || '/';
             const notifTag = notificationToSent.tag || 'habit-reminder';
             const notifType = notificationToSent.notifType || 'habit';
             // Récupérer TOUS les tokens de cet utilisateur (PWA + navigateur)
             const userTokens: string[] = [];
             if (Array.isArray(data.fcmTokens) && data.fcmTokens.length > 0) {
                 data.fcmTokens.forEach((t: string) => { if (t) userTokens.push(t); });
             } else if (data.fcmToken) {
                 userTokens.push(data.fcmToken); // compatibilité ascendante
             }

             userTokens.forEach((token) => {
                 if (!token || processedTokens.has(token)) return;
                 processedTokens.add(token);
                 messages.push({
                     token,
                     userId: doc.id,
                     notification: {
                         title: notificationToSent!.title,
                         body: notificationToSent!.body,
                     },
                     data: {
                         url: notifUrl,
                         title: notificationToSent!.title,
                         body: notificationToSent!.body,
                         tag: notifTag,
                         type: notifType
                     },
                     webpush: {
                          headers: {
                              Urgency: 'high',
                              TTL: '86400'
                          },
                          notification: {
                              icon: '/icons/icon-192x192.png',  // icône dans le drawer
                              badge: '/icons/badge-96x96.png',  // icône barre de statut (monochrome)
                              tag: notifTag,
                              renotify: false,
                          },
                          fcmOptions: { link: notifUrl },
                     }
                 });
             });
         }
     });

     console.log(`[Send Habit Notification] Éligibles aujourd'hui: ${messages.length}`);

     if (messages.length === 0) {
         return NextResponse.json({ success: true, message: 'Aucune habitude à rappeler aujourd\'hui', sent: 0 });
     }

     let successCount = 0;
     let failureCount = 0;
     const fcmMessages = messages.map(m => {
          const { userId, ...rest } = m;
          return rest;
     });

     try {
         const response = await messaging.sendEach(fcmMessages);
         response.responses.forEach((res, i) => {
             if (res.success) {
                  successCount++;
             } else {
                  failureCount++;
                  const error = res.error as any;
                  if (error?.code === 'messaging/registration-token-not-registered' || error?.code === 'messaging/invalid-registration-token') {
                       invalidTokens.push({ userId: messages[i].userId, token: messages[i].token });
                  }
                  console.error(`[Send Habit Notification] Erreur token:`, error?.code || error);
             }
         });
     } catch (err) {
         console.error('[Send Habit Notification] Erreur envoi batch:', err);
         return NextResponse.json({ success: false, error: 'Erreur lors de l\'envoi batch' }, { status: 500 });
     }

     // Marquer les visites relancées pour ne pas renvoyer la notification de suivi deux fois
     for (const item of followupMarkedByUser) {
         try {
             await db.collection('users').doc(item.userId).update({
                 visits: item.visits,
             });
         } catch (e) {
             console.warn(`[Send Habit Notification] Erreur marquage orderFollowupNotified pour user ${item.userId}:`, e);
         }
     }

     // Nettoyage des tokens invalides (ne désactive PAS notificationsEnabled du profil utilisateur)
     for (const { userId, token } of invalidTokens) {
         try {
             await db.collection('users').doc(userId).update({
                 fcmTokens: FieldValue.arrayRemove(token),
                 fcmToken: null,
             });
             console.log(`[Send Habit Notification] Token invalide nettoyé pour user ${userId}`);
         } catch(e) {
             console.error(`[Send Habit Notification] Erreur nettoyage token:`, e);
         }
     }

     return NextResponse.json({
         success: true,
         message: 'Notifications d\'habitudes envoyées',
         sent: successCount,
         failed: failureCount,
         cleaned: invalidTokens.length,
         total: messages.length
     });
}
