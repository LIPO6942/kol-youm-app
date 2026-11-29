'use client';

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import Image from 'next/image';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/use-auth';
import { addTriviaFeedback, type TriviaFeedback, getCommunityTrivia } from '@/lib/firebase/firestore';
import { generateAndSaveTrivia } from '@/app/actions/generate-trivia';
import { getCommunityTriviaAction } from '@/app/actions/get-community-trivia';
import { useToast } from '@/hooks/use-toast';
import { Sparkles, Lightbulb, RotateCcw, Loader2, BookOpen, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

type TriviaItem = {
  id: string;
  category: string;
  title: string;
  content: string;
  imageUrl?: string;
  sourceUrl?: string;
};

// Base d'anecdotes fiables, culturelles et universelles (toujours accessibles, même hors ligne)
const STATIC_TRIVIA_DATABASE: TriviaItem[] = [
  {
    id: 'kafteji-origin',
    category: 'Gastronomie',
    title: 'Le secret du Kafteji tunisien',
    content: "Le nom 'Kafteji' vient du mot turc 'Köfteci' (le marchand de boulettes). Importé sous l'Empire ottoman, le plat a été réinventé à Kairouan au XIXe siècle en remplaçant la viande par un mélange savoureux de courge, piments, tomates et foie coupés au couteau traditionnel.",
    imageUrl: 'https://images.unsplash.com/photo-1541544741938-0af808871cc0?w=600&auto=format&fit=crop',
    sourceUrl: 'https://fr.wikipedia.org/wiki/Kafteji',
  },
  {
    id: 'el-jem-amphitheatre',
    category: 'Histoire',
    title: "Le mystère du Colisée d'El Jem",
    content: "L'amphithéâtre d'El Jem (l'antique Thysdrus) est le troisième plus grand amphithéâtre romain au monde, pouvant accueillir jusqu'à 35 000 spectateurs. Fait remarquable : il a été bâti entièrement sans fondations creusées dans la roche, reposant sur un socle de blocs de grès dunaires assemblés au millimètre.",
    imageUrl: 'https://images.unsplash.com/photo-1584646098378-0874589d76b1?w=600&auto=format&fit=crop',
    sourceUrl: 'https://fr.wikipedia.org/wiki/Amphith%C3%A9%C3%A2tre_d%27El_Jem',
  },
  {
    id: 'jasmin-symbole',
    category: 'Culture',
    title: 'La tradition du Machmoum de Jasmin',
    content: "Le machmoum, ce petit bouquet de fleurs de jasmin confectionné à la main, n'est pas seulement un emblème olfactif tunisien : traditionnellement, le porter derrière l'oreille gauche signale que l'on est célibataire, tandis que le porter à droite indique qu'on est engagé ou marié.",
    imageUrl: 'https://images.unsplash.com/photo-1589308078059-be1415eab4c3?w=600&auto=format&fit=crop',
    sourceUrl: 'https://fr.wikipedia.org/wiki/Machmoum',
  },
  {
    id: 'didon-carthage',
    category: 'Histoire',
    title: 'La ruse de la peau de bœuf de Didon',
    content: "Selon la légende, la princesse phénicienne Élyssa (Didon) demanda au roi berbère Hiarbas autant de terre qu'en pouvait couvrir une peau de bœuf pour fonder Carthage. Elle découpa la peau en lanières si fines qu'elle parvint à encercler toute la colline de Byrsa.",
    imageUrl: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=600&auto=format&fit=crop',
    sourceUrl: 'https://fr.wikipedia.org/wiki/Didon',
  },
  {
    id: 'cleopatre-lune',
    category: 'Histoire',
    title: "Cléopâtre et l'alunissage d'Apollo 11",
    content: "Chronologiquement, Cléopâtre VII (née en 69 av. J.-C.) a vécu plus près de l'alunissage d'Apollo 11 en 1969 que de la construction de la grande pyramide de Gizeh, érigée vers 2560 av. J.-C.",
    imageUrl: 'https://images.unsplash.com/photo-1506318137071-a8e063b4bec0?w=600&auto=format&fit=crop',
    sourceUrl: 'https://fr.wikipedia.org/wiki/Cl%C3%A9op%C3%A2tre_VII',
  },
  {
    id: 'miel-immortel',
    category: 'Science',
    title: 'Le miel ne périme jamais',
    content: "Grâce à son très faible taux d'humidité et son pH acide naturel, les bactéries et micro-organismes ne peuvent pas s'y développer. Des archéologues ont retrouvé dans des tombes égyptiennes du miel vieux de plus de 3 000 ans parfaitement comestible.",
    imageUrl: 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=600&auto=format&fit=crop',
    sourceUrl: 'https://fr.wikipedia.org/wiki/Miel',
  },
  {
    id: 'baleine-coeur',
    category: 'Science',
    title: "Le cœur géant de la baleine bleue",
    content: "Le cœur d'une baleine bleue adulte pèse près de 180 kg (la taille d'une petite voiture) et ses artères sont si larges qu'un humain pourrait y nager. En plongée profonde, il ne bat que 2 fois par minute pour économiser l'oxygène.",
    imageUrl: 'https://images.unsplash.com/photo-1568430462989-44163eb1752f?w=600&auto=format&fit=crop',
    sourceUrl: 'https://fr.wikipedia.org/wiki/Baleine_bleue',
  },
  {
    id: 'espace-odeur',
    category: 'Espace',
    title: "L'odeur singulière de l'espace",
    content: "Bien que l'espace soit sous vide, les astronautes remarquent sur leurs combinaisons dès leur retour dans le sas une odeur très distincte : un mélange d'ozone, de métal chaud et de steak grillé, causé par les vibrations énergétiques des particules stellaires.",
    imageUrl: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=600&auto=format&fit=crop',
    sourceUrl: 'https://fr.wikipedia.org/wiki/Espace_(cosmologie)',
  },
  {
    id: 'venus-jour',
    category: 'Espace',
    title: 'Une journée plus longue qu’une année sur Vénus',
    content: "Vénus tourne sur elle-même de manière exceptionnellement lente : il lui faut 243 jours terrestres pour effectuer une seule rotation, alors qu'elle ne met que 225 jours pour faire le tour du Soleil. Un jour vénusien est donc plus long que son année !",
    imageUrl: 'https://images.unsplash.com/photo-1614728894747-a83421e2b9c9?w=600&auto=format&fit=crop',
    sourceUrl: 'https://fr.wikipedia.org/wiki/V%C3%A9nus_(plan%C3%A8te)',
  },
  {
    id: 'octopuses-hearts',
    category: 'Science',
    title: 'Les 3 cœurs et le sang bleu du poulpe',
    content: "Le poulpe possède trois cœurs : deux pompent le sang vers les branchies et le troisième vers le reste du corps. De plus, son sang est bleu car il utilise une protéine riche en cuivre (l'hémocyanine) pour transporter l'oxygène dans les eaux froides et pauvres en oxygène.",
    imageUrl: 'https://images.unsplash.com/photo-1545671913-b89ac1b4ac10?w=600&auto=format&fit=crop',
    sourceUrl: 'https://fr.wikipedia.org/wiki/Poulpe',
  },
  {
    id: 'tour-eiffel-ete',
    category: 'Science',
    title: 'La Tour Eiffel grandit en été',
    content: "En raison du phénomène physique de dilatation thermique du fer puddlé sous l'effet de la chaleur, la Tour Eiffel peut mesurer jusqu'à 15 centimètres de plus en plein été qu'en hiver, et s'incliner légèrement à l'opposé du Soleil.",
    imageUrl: 'https://images.unsplash.com/photo-1511739001486-6bfe10ce785f?w=600&auto=format&fit=crop',
    sourceUrl: 'https://fr.wikipedia.org/wiki/Tour_Eiffel',
  },
  {
    id: 'mona-lisa-vol',
    category: 'Art',
    title: 'Le vol qui rendit la Joconde célèbre',
    content: "Avant 1911, la Joconde de Léonard de Vinci était une œuvre admirée des spécialistes mais peu connue du grand public. C'est son vol rocambolesque par un vitrier italien nommé Vincenzo Peruggia et la frénésie médiatique internationale qui dura deux ans qui en ont fait le tableau le plus célèbre du monde.",
    imageUrl: 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=600&auto=format&fit=crop',
    sourceUrl: 'https://fr.wikipedia.org/wiki/La_Joconde',
  },
  {
    id: 'arbres-communication',
    category: 'Science',
    title: 'Le réseau secret de communication des forêts',
    content: "Sous la terre, les arbres d'une même forêt sont interconnectés par un réseau mycorhizien de filaments de champignons (surnommé le 'Wood Wide Web'). Ce réseau leur permet d'échanger des nutriments et de s'envoyer des signaux chimiques d'alerte en cas d'attaque d'insectes.",
    imageUrl: 'https://images.unsplash.com/photo-1448375240586-882707db888b?w=600&auto=format&fit=crop',
    sourceUrl: 'https://fr.wikipedia.org/wiki/Mycorhize',
  },
  {
    id: 'chocolat-monnaie',
    category: 'Histoire',
    title: 'Les fèves de cacao comme monnaie officielle',
    content: "Chez les Mayas et les Aztèques, les fèves de cacao étaient si précieuses qu'elles servaient de monnaie d'échange courante : un lapin coûtait 10 fèves de cacao, et une journée de travail environ 100 fèves. Certains faussaires s'amusaient même à fabriquer de fausses fèves en terre cuite !",
    imageUrl: 'https://images.unsplash.com/photo-1549007994-cb92caebd54b?w=600&auto=format&fit=crop',
    sourceUrl: 'https://fr.wikipedia.org/wiki/Chocolat',
  },
];

export default function TriviaTab() {
  const searchParams = useSearchParams();
  const { user, userProfile } = useAuth();
  const { toast } = useToast();
  const [currentTrivia, setCurrentTrivia] = useState<TriviaItem | null>(null);
  const [communityTrivia, setCommunityTrivia] = useState<TriviaItem[]>([]);
  const [isLoadingDb, setIsLoadingDb] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [, setUserRating] = useState<TriviaFeedback['rating'] | null>(null);
  const [feedbackMap, setFeedbackMap] = useState<Map<string, TriviaFeedback['rating']>>(new Map());

  const [swipeDirection, setSwipeDirection] = useState<'left' | 'right' | null>(null);
  const startTimeRef = useRef<number>(Date.now());
  const hasClickedWikiRef = useRef<boolean>(false);
  const hasInitialized = useRef<boolean>(false);

  const combinedDatabase = useMemo(() => {
    // Évite les doublons d'id entre la base statique et la communauté
    const map = new Map<string, TriviaItem>();
    STATIC_TRIVIA_DATABASE.forEach(item => map.set(item.id, item));
    communityTrivia.forEach(item => map.set(item.id, item));
    return Array.from(map.values());
  }, [communityTrivia]);

  const getCategoryPreferences = useCallback(() => {
    const categoryAffinity: Record<string, number> = {};
    if (userProfile?.triviaFeedback) {
      userProfile.triviaFeedback.forEach(fb => {
        const item = combinedDatabase.find(t => t.id === fb.triviaId);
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

  const selectNextTrivia = useCallback(() => {
    const ratedIds = Array.from(feedbackMap.keys());
    let seenIds: string[] = [];
    try {
      const stored = localStorage.getItem('kolyoum_trivia_seen');
      if (stored) seenIds = JSON.parse(stored);
    } catch(e) {}

    const excludedIds = Array.from(new Set([...ratedIds, ...seenIds]));
    const unratedTrivia = combinedDatabase.filter(item => !excludedIds.includes(item.id));

    const { categoryAffinity } = getCategoryPreferences();

    const filteredUnrated = unratedTrivia.filter(item => {
      const score = categoryAffinity[item.category] || 0;
      return score > -10;
    });

    const activeUnrated = filteredUnrated.length > 0 ? filteredUnrated : unratedTrivia;

    if (activeUnrated.length === 0) {
      // Toutes les anecdotes ont été vues : on réinitialise l'historique de lecture locale pour boucler
      seenIds = [];
      try {
        localStorage.setItem('kolyoum_trivia_seen', '[]');
      } catch(e) {}

      const allUnrated = combinedDatabase.filter(item => !ratedIds.includes(item.id));
      const pool = allUnrated.length > 0 ? allUnrated : combinedDatabase;
      if (pool.length === 0) return;

      const chosen = pool[Math.floor(Math.random() * pool.length)];
      setCurrentTrivia(chosen);
      setUserRating(null);
      return;
    }

    let chosen: TriviaItem;
    const isSerendipity = Math.random() < 0.2;
    if (isSerendipity) {
      chosen = activeUnrated[Math.floor(Math.random() * activeUnrated.length)];
    } else {
      const sortedUnrated = [...activeUnrated].sort((a, b) => {
        const affinityA = categoryAffinity[a.category] || 0;
        const affinityB = categoryAffinity[b.category] || 0;
        return affinityB - affinityA;
      });
      const topAffinity = categoryAffinity[sortedUnrated[0].category] || 0;
      const candidates = sortedUnrated.filter(item => (categoryAffinity[item.category] || 0) === topAffinity);
      chosen = candidates[Math.floor(Math.random() * candidates.length)];
    }

    setCurrentTrivia(chosen);
    setUserRating(null);

    seenIds.push(chosen.id);
    try {
      localStorage.setItem('kolyoum_trivia_seen', JSON.stringify(seenIds));
    } catch(e) {}
  }, [feedbackMap, combinedDatabase, getCategoryPreferences]);

  const handleGenerateAI = useCallback(async () => {
    setIsGenerating(true);
    setGenerationError(null);
    const { preferred, disliked } = getCategoryPreferences();
    try {
      const result = await generateAndSaveTrivia(preferred, disliked);
      if (result.success && result.trivia) {
        setCommunityTrivia(prev => [result.trivia!, ...prev]);
        setCurrentTrivia(result.trivia);
        setUserRating(null);
        try {
          const stored = localStorage.getItem('kolyoum_trivia_seen');
          let seenIds: string[] = stored ? JSON.parse(stored) : [];
          seenIds.push(result.trivia.id);
          localStorage.setItem('kolyoum_trivia_seen', JSON.stringify(seenIds));
        } catch(e) {}
        toast({
          title: "Nouvelle anecdote générée !",
          description: result.trivia.title,
        });
      } else {
        setGenerationError(result.error || "Génération momentanément indisponible.");
        toast({
          title: "Génération IA",
          description: result.error || "Impossible de joindre l'IA, lecture des anecdotes du catalogue.",
          variant: "destructive"
        });
        // Si aucun trivia n'était affiché, on garantit l'affichage d'un élément de la base
        if (!currentTrivia) {
          selectNextTrivia();
        }
      }
    } catch(err) {
      setGenerationError("Impossible de contacter le service de génération.");
      if (!currentTrivia) {
        selectNextTrivia();
      }
    } finally {
      setIsGenerating(false);
    }
  }, [getCategoryPreferences, toast, currentTrivia, selectNextTrivia]);

  const handleSwipe = useCallback(async (direction: 'left' | 'right') => {
    if (!currentTrivia || isSubmitting) return;
    setIsSubmitting(true);
    setSwipeDirection(direction);

    const timeSpent = (Date.now() - startTimeRef.current) / 1000;
    let rating: TriviaFeedback['rating'] = 'mi_interessant';

    if (hasClickedWikiRef.current) {
      rating = 'interessant';
    } else if (timeSpent < 4) {
      rating = 'pas_interessant';
    } else if (timeSpent >= 8) {
      rating = 'interessant';
    }

    try {
      if (user) {
        await addTriviaFeedback(user.uid, {
          triviaId: currentTrivia.id,
          rating,
          timestamp: Date.now(),
          category: currentTrivia.category
        });
      }

      let toastTitle = "Suivant ➡️";
      let toastDesc = "Anecdote passée.";
      if (rating === 'interessant') {
        toastTitle = "Aimé ! 💡";
        toastDesc = "Nous te proposerons plus d'anecdotes similaires.";
      } else if (rating === 'pas_interessant') {
        toastTitle = "Pas aimé 👎";
        toastDesc = "Nous réduirons ce genre d'anecdotes.";
      }

      toast({
        title: toastTitle,
        description: toastDesc,
        duration: 1500
      });
    } catch (err) {
      console.error("Error saving trivia feedback", err);
    }

    setTimeout(() => {
      selectNextTrivia();
      setSwipeDirection(null);
      setIsSubmitting(false);
    }, 200);
  }, [user, currentTrivia, isSubmitting, selectNextTrivia, toast]);

  // Récupération des anecdotes de la communauté (avec fallback côté client)
  useEffect(() => {
    let isMounted = true;
    const fetchCommunityTrivia = async () => {
      try {
        // Tentative 1 : Server Action Admin
        const dbTrivia = await getCommunityTriviaAction();
        if (isMounted && dbTrivia && dbTrivia.length > 0) {
          setCommunityTrivia(dbTrivia);
          return;
        }
      } catch (e) {}

      try {
        // Tentative 2 : Client Firestore
        const clientTrivia = await getCommunityTrivia();
        if (isMounted && clientTrivia && clientTrivia.length > 0) {
          setCommunityTrivia(clientTrivia as TriviaItem[]);
          return;
        }
      } catch (e) {}
    };

    fetchCommunityTrivia().finally(() => {
      if (isMounted) setIsLoadingDb(false);
    });

    return () => { isMounted = false; };
  }, []);

  useEffect(() => {
    if (userProfile?.triviaFeedback) {
      const map = new Map();
      userProfile.triviaFeedback.forEach(fb => map.set(fb.triviaId, fb.rating));
      setFeedbackMap(map);
    }
  }, [userProfile]);

  useEffect(() => {
    startTimeRef.current = Date.now();
    hasClickedWikiRef.current = false;
  }, [currentTrivia]);

  // Sélection initiale dès que le chargement est terminé
  useEffect(() => {
    if (isLoadingDb) return;

    const linkedId = searchParams.get('id');
    if (linkedId) {
      const linkedItem = combinedDatabase.find(t => t.id === linkedId);
      if (linkedItem) {
        setCurrentTrivia(linkedItem);
        hasInitialized.current = true;
        return;
      }
    }

    if (!hasInitialized.current) {
      hasInitialized.current = true;
      selectNextTrivia();
    }
  }, [searchParams, isLoadingDb, combinedDatabase, selectNextTrivia]);

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'Histoire': return 'bg-amber-500/10 text-amber-500 border-amber-500/20';
      case 'Gastronomie': return 'bg-rose-500/10 text-rose-500 border-rose-500/20';
      case 'Culture': return 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20';
      case 'Géographie': return 'bg-sky-500/10 text-sky-500 border-sky-500/20';
      case 'Art': return 'bg-purple-500/10 text-purple-500 border-purple-500/20';
      case 'Science': return 'bg-teal-500/10 text-teal-500 border-teal-500/20';
      case 'Espace': return 'bg-indigo-500/10 text-indigo-500 border-indigo-500/20';
      default: return 'bg-primary/10 text-primary border-primary/20';
    }
  };

  const ratedCount = feedbackMap.size;
  const progressPercent = combinedDatabase.length > 0 ? Math.min(100, Math.round((ratedCount / combinedDatabase.length) * 100)) : 0;

  if (isLoadingDb) {
    return (
      <Card className="max-w-2xl mx-auto min-h-[350px] flex flex-col justify-center items-center bg-card/60 backdrop-blur-xl border-dashed">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <p className="mt-4 text-base text-muted-foreground">Chargement des anecdotes...</p>
      </Card>
    );
  }

  if (!currentTrivia) {
    return (
      <div className="w-full max-w-2xl mx-auto space-y-4">
        <Card className="min-h-[300px] flex flex-col justify-center items-center text-center p-6 bg-card/60 backdrop-blur-xl border border-dashed border-indigo-200">
          <Sparkles className="h-12 w-12 text-indigo-400 mb-4 opacity-50" />
          <h3 className="text-xl font-headline font-semibold mb-2">Chargement d'une anecdote</h3>
          <p className="text-muted-foreground mb-6 max-w-sm">
            Cliquez ci-dessous pour démarrer la lecture des anecdotes !
          </p>
          
          <Button 
            onClick={selectNextTrivia} 
            className="rounded-full shadow-lg bg-indigo-600 hover:bg-indigo-700 text-white"
          >
            <Lightbulb className="mr-2 h-4 w-4" />
            Découvrir une anecdote
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="w-full max-w-2xl mx-auto space-y-4">
      <div className="bg-card/50 backdrop-blur-md border rounded-xl p-3 flex items-center justify-between text-xs sm:text-sm">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-primary" />
          <span className="font-medium">
            Anecdotes lues : {ratedCount} / {combinedDatabase.length}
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

      <div className="flex justify-center mb-6">
        <Button 
          onClick={handleGenerateAI} 
          disabled={isGenerating}
          variant="outline"
          className="rounded-full shadow-md bg-white hover:bg-slate-50 text-indigo-600 border-indigo-200"
        >
          {isGenerating ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Génération en cours...
            </>
          ) : (
            <>
              <Sparkles className="mr-2 h-4 w-4" />
              Générer une anecdote inédite avec l'IA
            </>
          )}
        </Button>
      </div>

      {generationError && (
        <div className="flex items-center text-xs text-amber-700 dark:text-amber-300 mb-4 justify-center bg-amber-500/10 border border-amber-500/20 p-2.5 rounded-lg">
          <AlertCircle className="w-4 h-4 mr-2 shrink-0 text-amber-500" />
          <span>{generationError}</span>
        </div>
      )}

      <AnimatePresence mode="wait">
        <motion.div
          key={currentTrivia.id}
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.7}
          onDragEnd={async (event, info) => {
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
            x: swipeDirection === 'left' ? -200 : (swipeDirection === 'right' ? 200 : -20), 
            rotate: swipeDirection === 'left' ? -12 : (swipeDirection === 'right' ? 12 : 0),
            scale: 0.95 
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
                <span className={cn(
                  "text-xs px-2.5 py-1 rounded-full border font-semibold tracking-wider uppercase",
                  getCategoryColor(currentTrivia.category)
                )}>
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
                  src={currentTrivia.imageUrl || 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=600&auto=format&fit=crop'}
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

              {ratedCount === combinedDatabase.length && combinedDatabase.length > 0 && (
                <Button
                  variant="ghost"
                  onClick={selectNextTrivia}
                  className="mt-1 text-xs text-muted-foreground hover:text-foreground flex items-center gap-1.5"
                >
                  <RotateCcw className="h-3 w-3" />
                  Continuer la lecture (toutes lues)
                </Button>
              )}
            </CardFooter>
          </Card>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
