'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  getDailyExpression, 
  getRandomExpression, 
  type DailyExpression, 
  type ExpressionLanguage 
} from '@/lib/5amem/daily-expressions';
import { 
  Volume2, 
  Sparkles, 
  Share2, 
  Check, 
  Shuffle, 
  ChevronDown, 
  ChevronUp, 
  Lightbulb, 
  Languages, 
  MessageSquareQuote,
  Quote
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

export default function DailyExpressionCard() {
  const { toast } = useToast();
  const [langFilter, setLangFilter] = useState<'all' | 'fr' | 'en'>('all');
  const [currentExpression, setCurrentExpression] = useState<DailyExpression | null>(null);
  const [isExpanded, setIsExpanded] = useState(true);
  const [copied, setCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [dialogueLang, setDialogueLang] = useState<'both' | 'target'>('both');

  // Initialisation avec l'expression du jour
  useEffect(() => {
    // Restaurer préférence utilisateur éventuelle
    try {
      const savedLang = localStorage.getItem('kolyoum_expression_lang') as 'all' | 'fr' | 'en' | null;
      if (savedLang && ['all', 'fr', 'en'].includes(savedLang)) {
        setLangFilter(savedLang);
        setCurrentExpression(getDailyExpression(undefined, savedLang));
        return;
      }
    } catch {}

    setCurrentExpression(getDailyExpression(undefined, 'all'));
  }, []);

  // Changement de filtre de langue
  const handleLangChange = useCallback((newLang: 'all' | 'fr' | 'en') => {
    setLangFilter(newLang);
    try {
      localStorage.setItem('kolyoum_expression_lang', newLang);
    } catch {}
    setCurrentExpression(getDailyExpression(undefined, newLang));
  }, []);

  // Découvrir une autre expression
  const handleNextRandom = useCallback(() => {
    if (!currentExpression) return;
    const nextExp = getRandomExpression(currentExpression.id, langFilter);
    setCurrentExpression(nextExp);
  }, [currentExpression, langFilter]);

  // Prononciation audio via SpeechSynthesis natif
  const handlePronounce = useCallback(() => {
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
      utterance.rate = 0.9; // légèrement plus lent pour bien articuler

      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);

      window.speechSynthesis.speak(utterance);
    } catch (e) {
      console.warn('Erreur synthèse vocale:', e);
      setIsSpeaking(false);
    }
  }, [currentExpression, toast]);

  // Partager ou copier l'expression
  const handleShare = useCallback(async () => {
    if (!currentExpression) return;

    const shareText = `🗣️ Expression du jour sur Kol Youm : "${currentExpression.expression}"
💡 Sens : ${currentExpression.meaningFR}
👉 Équivalent : ${currentExpression.language === 'en' ? currentExpression.equivalentFR : currentExpression.equivalentEN}
💬 Comment l'utiliser : ${currentExpression.howToUse.contextFR}
Exemple : "${currentExpression.howToUse.dialogue.speakerB.textFR}"`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: `Expression du jour : ${currentExpression.expression}`,
          text: shareText,
        });
        return;
      } catch (err) {
        // Annulé ou non supporté, on bascule sur la copie
      }
    }

    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      toast({
        title: 'Copié dans le presse-papiers !',
        description: 'Vous pouvez maintenant partager l’expression avec vos amis.',
      });
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast({
        title: 'Erreur',
        description: 'Impossible de copier dans le presse-papiers.',
      });
    }
  }, [currentExpression, toast]);

  if (!currentExpression) return null;

  const isEn = currentExpression.language === 'en';

  return (
    <Card className="relative overflow-hidden border border-primary/20 bg-gradient-to-br from-card via-card to-primary/5 shadow-md">
      {/* Accent de couleur décoratif en arrière-plan */}
      <div 
        className={cn(
          "absolute top-0 left-0 right-0 h-1.5",
          isEn 
            ? "bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500" 
            : "bg-gradient-to-r from-rose-500 via-amber-500 to-emerald-500"
        )} 
      />

      <CardHeader className="pt-4 pb-2 px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Badge & Date */}
          <div className="flex items-center gap-2">
            <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-primary/10 text-primary font-bold text-xs shadow-inner">
              <Sparkles className="w-4 h-4 text-primary" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  L'Expression du Jour
                </span>
                <Badge 
                  variant="outline" 
                  className={cn(
                    "text-[10px] font-medium px-2 py-0 border",
                    isEn 
                      ? "border-blue-500/30 text-blue-600 dark:text-blue-400 bg-blue-500/10" 
                      : "border-emerald-500/30 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10"
                  )}
                >
                  {isEn ? '🇬🇧 English Idiom' : '🇫🇷 Expression Française'}
                </Badge>
              </div>
            </div>
          </div>

          {/* Sélecteur de langue & Actions */}
          <div className="flex items-center gap-1">
            <div className="inline-flex rounded-lg border border-border/60 bg-muted/50 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => handleLangChange('all')}
                className={cn(
                  "px-2 py-1 rounded-md transition-all font-medium",
                  langFilter === 'all' 
                    ? "bg-background text-foreground shadow-xs font-semibold" 
                    : "text-muted-foreground hover:text-foreground"
                )}
                title="Toutes les expressions"
              >
                Mix
              </button>
              <button
                type="button"
                onClick={() => handleLangChange('en')}
                className={cn(
                  "px-2 py-1 rounded-md transition-all font-medium flex items-center gap-1",
                  langFilter === 'en' 
                    ? "bg-background text-foreground shadow-xs font-semibold" 
                    : "text-muted-foreground hover:text-foreground"
                )}
                title="Expressions en Anglais"
              >
                🇬🇧 EN
              </button>
              <button
                type="button"
                onClick={() => handleLangChange('fr')}
                className={cn(
                  "px-2 py-1 rounded-md transition-all font-medium flex items-center gap-1",
                  langFilter === 'fr' 
                    ? "bg-background text-foreground shadow-xs font-semibold" 
                    : "text-muted-foreground hover:text-foreground"
                )}
                title="Expressions en Français"
              >
                🇫🇷 FR
              </button>
            </div>

            <Button
              variant="ghost"
              size="icon"
              onClick={handleNextRandom}
              title="Découvrir une autre expression"
              className="h-8 w-8 text-muted-foreground hover:text-foreground rounded-lg"
            >
              <Shuffle className="w-4 h-4" />
            </Button>

            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsExpanded(!isExpanded)}
              title={isExpanded ? "Réduire la carte" : "Développer les détails"}
              className="h-8 w-8 text-muted-foreground hover:text-foreground rounded-lg"
            >
              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="px-4 sm:px-6 pb-4 pt-1 space-y-4">
        {/* En-tête de l'expression mise en vedette */}
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 border-b border-border/40 pb-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground font-headline flex items-center gap-2">
                <Quote className="w-4 h-4 text-primary shrink-0 opacity-40 rotate-180" />
                <span>{currentExpression.expression}</span>
                <Quote className="w-4 h-4 text-primary shrink-0 opacity-40" />
              </h3>

              <Button
                variant="outline"
                size="sm"
                onClick={handlePronounce}
                disabled={isSpeaking}
                className={cn(
                  "h-7 px-2 text-xs rounded-full border-primary/30 text-primary hover:bg-primary/10 gap-1.5 transition-all",
                  isSpeaking && "animate-pulse bg-primary/20"
                )}
                title="Écouter la prononciation exacte"
              >
                <Volume2 className={cn("w-3.5 h-3.5", isSpeaking && "text-primary")} />
                <span className="hidden xs:inline">Écouter</span>
              </Button>
            </div>

            {currentExpression.pronunciation && (
              <p className="text-xs font-mono text-muted-foreground/80 pl-6">
                {currentExpression.pronunciation}
              </p>
            )}
          </div>

          <Badge variant="secondary" className="self-start text-[11px] font-normal text-muted-foreground">
            {currentExpression.categoryLabelFR}
          </Badge>
        </div>

        {/* Définitions et Équivalents FR / EN */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-muted/30 rounded-xl p-3 sm:p-4 border border-border/50">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
              <span>🇫🇷 Ce que ça signifie :</span>
            </div>
            <p className="text-xs sm:text-sm text-foreground/90 pl-3.5 font-medium leading-relaxed">
              {currentExpression.meaningFR}
            </p>
            {currentExpression.equivalentFR && isEn && (
              <p className="text-[11px] text-muted-foreground pl-3.5">
                <span className="font-semibold text-foreground/80">Équivalent français :</span>{' '}
                <span className="italic">{currentExpression.equivalentFR}</span>
              </p>
            )}
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
              <span>🇬🇧 In English :</span>
            </div>
            <p className="text-xs sm:text-sm text-foreground/90 pl-3.5 font-medium leading-relaxed">
              {currentExpression.meaningEN}
            </p>
            {currentExpression.equivalentEN && !isEn && (
              <p className="text-[11px] text-muted-foreground pl-3.5">
                <span className="font-semibold text-foreground/80">English equivalent :</span>{' '}
                <span className="italic">{currentExpression.equivalentEN}</span>
              </p>
            )}
          </div>
        </div>

        {/* Section Dépliable : Comment l'utiliser (FR/EN) & Dialogue concret */}
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25 }}
              className="space-y-3 overflow-hidden pt-1"
            >
              {/* Contexte d'usage (Quand et comment la placer) */}
              <div className="rounded-xl border border-primary/15 bg-primary/5 p-3 sm:p-3.5 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
                  <MessageSquareQuote className="w-4 h-4 text-primary" />
                  <span>Comment l'utiliser en situation (FR / EN) :</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm leading-relaxed">
                  <div>
                    <span className="font-semibold text-foreground/90 block mb-0.5">📌 En français :</span>
                    <p className="text-muted-foreground">{currentExpression.howToUse.contextFR}</p>
                  </div>
                  <div>
                    <span className="font-semibold text-foreground/90 block mb-0.5">📌 In English :</span>
                    <p className="text-muted-foreground">{currentExpression.howToUse.contextEN}</p>
                  </div>
                </div>
              </div>

              {/* Exemple de dialogue en situation */}
              <div className="rounded-xl border border-border/70 bg-card p-3 sm:p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <span className="text-base">💬</span> Exemple de conversation réelle :
                  </span>
                  
                  <div className="flex items-center gap-1 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setDialogueLang('both')}
                      className={cn(
                        "px-2 py-0.5 rounded transition-colors",
                        dialogueLang === 'both' ? "bg-muted font-bold text-foreground" : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      Bilingue (FR & EN)
                    </button>
                    <button
                      type="button"
                      onClick={() => setDialogueLang('target')}
                      className={cn(
                        "px-2 py-0.5 rounded transition-colors",
                        dialogueLang === 'target' ? "bg-muted font-bold text-foreground" : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {isEn ? 'Version anglaise' : 'Version française'}
                    </button>
                  </div>
                </div>

                <div className="space-y-2 text-xs sm:text-sm">
                  {/* Réplique A */}
                  <div className="bg-muted/40 p-2.5 rounded-lg border-l-2 border-muted-foreground/30 space-y-1">
                    <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                      Interlocuteur A
                    </span>
                    {dialogueLang === 'both' ? (
                      <div className="space-y-0.5">
                        <p className="font-medium text-foreground">{currentExpression.howToUse.dialogue.speakerA.textFR}</p>
                        <p className="text-xs text-muted-foreground italic">{currentExpression.howToUse.dialogue.speakerA.textEN}</p>
                      </div>
                    ) : (
                      <p className="font-medium text-foreground">
                        {isEn 
                          ? currentExpression.howToUse.dialogue.speakerA.textEN 
                          : currentExpression.howToUse.dialogue.speakerA.textFR}
                      </p>
                    )}
                  </div>

                  {/* Réplique B (utilisant l'expression) */}
                  <div className="bg-primary/10 p-2.5 rounded-lg border-l-2 border-primary space-y-1">
                    <span className="text-[11px] font-bold text-primary uppercase tracking-wider">
                      Interlocuteur B (avec l'expression)
                    </span>
                    {dialogueLang === 'both' ? (
                      <div className="space-y-0.5">
                        <p className="font-semibold text-foreground">
                          {currentExpression.howToUse.dialogue.speakerB.textFR}
                        </p>
                        <p className="text-xs text-primary/80 italic font-medium">
                          {currentExpression.howToUse.dialogue.speakerB.textEN}
                        </p>
                      </div>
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

              {/* Origine / Astuce */}
              {(currentExpression.howToUse.tipFR || currentExpression.howToUse.tipEN) && (
                <div className="flex items-start gap-2 text-xs text-muted-foreground bg-amber-500/10 border border-amber-500/20 rounded-xl p-3">
                  <Lightbulb className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <span className="font-semibold text-amber-600 dark:text-amber-400">
                      Le saviez-vous ?
                    </span>
                    <p className="text-foreground/80 leading-relaxed">
                      {currentExpression.howToUse.tipFR}
                    </p>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Boutons du bas : Partager / Autre expression */}
        <div className="flex items-center justify-between pt-1 border-t border-border/40 text-xs">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleShare}
            className="text-muted-foreground hover:text-foreground h-8 px-2.5 gap-1.5"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                <span className="text-emerald-600 dark:text-emerald-400 font-medium">Copié !</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5" />
                <span>Partager l'expression</span>
              </>
            )}
          </Button>

          <Button
            variant="secondary"
            size="sm"
            onClick={handleNextRandom}
            className="h-8 px-3 gap-1.5 font-medium shadow-xs"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>Autre expression</span>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
