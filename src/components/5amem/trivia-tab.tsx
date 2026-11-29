'use client';

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import Image from 'next/image';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/use-auth';
import { 
  addTriviaFeedback, 
  type TriviaFeedback, 
  getCommunityTrivia, 
  addCommunityTrivia 
} from '@/lib/firebase/firestore';
import { generateAndSaveTrivia } from '@/app/actions/generate-trivia';
import { getCommunityTriviaAction } from '@/app/actions/get-community-trivia';
import { STATIC_TRIVIA_DATABASE, type TriviaItem } from '@/lib/5amem/trivia-database';
import { useToast } from '@/hooks/use-toast';
import { Sparkles, Lightbulb, Loader2, BookOpen } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function TriviaTab() {
  const searchParams = useSearchParams();
  const { user, userProfile } = useAuth();
  const { toast } = useToast();

  const [currentTrivia, setCurrentTrivia] = useState<TriviaItem | null>(null);
  const [communityTrivia, setCommunityTrivia] = useState<TriviaItem[]>([]);
  const [isLoadingDb, setIsLoadingDb] = useState(true);
  const [isFetchingFresh, setIsFetchingFresh] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Ensemble local des IDs déjà lus par cet utilisateur (localStorage + session)
  const [localReadIds, setLocalReadIds] = useState<string[]>([]);

  const [swipeDirection, setSwipeDirection] = useState<'left' | 'right' | null>(null);
  const startTimeRef = useRef<number>(Date.now());
  const hasClickedWikiRef = useRef<boolean>(false);
  const hasInitialized = useRef<boolean>(false);
  const isFetchingRef = useRef<boolean>(false);

  const storageKey = useMemo(
    () => `kolyoum_trivia_read_${user?.uid || 'guest'}`,
    [user?.uid]
  );

  // Charger les anecdotes déjà lues depuis localStorage pour cet utilisateur
  useEffect(() => {
    try {
      const stored = localStorage.getItem(storageKey);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          setLocalReadIds(parsed);
        }
      }
    } catch {}
  }, [storageKey]);

  // Base complète fusionnée et dédoublonnée (Statique + Communauté Firestore)
  const combinedDatabase = useMemo(() => {
    const map = new Map<string, TriviaItem>();
    const seenTitles = new Set<string>();

    STATIC_TRIVIA_DATABASE.forEach((item) => {
      map.set(item.id, item);
      seenTitles.add(item.title.toLowerCase().trim());
    });

    communityTrivia.forEach((item) => {
      const normTitle = item.title?.toLowerCase().trim();
      if (!map.has(item.id) && (!normTitle || !seenTitles.has(normTitle))) {
        map.set(item.id, item);
        if (normTitle) seenTitles.add(normTitle);
      }
    });

    return Array.from(map.values());
  }, [communityTrivia]);

  // Ensemble strict des IDs déjà lus (Firestore + LocalStorage)
  const readIdsSet = useMemo(() => {
    const set = new Set<string>(localReadIds);
    if (userProfile?.triviaFeedback) {
      userProfile.triviaFeedback.forEach((fb) => set.add(fb.triviaId));
    }
    return set;
  }, [localReadIds, userProfile?.triviaFeedback]);

  // Uniquement les anecdotes NON LUES pour cet utilisateur
  const unreadDatabase = useMemo(
    () => combinedDatabase.filter((item) => !readIdsSet.has(item.id)),
    [combinedDatabase, readIdsSet]
  );

  // Compteur logique : compte uniquement les anecdotes lues qui font partie du catalogue affiché (jamais 29/27)
  const readInPoolCount = useMemo(
    () => combinedDatabase.filter((item) => readIdsSet.has(item.id)).length,
    [combinedDatabase, readIdsSet]
  );

  const progressPercent = useMemo(() => {
    if (combinedDatabase.length === 0) return 0;
    return Math.min(100, Math.round((readInPoolCount / combinedDatabase.length) * 100));
  }, [readInPoolCount, combinedDatabase.length]);

  const getCategoryPreferences = useCallback(() => {
    const categoryAffinity: Record<string, number> = {};
    if (userProfile?.triviaFeedback) {
      userProfile.triviaFeedback.forEach((fb) => {
        const item = combinedDatabase.find((t) => t.id === fb.triviaId);
        if (item) {
          let score = 0;
          if (fb.rating === 'interessant') score = 5;
          else if (fb.rating === 'pas_interessant') score = -5;
          categoryAffinity[item.category] = (categoryAffinity[item.category] || 0) + score;
        }
      });
    }

    const preferred: string[] = [];
    const disliked: string[] = [];

    Object.entries(categoryAffinity).forEach(([cat, score]) => {
      if (score >= 5) preferred.push(cat);
      if (score <= -5) disliked.push(cat);
    });

    return { preferred, disliked, categoryAffinity };
  }, [userProfile?.triviaFeedback, combinedDatabase]);

  // Enregistrer une anecdote comme lue localement de façon persistante
  const markTriviaAsReadLocally = useCallback((triviaId: string) => {
    setLocalReadIds((prev) => {
      if (prev.includes(triviaId)) return prev;
      const updated = [...prev, triviaId];
      try {
        localStorage.setItem(storageKey, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }, [storageKey]);

  // Alimentation silencieuse et automatique en nouvelles anecdotes (IA ou Wikipedia)
  const fetchFreshTriviaSilently = useCallback(async (displayImmediately = false) => {
    if (isFetchingRef.current) return null;
    isFetchingRef.current = true;
    if (displayImmediately) setIsFetchingFresh(true);

    try {
      const { preferred, disliked } = getCategoryPreferences();
      const existingTitles = combinedDatabase.map((t) => t.title);
      const result = await generateAndSaveTrivia(preferred, disliked, existingTitles);

      if (result.success && result.trivia) {
        let finalItem: TriviaItem = result.trivia;

        // Si le serveur n'a pas pu persister via Admin SDK, on sauvegarde via le SDK client Firestore
        if (!result.savedInAdmin) {
          try {
            const clientSaved = await addCommunityTrivia({
              title: result.trivia.title,
              content: result.trivia.content,
              category: result.trivia.category,
              sourceUrl: result.trivia.sourceUrl,
              imageUrl: result.trivia.imageUrl,
            });
            finalItem = clientSaved;
          } catch {}
        }

        setCommunityTrivia((prev) => {
          if (prev.some((p) => p.id === finalItem.id || p.title === finalItem.title)) return prev;
          return [finalItem, ...prev];
        });

        if (displayImmediately) {
          setCurrentTrivia(finalItem);
        }
        return finalItem;
      }
    } catch (err) {
      console.warn('[Trivia Auto-Fetch] Erreur silencieuse:', err);
    } finally {
      isFetchingRef.current = false;
      if (displayImmediately) setIsFetchingFresh(false);
    }
    return null;
  }, [getCategoryPreferences, combinedDatabase]);

  // Choisir la prochaine anecdote NON LUE pour cet utilisateur
  const selectNextTrivia = useCallback(
    async (excludeCurrentId?: string) => {
      const pool = unreadDatabase.filter((item) => item.id !== excludeCurrentId);

      // Pré-chargement anticipé si la réserve d'anecdotes non lues devient faible
      if (pool.length <= 2) {
        fetchFreshTriviaSilently(false);
      }

      if (pool.length === 0) {
        // Plus aucune anecdote locale/Firestore non lue -> on génère ou récupère une nouvelle immédiatement
        setCurrentTrivia(null);
        await fetchFreshTriviaSilently(true);
        return;
      }

      const { categoryAffinity } = getCategoryPreferences();
      const filtered = pool.filter((item) => (categoryAffinity[item.category] || 0) > -10);
      const activePool = filtered.length > 0 ? filtered : pool;

      let chosen: TriviaItem;
      const isSerendipity = Math.random() < 0.25;
      if (isSerendipity) {
        chosen = activePool[Math.floor(Math.random() * activePool.length)];
      } else {
        const sorted = [...activePool].sort((a, b) => {
          const affinityA = categoryAffinity[a.category] || 0;
          const affinityB = categoryAffinity[b.category] || 0;
          return affinityB - affinityA;
        });
        const topAffinity = categoryAffinity[sorted[0].category] || 0;
        const candidates = sorted.filter((item) => (categoryAffinity[item.category] || 0) === topAffinity);
        chosen = candidates[Math.floor(Math.random() * candidates.length)];
      }

      setCurrentTrivia(chosen);
    },
    [unreadDatabase, getCategoryPreferences, fetchFreshTriviaSilently]
  );

  // Passer à l'anecdote suivante : marque l'actuelle comme LUE définitivement pour cet utilisateur
  const handleSwipe = useCallback(
    async (direction: 'left' | 'right') => {
      if (!currentTrivia || isSubmitting) return;
      setIsSubmitting(true);
      setSwipeDirection(direction);

      const finishedId = currentTrivia.id;
      const finishedCategory = currentTrivia.category;

      const timeSpent = (Date.now() - startTimeRef.current) / 1000;
      let rating: TriviaFeedback['rating'] = 'mi_interessant';

      if (hasClickedWikiRef.current) {
        rating = 'interessant';
      } else if (timeSpent < 4) {
        rating = 'pas_interessant';
      } else if (timeSpent >= 8) {
        rating = 'interessant';
      }

      // 1. Marquer immédiatement comme lue localement pour ne JAMAIS la réafficher
      markTriviaAsReadLocally(finishedId);

      // 2. Sauvegarder dans Firestore pour cet utilisateur
      try {
        if (user) {
          await addTriviaFeedback(user.uid, {
            triviaId: finishedId,
            rating,
            timestamp: Date.now(),
            category: finishedCategory,
          });
        }

        let toastTitle = 'Suivant ➡️';
        let toastDesc = 'Anecdote enregistrée.';
        if (rating === 'interessant') {
          toastTitle = 'Aimé ! 💡';
          toastDesc = 'Nous te proposerons plus de sujets similaires.';
        } else if (rating === 'pas_interessant') {
          toastTitle = 'Noté 👍';
          toastDesc = 'Anecdote suivante chargée.';
        }

        toast({
          title: toastTitle,
          description: toastDesc,
          duration: 1400,
        });
      } catch (err) {
        console.error('Error saving trivia feedback', err);
      }

      setTimeout(() => {
        selectNextTrivia(finishedId);
        setSwipeDirection(null);
        setIsSubmitting(false);
      }, 200);
    },
    [user, currentTrivia, isSubmitting, markTriviaAsReadLocally, selectNextTrivia, toast]
  );

  // Chargement initial des anecdotes de la communauté
  useEffect(() => {
    let isMounted = true;
    const fetchCommunityTrivia = async () => {
      try {
        const dbTrivia = await getCommunityTriviaAction();
        if (isMounted && dbTrivia && dbTrivia.length > 0) {
          setCommunityTrivia(dbTrivia);
          return;
        }
      } catch {}

      try {
        const clientTrivia = await getCommunityTrivia();
        if (isMounted && clientTrivia && clientTrivia.length > 0) {
          setCommunityTrivia(clientTrivia as TriviaItem[]);
          return;
        }
      } catch {}
    };

    fetchCommunityTrivia().finally(() => {
      if (isMounted) setIsLoadingDb(false);
    });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    startTimeRef.current = Date.now();
    hasClickedWikiRef.current = false;
  }, [currentTrivia]);

  // Sélection initiale dès que la base est prête
  useEffect(() => {
    if (isLoadingDb) return;

    const linkedId = searchParams.get('id');
    if (linkedId && !hasInitialized.current) {
      const linkedItem = combinedDatabase.find((t) => t.id === linkedId);
      if (linkedItem && !readIdsSet.has(linkedItem.id)) {
        setCurrentTrivia(linkedItem);
        hasInitialized.current = true;
        return;
      }
    }

    if (!hasInitialized.current) {
      hasInitialized.current = true;
      selectNextTrivia();
    } else if (currentTrivia && readIdsSet.has(currentTrivia.id) && !isSubmitting) {
      // Si l'anecdote affichée s'avère déjà lue une fois le profil Firestore synchronisé, on passe automatiquement à une non-lue
      selectNextTrivia(currentTrivia.id);
    }
  }, [searchParams, isLoadingDb, combinedDatabase, readIdsSet, currentTrivia, isSubmitting, selectNextTrivia]);

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'Histoire':
        return 'bg-amber-500/10 text-amber-500 border-amber-500/20';
      case 'Gastronomie':
        return 'bg-rose-500/10 text-rose-500 border-rose-500/20';
      case 'Culture':
        return 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20';
      case 'Géographie':
        return 'bg-sky-500/10 text-sky-500 border-sky-500/20';
      case 'Art':
        return 'bg-purple-500/10 text-purple-500 border-purple-500/20';
      case 'Science':
        return 'bg-teal-500/10 text-teal-500 border-teal-500/20';
      case 'Espace':
        return 'bg-indigo-500/10 text-indigo-500 border-indigo-500/20';
      case 'Nature':
        return 'bg-green-500/10 text-green-500 border-green-500/20';
      case 'Cinéma':
        return 'bg-pink-500/10 text-pink-500 border-pink-500/20';
      default:
        return 'bg-primary/10 text-primary border-primary/20';
    }
  };

  if (isLoadingDb || (isFetchingFresh && !currentTrivia)) {
    return (
      <Card className="max-w-2xl mx-auto min-h-[350px] flex flex-col justify-center items-center bg-card/60 backdrop-blur-xl border-dashed">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <p className="mt-4 text-base text-muted-foreground">
          {isFetchingFresh ? "Recherche d'une nouvelle anecdote..." : 'Chargement des anecdotes...'}
        </p>
      </Card>
    );
  }

  if (!currentTrivia) {
    return (
      <div className="w-full max-w-2xl mx-auto space-y-4">
        <Card className="min-h-[300px] flex flex-col justify-center items-center text-center p-6 bg-card/60 backdrop-blur-xl border border-dashed border-indigo-200">
          <Sparkles className="h-12 w-12 text-indigo-400 mb-4 opacity-50" />
          <h3 className="text-xl font-headline font-semibold mb-2">Découvrir une nouvelle anecdote</h3>
          <p className="text-muted-foreground mb-6 max-w-sm">
            Vous avez exploré toutes les anecdotes actuelles ! Touchez ci-dessous pour en charger une nouvelle inédite.
          </p>

          <Button
            onClick={() => fetchFreshTriviaSilently(true)}
            className="rounded-full shadow-lg bg-indigo-600 hover:bg-indigo-700 text-white"
          >
            <Lightbulb className="mr-2 h-4 w-4" />
            Charger une nouvelle anecdote
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="w-full max-w-2xl mx-auto space-y-4">
      {/* Barre de progression logique (toujours <= 100%) */}
      <div className="bg-card/50 backdrop-blur-md border rounded-xl p-3 flex items-center justify-between text-xs sm:text-sm">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-primary" />
          <span className="font-medium">
            Anecdotes lues : {readInPoolCount} / {combinedDatabase.length}
          </span>
        </div>
        <div className="w-32 bg-secondary rounded-full h-2 overflow-hidden hidden sm:block">
          <div
            className="bg-primary h-full transition-all duration-500 ease-out"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <span className="text-muted-foreground text-xs">{progressPercent}% complété</span>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={currentTrivia.id}
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.7}
          onDragEnd={async (_event, info) => {
            const offset = info.offset.x;
            const velocity = info.velocity.x;
            if (offset < -120 || velocity < -500) {
              await handleSwipe('left');
            } else if (offset > 120 || velocity > 500) {
              await handleSwipe('right');
            }
          }}
          initial={{ opacity: 0, y: 20, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{
            opacity: 0,
            x: swipeDirection === 'left' ? -200 : swipeDirection === 'right' ? 200 : -20,
            rotate: swipeDirection === 'left' ? -12 : swipeDirection === 'right' ? 12 : 0,
            scale: 0.95,
          }}
          transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
          className="cursor-grab active:cursor-grabbing touch-none select-none"
        >
          <Card className="relative overflow-hidden border bg-card/60 backdrop-blur-xl shadow-xl transition-all duration-300 hover:shadow-2xl">
            <div className="absolute top-0 right-0 p-4 opacity-5">
              <Lightbulb className="h-48 w-48 text-primary" />
            </div>

            <CardHeader className="space-y-3 pb-4">
              <div className="flex items-center justify-between">
                <span
                  className={cn(
                    'text-xs px-2.5 py-1 rounded-full border font-semibold tracking-wider uppercase',
                    getCategoryColor(currentTrivia.category)
                  )}
                >
                  {currentTrivia.category}
                </span>
                <div className="flex items-center gap-1.5 text-xs text-amber-500 font-medium">
                  <Sparkles className="h-3.5 w-3.5 fill-amber-500 animate-pulse" />
                  <span>Dormir Moins Bête</span>
                </div>
              </div>
              <CardTitle className="text-xl sm:text-2xl font-headline tracking-tight leading-tight">
                {currentTrivia.title}
              </CardTitle>
            </CardHeader>

            <CardContent className="space-y-4 pb-6">
              <div className="relative w-full h-44 sm:h-52 rounded-xl overflow-hidden border bg-black/40 flex items-center justify-center">
                <Image
                  src={
                    currentTrivia.imageUrl ||
                    'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=600&auto=format&fit=crop'
                  }
                  alt={currentTrivia.title}
                  fill
                  className="object-cover opacity-90 transition-transform duration-700 hover:scale-105"
                  priority
                  sizes="(max-width: 768px) 100vw, 650px"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                <div className="absolute bottom-3 left-3 bg-black/50 backdrop-blur-md border border-white/10 rounded-lg px-2.5 py-1 flex items-center gap-1.5">
                  <Lightbulb className="h-4 w-4 text-amber-400" />
                  <span className="text-[10px] text-white font-medium">Le Saviez-vous ?</span>
                </div>
              </div>

              <p className="text-card-foreground/90 text-sm sm:text-base leading-relaxed font-normal">
                {currentTrivia.content}
              </p>

              {currentTrivia.sourceUrl && (
                <div className="pt-2">
                  <a
                    href={currentTrivia.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      hasClickedWikiRef.current = true;
                    }}
                    className="inline-flex items-center gap-1.5 text-xs text-primary hover:text-primary/80 font-medium underline-offset-4 hover:underline transition-colors"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Lire davantage sur Wikipedia
                  </a>
                </div>
              )}
            </CardContent>

            <CardFooter className="flex flex-col gap-3 border-t pt-4 bg-muted/10">
              <div className="w-full text-center text-xs text-muted-foreground/80 font-medium select-none animate-pulse">
                👈 Glisse vers la gauche ou la droite pour passer à l'anecdote suivante 👉
              </div>

              <Button
                variant="outline"
                disabled={isSubmitting}
                onClick={() => handleSwipe('left')}
                className="w-full h-11 rounded-xl font-bold bg-white hover:bg-slate-50 text-indigo-600 border-indigo-200 shadow-sm transition-all hover:scale-[1.01] active:scale-95 flex items-center justify-center gap-2"
              >
                Passer à la suivante ➡️
              </Button>
            </CardFooter>
          </Card>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
