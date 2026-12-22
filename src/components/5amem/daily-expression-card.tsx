'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Card, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  getRandomExpression,
  type DailyExpression,
} from '@/lib/5amem/daily-expressions';
import { generateFreshExpressionAction } from '@/app/actions/generate-expression';
import {
  Volume2,
  Sparkles,
  Share2,
  Check,
  Shuffle,
  Lightbulb,
  MessageSquareQuote,
  Quote,
  ArrowUpRight,
  Loader2,
  BookOpenCheck,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import ModalFrostFrame from './modal-frost-frame';
import { cn } from '@/lib/utils';

const HISTORY_STORAGE_KEY = 'kolyoum_seen_expressions_history';
const LANG_STORAGE_KEY = 'kolyoum_expression_lang';

function getSeenExpressionsHistory(): string[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

function addExpressionToHistory(expressionText: string) {
  try {
    const current = getSeenExpressionsHistory();
    if (!current.includes(expressionText)) {
      const updated = [...current, expressionText].slice(-100);
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(updated));
    }
  } catch {}
}

export default function DailyExpressionCard() {
  const { toast } = useToast();
  const [langFilter, setLangFilter] = useState<'all' | 'fr' | 'en'>('all');
  const [currentExpression, setCurrentExpression] = useState<DailyExpression | null>(null);
  const [isLoadingFresh, setIsLoadingFresh] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [dialogueLang, setDialogueLang] = useState<'both' | 'target'>('both');
  const hasFetchedOnMount = useRef(false);

  // Charge une expression 100% nouvelle (via Groq AI illimité, avec fallback local sans répétition)
  const loadFreshExpression = useCallback(
    async (filter: 'all' | 'fr' | 'en') => {
      setIsLoadingFresh(true);
      const seenHistory = getSeenExpressionsHistory();

      try {
        const clientGroqKey =
          typeof window !== 'undefined'
            ? localStorage.getItem('kolyoum_groq_api_key') || undefined
            : undefined;
        let res = await generateFreshExpressionAction(filter, seenHistory, clientGroqKey);
        if (
          res.success &&
          res.expression &&
          seenHistory.some((h) => h.toLowerCase() === res.expression!.expression.toLowerCase())
        ) {
          // Si par hasard l'IA a redonné une expression déjà vue, retenter une fois avec l'historique enrichi
          res = await generateFreshExpressionAction(
            filter,
            [...seenHistory, res.expression.expression],
            clientGroqKey
          );
        }
        if (res.success && res.expression) {
          addExpressionToHistory(res.expression.expression);
          setCurrentExpression(res.expression);
          setIsLoadingFresh(false);
          return;
        }
      } catch (err) {
        console.warn('[DailyExpression] Fallback local:', err);
      }

      // Fallback hors ligne / local : choisir une expression statique non vue récemment
      const fallbackExp = getRandomExpression(seenHistory, filter);
      addExpressionToHistory(fallbackExp.expression);
      setCurrentExpression(fallbackExp);
      setIsLoadingFresh(false);
    },
    []
  );

  // À chaque ouverture de l'onglet 5amem : génère une toute nouvelle expression
  useEffect(() => {
    if (hasFetchedOnMount.current) return;
    hasFetchedOnMount.current = true;

    let savedLang: 'all' | 'fr' | 'en' = 'all';
    try {
      const stored = localStorage.getItem(LANG_STORAGE_KEY) as 'all' | 'fr' | 'en' | null;
      if (stored && ['all', 'fr', 'en'].includes(stored)) {
        savedLang = stored;
        setLangFilter(stored);
      }
    } catch {}

    loadFreshExpression(savedLang);
  }, [loadFreshExpression]);

  const handleLangChange = useCallback(
    (newLang: 'all' | 'fr' | 'en', e?: React.MouseEvent) => {
      if (e) e.stopPropagation();
      setLangFilter(newLang);
      try {
        localStorage.setItem(LANG_STORAGE_KEY, newLang);
      } catch {}
      loadFreshExpression(newLang);
    },
    [loadFreshExpression]
  );

  const handleNextFresh = useCallback(
    (e?: React.MouseEvent) => {
      if (e) e.stopPropagation();
      if (isLoadingFresh) return;
      loadFreshExpression(langFilter);
    },
    [isLoadingFresh, langFilter, loadFreshExpression]
  );

  const handlePronounce = useCallback(
    (e?: React.MouseEvent) => {
      if (e) e.stopPropagation();
      if (!currentExpression || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        toast({
          title: 'Audio non supporté',
          description: 'La synthèse vocale n’est pas disponible sur ce navigateur.',
        });
        return;
      }

      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(currentExpression.expression);
        utterance.lang = currentExpression.language === 'fr' ? 'fr-FR' : 'en-US';
        utterance.rate = 0.9;

        utterance.onstart = () => setIsSpeaking(true);
        utterance.onend = () => setIsSpeaking(false);
        utterance.onerror = () => setIsSpeaking(false);

        window.speechSynthesis.speak(utterance);
      } catch {
        setIsSpeaking(false);
      }
    },
    [currentExpression, toast]
  );

  const handleShare = useCallback(
    async (e?: React.MouseEvent) => {
      if (e) e.stopPropagation();
      if (!currentExpression) return;

      const shareText = `🗣️ Expression sur Kol Youm : "${currentExpression.expression}"
💡 Sens : ${currentExpression.meaningFR}
👉 Équivalent : ${currentExpression.language === 'en' ? currentExpression.equivalentFR : currentExpression.equivalentEN}
💬 Comment l'utiliser : ${currentExpression.howToUse.contextFR}
Exemple : "${currentExpression.howToUse.dialogue.speakerB.textFR}"`;

      if (navigator.share) {
        try {
          await navigator.share({
            title: `Expression : ${currentExpression.expression}`,
            text: shareText,
          });
          return;
        } catch {}
      }

      try {
        await navigator.clipboard.writeText(shareText);
        setCopied(true);
        toast({
          title: 'Copié !',
          description: 'L’expression est prête à être partagée.',
        });
        setTimeout(() => setCopied(false), 2500);
      } catch {
        toast({
          title: 'Erreur',
          description: 'Impossible de copier le texte.',
        });
      }
    },
    [currentExpression, toast]
  );

  const isEn = currentExpression ? currentExpression.language === 'en' : langFilter === 'en';
  const equivalentText = currentExpression
    ? isEn
      ? currentExpression.equivalentFR
      : currentExpression.equivalentEN
    : '';

  return (
    <>
      {/* CARTE COMPACTE (PLIÉE) EN HAUT DE 5AMEM */}
      <Card
        onClick={() => currentExpression && setIsModalOpen(true)}
        className={cn(
          'relative overflow-hidden border border-primary/20 bg-gradient-to-br from-card via-card to-primary/5 shadow-sm transition-all duration-300',
          currentExpression && 'cursor-pointer hover:shadow-md hover:border-primary/40'
        )}
      >
        {/* Bandeau fin coloré selon la langue */}
        <div
          className={cn(
            'absolute top-0 left-0 right-0 h-1',
            isEn
              ? 'bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500'
              : 'bg-gradient-to-r from-rose-500 via-amber-500 to-emerald-500'
          )}
        />

        <CardHeader className="py-3.5 px-4 sm:px-5 space-y-2 select-none">
          {/* Ligne supérieure : Label + Sélecteur rapide + Bouton nouvelle expression */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="flex items-center justify-center w-6 h-6 rounded-md bg-primary/10 text-primary">
                <Sparkles className="w-3.5 h-3.5" />
              </span>
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Expression du Moment
              </span>
              {currentExpression && !isLoadingFresh && (
                <Badge
                  variant="outline"
                  className={cn(
                    'text-[10px] font-medium px-2 py-0 border',
                    isEn
                      ? 'border-blue-500/30 text-blue-600 dark:text-blue-400 bg-blue-500/10'
                      : 'border-emerald-500/30 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10'
                  )}
                >
                  {isEn ? '🇬🇧 EN' : '🇫🇷 FR'}
                </Badge>
              )}
            </div>

            <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
              {/* Sélecteur de langue */}
              <div className="inline-flex rounded-lg border border-border/60 bg-muted/60 p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={(e) => handleLangChange('all', e)}
                  className={cn(
                    'px-2 py-0.5 rounded transition-all font-medium',
                    langFilter === 'all'
                      ? 'bg-background text-foreground shadow-xs font-semibold'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  Mix
                </button>
                <button
                  type="button"
                  onClick={(e) => handleLangChange('en', e)}
                  className={cn(
                    'px-2 py-0.5 rounded transition-all font-medium',
                    langFilter === 'en'
                      ? 'bg-background text-foreground shadow-xs font-semibold'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  🇬🇧 EN
                </button>
                <button
                  type="button"
                  onClick={(e) => handleLangChange('fr', e)}
                  className={cn(
                    'px-2 py-0.5 rounded transition-all font-medium',
                    langFilter === 'fr'
                      ? 'bg-background text-foreground shadow-xs font-semibold'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  🇫🇷 FR
                </button>
              </div>

              <Button
                variant="ghost"
                size="icon"
                onClick={handleNextFresh}
                disabled={isLoadingFresh}
                title="Générer une nouvelle expression inédite"
                className="h-7 w-7 text-muted-foreground hover:text-foreground rounded-lg"
              >
                {isLoadingFresh ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                ) : (
                  <Shuffle className="w-3.5 h-3.5" />
                )}
              </Button>
            </div>
          </div>

          {/* Ligne principale : Expression en en-tête */}
          {isLoadingFresh && !currentExpression ? (
            <div className="flex items-center gap-2 py-1 text-sm text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin text-primary" />
              <span>Génération d'une nouvelle expression...</span>
            </div>
          ) : currentExpression ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg sm:text-xl font-bold tracking-tight text-foreground font-headline flex items-center gap-1.5">
                  <Quote className="w-3.5 h-3.5 text-primary shrink-0 opacity-40 rotate-180" />
                  <span className={cn(isLoadingFresh && 'opacity-50 transition-opacity')}>
                    {currentExpression.expression}
                  </span>
                  <Quote className="w-3.5 h-3.5 text-primary shrink-0 opacity-40" />
                </h3>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={handlePronounce}
                  disabled={isSpeaking}
                  className={cn(
                    'h-6 px-2 text-[11px] rounded-full border-primary/30 text-primary hover:bg-primary/10 gap-1 transition-all',
                    isSpeaking && 'animate-pulse bg-primary/20'
                  )}
                  title="Écouter la prononciation"
                >
                  <Volume2 className="w-3 h-3" />
                </Button>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-2.5 text-xs">
                {equivalentText && (
                  <span className="truncate max-w-[220px] sm:max-w-[240px] text-muted-foreground">
                    ≈ <span className="italic font-medium text-foreground/85">{equivalentText}</span>
                  </span>
                )}
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary bg-primary/10 px-2.5 py-1 rounded-full shrink-0">
                  <span>Comment l'utiliser</span>
                  <ArrowUpRight className="w-3 h-3" />
                </span>
              </div>
            </div>
          ) : null}
        </CardHeader>
      </Card>

      {/* MODALE AÉRÉE ET MODERNE */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="w-[94vw] sm:max-w-xl max-h-[90vh] overflow-hidden p-0 rounded-3xl border border-border/60 shadow-2xl bg-background/95 backdrop-blur-2xl gap-0">
          <ModalFrostFrame variant="dialog" />
          <div className="overflow-y-auto max-h-[90vh]">
          {currentExpression && (
            <>
              {/* En-tête de la modale avec gradient doux et espace généreux */}
              <div
                className={cn(
                  'relative px-6 sm:px-8 pt-7 pb-6 border-b border-border/40',
                  isEn
                    ? 'bg-gradient-to-br from-blue-500/10 via-indigo-500/5 to-transparent'
                    : 'bg-gradient-to-br from-rose-500/10 via-amber-500/5 to-transparent'
                )}
              >
                <DialogHeader className="space-y-4 text-left">
                  {/* Badges haut */}
                  <div className="flex items-center justify-between gap-2 pr-8">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge
                        variant="outline"
                        className={cn(
                          'text-xs font-semibold px-3 py-0.5 rounded-full border',
                          isEn
                            ? 'border-blue-500/30 text-blue-600 dark:text-blue-400 bg-blue-500/10'
                            : 'border-emerald-500/30 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10'
                        )}
                      >
                        {isEn ? '🇬🇧 English Idiom' : '🇫🇷 Expression Française'}
                      </Badge>
                      <Badge variant="secondary" className="text-xs font-normal rounded-full px-3 py-0.5">
                        {currentExpression.categoryLabelFR}
                      </Badge>
                    </div>
                  </div>

                  {/* Titre de l'expression très lisible */}
                  <div className="space-y-2">
                    <DialogTitle className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground font-headline leading-snug">
                      « {currentExpression.expression} »
                    </DialogTitle>
                    <DialogDescription className="sr-only">
                      Détails et guide d'utilisation pour l'expression {currentExpression.expression}
                    </DialogDescription>

                    <div className="flex items-center gap-3 flex-wrap pt-1">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handlePronounce}
                        disabled={isSpeaking}
                        className={cn(
                          'h-8 px-3.5 text-xs rounded-full border-primary/30 text-primary hover:bg-primary/10 gap-1.5 font-medium transition-all',
                          isSpeaking && 'animate-pulse bg-primary/20'
                        )}
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>{isSpeaking ? 'Lecture...' : 'Écouter la prononciation'}</span>
                      </Button>

                      {currentExpression.pronunciation && (
                        <span className="text-xs font-mono text-muted-foreground bg-muted/60 px-2.5 py-1 rounded-full">
                          {currentExpression.pronunciation}
                        </span>
                      )}
                    </div>
                  </div>
                </DialogHeader>
              </div>

              {/* Corps de la modale très aéré */}
              <div className="px-6 sm:px-8 py-6 space-y-6">
                {/* 1. Significations FR / EN */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rounded-2xl bg-muted/40 border border-border/50 p-4 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                      <BookOpenCheck className="w-3.5 h-3.5" />
                      <span>🇫🇷 En Français</span>
                    </div>
                    <p className="text-sm text-foreground leading-relaxed font-medium">
                      {currentExpression.meaningFR}
                    </p>
                    {currentExpression.equivalentFR && (
                      <div className="pt-1 border-t border-border/40 text-xs text-muted-foreground">
                        <span className="font-semibold text-foreground/80">Équivalent : </span>
                        <span className="italic">{currentExpression.equivalentFR}</span>
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl bg-muted/40 border border-border/50 p-4 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                      <BookOpenCheck className="w-3.5 h-3.5" />
                      <span>🇬🇧 In English</span>
                    </div>
                    <p className="text-sm text-foreground leading-relaxed font-medium">
                      {currentExpression.meaningEN}
                    </p>
                    {currentExpression.equivalentEN && (
                      <div className="pt-1 border-t border-border/40 text-xs text-muted-foreground">
                        <span className="font-semibold text-foreground/80">Equivalent : </span>
                        <span className="italic">{currentExpression.equivalentEN}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* 2. Comment l'utiliser (Contexte) */}
                <div className="rounded-2xl border border-primary/15 bg-primary/[0.04] p-5 space-y-3.5">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
                    <MessageSquareQuote className="w-4 h-4" />
                    <span>Comment l'utiliser en conversation</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm leading-relaxed">
                    <div className="space-y-1">
                      <span className="text-xs font-semibold text-foreground/75 block">📌 Contexte FR</span>
                      <p className="text-muted-foreground text-xs sm:text-sm">
                        {currentExpression.howToUse.contextFR}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <span className="text-xs font-semibold text-foreground/75 block">📌 Context EN</span>
                      <p className="text-muted-foreground text-xs sm:text-sm">
                        {currentExpression.howToUse.contextEN}
                      </p>
                    </div>
                  </div>
                </div>

                {/* 3. Dialogue concret façon messagerie moderne */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      💬 Mise en situation réelle
                    </span>

                    <div className="inline-flex rounded-full bg-muted p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setDialogueLang('both')}
                        className={cn(
                          'px-2.5 py-0.5 rounded-full transition-all',
                          dialogueLang === 'both'
                            ? 'bg-background font-semibold text-foreground shadow-xs'
                            : 'text-muted-foreground hover:text-foreground'
                        )}
                      >
                        FR & EN
                      </button>
                      <button
                        type="button"
                        onClick={() => setDialogueLang('target')}
                        className={cn(
                          'px-2.5 py-0.5 rounded-full transition-all',
                          dialogueLang === 'target'
                            ? 'bg-background font-semibold text-foreground shadow-xs'
                            : 'text-muted-foreground hover:text-foreground'
                        )}
                      >
                        {isEn ? 'English only' : 'Français uniquement'}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3 pt-1">
                    {/* Bulle A */}
                    <div className="flex flex-col items-start max-w-[88%]">
                      <span className="text-[10px] font-semibold text-muted-foreground ml-2 mb-1">
                        Interlocuteur A
                      </span>
                      <div className="rounded-2xl rounded-tl-sm bg-muted/60 border border-border/50 px-4 py-3 text-sm space-y-1">
                        {dialogueLang === 'both' ? (
                          <>
                            <p className="font-medium text-foreground">
                              {currentExpression.howToUse.dialogue.speakerA.textFR}
                            </p>
                            <p className="text-xs text-muted-foreground italic">
                              {currentExpression.howToUse.dialogue.speakerA.textEN}
                            </p>
                          </>
                        ) : (
                          <p className="font-medium text-foreground">
                            {isEn
                              ? currentExpression.howToUse.dialogue.speakerA.textEN
                              : currentExpression.howToUse.dialogue.speakerA.textFR}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Bulle B */}
                    <div className="flex flex-col items-end ml-auto max-w-[88%]">
                      <span className="text-[10px] font-semibold text-primary mr-2 mb-1">
                        Vous (avec l'expression)
                      </span>
                      <div className="rounded-2xl rounded-tr-sm bg-primary/10 border border-primary/20 px-4 py-3 text-sm space-y-1 text-left">
                        {dialogueLang === 'both' ? (
                          <>
                            <p className="font-semibold text-foreground">
                              {currentExpression.howToUse.dialogue.speakerB.textFR}
                            </p>
                            <p className="text-xs text-primary/80 italic font-medium">
                              {currentExpression.howToUse.dialogue.speakerB.textEN}
                            </p>
                          </>
                        ) : (
                          <p className="font-semibold text-foreground">
                            {isEn
                              ? currentExpression.howToUse.dialogue.speakerB.textEN
                              : currentExpression.howToUse.dialogue.speakerB.textFR}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 4. Origine & Astuce culturelle */}
                {currentExpression.howToUse.tipFR && (
                  <div className="flex items-start gap-3 rounded-2xl bg-amber-500/[0.07] border border-amber-500/20 p-4 text-sm">
                    <Lightbulb className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <span className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 block">
                        Le saviez-vous ?
                      </span>
                      <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
                        {currentExpression.howToUse.tipFR}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Barre d'actions en bas de modale */}
              <div className="px-6 sm:px-8 py-4 bg-muted/30 border-t border-border/50 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleShare}
                    className="h-9 px-3 rounded-full text-xs text-muted-foreground hover:text-foreground gap-1.5"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                        <span className="text-emerald-600 font-semibold">Copié !</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="w-3.5 h-3.5" />
                        <span>Partager</span>
                      </>
                    )}
                  </Button>
                </div>

                <Button
                  onClick={handleNextFresh}
                  disabled={isLoadingFresh}
                  className="h-9 px-5 rounded-full text-xs font-semibold gap-2 shadow-sm"
                >
                  {isLoadingFresh ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Création en cours...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Nouvelle expression inédite</span>
                    </>
                  )}
                </Button>
              </div>
            </>
          )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
