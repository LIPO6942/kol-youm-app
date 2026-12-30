
'use client';

import { useMemo, useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/use-auth';

import { suggestOutfit } from '@/ai/flows/intelligent-outfit-suggestion-fixed';
import type { SuggestOutfitInput, SuggestOutfitOutput } from '@/ai/flows/intelligent-outfit-suggestion.types';
import { generateOutfitFromPhoto } from '@/ai/flows/generate-outfit-from-photo-flow-fixed';
import { generateOutfitImage } from '@/ai/flows/generate-outfit-image-ai';
import type { GenerateOutfitFromPhotoOutput, GenerateOutfitFromPhotoInput } from '@/ai/flows/generate-outfit-from-photo-flow.types';
import { regeneratePhotoOutfitPart } from '@/ai/flows/regenerate-photo-outfit-part-flow-fixed';

import { OutfitForm } from './outfit-form';
import { OutfitDisplay } from './outfit-display';
import { WeatherHeroCard } from './weather-hero-card';

// Extended type to include imageDataUri for each part
export type PhotoSuggestionPart = {
  description: string;
  imageDataUri: string;
};
export type PhotoSuggestion = {
  haut: PhotoSuggestionPart;
  bas: PhotoSuggestionPart;
  chaussures: PhotoSuggestionPart;
  accessoires: PhotoSuggestionPart;
};
export type OutfitPart = keyof PhotoSuggestion;


const handleAiError = (error: any, toast: any) => {
  console.error('AI Error Detail:', error);
  const errorMessage = String(error.message || '');
  toast({
    variant: 'destructive',
    title: 'Petit contretemps IA',
    description: "L'IA a du mal à générer certaines images pour le moment. Vous pouvez essayer de régénérer chaque vêtement individuellement.",
  });
};


export default function OutfitSuggester() {
  const { userProfile } = useAuth();
  const [suggestion, setSuggestion] = useState<SuggestOutfitOutput | null>(null);
  const [photoSuggestion, setPhotoSuggestion] = useState<PhotoSuggestion | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const { toast } = useToast();

  const [currentPhotoConstraints, setCurrentPhotoConstraints] = useState<GenerateOutfitFromPhotoInput | null>(null);
  const [regeneratingPart, setRegeneratingPart] = useState<OutfitPart | null>(null);
  const [baseItemPhoto, setBaseItemPhoto] = useState<string | null>(null);

  // Charger la dernière suggestion personnalisée sauvegardée au montage (évite de régénérer au rafraîchissement)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const savedPhoto = localStorage.getItem('kolyoum_saved_photo_suggestion');
        const savedBase = localStorage.getItem('kolyoum_saved_base_item_photo');
        const savedConstraints = localStorage.getItem('kolyoum_saved_photo_constraints');
        if (savedPhoto && savedBase) {
          setPhotoSuggestion(JSON.parse(savedPhoto));
          setBaseItemPhoto(savedBase);
          if (savedConstraints) {
            setCurrentPhotoConstraints(JSON.parse(savedConstraints));
          }
          setShowCustomSection(true);
        } else {
          const savedSuggestion = localStorage.getItem('kolyoum_saved_custom_suggestion');
          if (savedSuggestion) {
            setSuggestion(JSON.parse(savedSuggestion));
            setShowCustomSection(true);
          }
        }
      } catch (e) {
        console.warn('Erreur chargement suggestion personnalisée sauvegardée:', e);
      }
    }
  }, []);

  const getSuggestion = async (input: SuggestOutfitInput & { baseItemPhotoDataUri?: string, baseItemType?: 'haut' | 'bas' | 'chaussures' | 'accessoires' }) => {
    setIsGenerating(true);
    setSuggestion(null);
    setPhotoSuggestion(null);
    setBaseItemPhoto(null);
    setCurrentPhotoConstraints(null);

    const commonInput = {
      scheduleKeywords: input.scheduleKeywords,
      weather: input.weather,
      occasion: input.occasion,
      preferredColors: input.preferredColors,
      gender: userProfile?.gender,
    };

    // Helper: map occasion/schedule to wardrobe style
    const resolveTargetStyle = (occasion?: string, schedule?: string): 'Professionnel' | 'Décontracté' | 'Chic' | 'Sportif' => {
      const occ = (occasion || '').toLowerCase();
      const sch = (schedule || '').toLowerCase();
      if (occ.includes('professionnel') || sch.includes('réunion') || sch.includes('bureau')) return 'Professionnel';
      if (occ.includes('chic') || sch.includes('soirée') || sch.includes('gala') || sch.includes('mariage')) return 'Chic';
      if (occ.includes('sport') || sch.includes('sport') || sch.includes('gym') || sch.includes('course')) return 'Sportif';
      return 'Décontracté';
    };

    // Build a coherent suggestion from wardrobe (no AI) when selection is from wardrobe
    const trySuggestFromWardrobe = (): SuggestOutfitOutput | null => {
      const wardrobe = userProfile?.wardrobe || [];
      if (!wardrobe.length) return null;
      const targetStyle = resolveTargetStyle(input.occasion, input.scheduleKeywords);
      const filtered = wardrobe.filter((w: any) => w.style === targetStyle).sort((a: any, b: any) => (b.createdAt || 0) - (a.createdAt || 0));
      if (!filtered.length) return null;
      // Pick one per missing category, avoiding the base type
      const pick = (type: 'haut' | 'bas' | 'chaussures' | 'accessoires') => filtered.find((w: any) => w.type === type);
      const parts: Record<'haut' | 'bas' | 'chaussures' | 'accessoires', string> = {
        haut: 'N/A', bas: 'N/A', chaussures: 'N/A', accessoires: 'N/A'
      };
      const base = input.baseItemType;
      if (base !== 'haut') parts.haut = pick('haut') ? `${targetStyle} - haut assorti` : 'N/A';
      if (base !== 'bas') parts.bas = pick('bas') ? `${targetStyle} - bas assorti` : 'N/A';
      if (base !== 'chaussures') parts.chaussures = pick('chaussures') ? `${targetStyle} - chaussures adaptées` : 'N/A';
      if (base !== 'accessoires') {
        // Weather heuristic: add écharpe/parapluie mention
        const wx = (input.weather || '').toLowerCase();
        const acc = pick('accessoires');
        if (acc) {
          if (wx.includes('pluie')) parts.accessoires = `${targetStyle} - accessoires adaptés (parapluie si possible)`;
          else if (wx.includes('froid')) parts.accessoires = `${targetStyle} - accessoires chauds (écharpe si possible)`;
          else parts.accessoires = `${targetStyle} - accessoires discrets`;
        }
      }
      const summary = `Tenue ${targetStyle.toLowerCase()} construite autour de votre pièce, adaptée à la météo (${input.weather}).`;
      return {
        haut: parts.haut,
        bas: parts.bas,
        chaussures: parts.chaussures,
        accessoires: parts.accessoires,
        suggestionText: summary,
      };
    };

    try {
      if (input.baseItemPhotoDataUri && input.baseItemType) {
        // If source is wardrobe, use local coherent selection first
        // @ts-ignore
        if ((input as any).source === 'wardrobe') {
          const local = trySuggestFromWardrobe();
          if (local) {
            setSuggestion(local);
            return;
          }
        }
        const photoInput: GenerateOutfitFromPhotoInput = {
          ...commonInput,
          baseItemPhotoDataUri: input.baseItemPhotoDataUri,
          baseItemType: input.baseItemType,
        };
        setCurrentPhotoConstraints(photoInput);
        setBaseItemPhoto(input.baseItemPhotoDataUri);
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('kolyoum_saved_photo_constraints', JSON.stringify(photoInput));
            localStorage.setItem('kolyoum_saved_base_item_photo', input.baseItemPhotoDataUri);
          } catch (e) {}
        }

        const descriptionResult = await generateOutfitFromPhoto(photoInput);

        const partsToGenerate = Object.entries(descriptionResult)
          .map(([key, value]: [string, any]) => ({ key: key as OutfitPart, description: (value?.description as string) }))
          .filter(p => p.description && p.description !== 'N/A');

        const initialPhotoSuggestion: PhotoSuggestion = {
          haut: { description: 'N/A', imageDataUri: '' },
          bas: { description: 'N/A', imageDataUri: '' },
          chaussures: { description: 'N/A', imageDataUri: '' },
          accessoires: { description: 'N/A', imageDataUri: '' },
        };

        // Fill descriptions first
        Object.entries(descriptionResult).forEach(([keyStr, value]: [string, any]) => {
          const key = keyStr as OutfitPart;
          if (value?.description && value.description !== 'N/A') {
            initialPhotoSuggestion[key].description = value.description;
          }
        });

        setPhotoSuggestion(initialPhotoSuggestion);
        setSuggestion(null);

        // Generate images progressively without artificial delays
        partsToGenerate.forEach((part) => {
          generateOutfitImage({ itemDescription: part.description, gender: userProfile?.gender, category: part.key })
            .then(imageResult => {
              setPhotoSuggestion((prev: PhotoSuggestion | null) => {
                if (!prev) return null;
                const updated = {
                  ...prev,
                  [part.key]: {
                    ...prev[part.key],
                    imageDataUri: imageResult.imageDataUri
                  }
                };
                if (typeof window !== 'undefined') {
                  try {
                    localStorage.setItem('kolyoum_saved_photo_suggestion', JSON.stringify(updated));
                  } catch (e) {}
                }
                return updated;
              });
            })
            .catch(error => {
              console.error(`Failed to generate image for ${part.key}:`, error);
            });
        });

      } else {
        setPhotoSuggestion(null);
        const result = await suggestOutfit({ ...commonInput, baseItem: input.baseItem });
        setSuggestion(result);
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('kolyoum_saved_custom_suggestion', JSON.stringify(result));
            localStorage.removeItem('kolyoum_saved_photo_suggestion');
          } catch (e) {}
        }
      }

    } catch (error) {
      handleAiError(error, toast);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRegeneratePhotoPart = async (part: OutfitPart) => {
    if (!currentPhotoConstraints || !photoSuggestion || regeneratingPart) return;

    setRegeneratingPart(part);
    try {
      const currentOutfitDescriptions = {
        haut: photoSuggestion.haut.description,
        bas: photoSuggestion.bas.description,
        chaussures: photoSuggestion.chaussures.description,
        accessoires: photoSuggestion.accessoires.description,
      };

      const { newDescription } = await regeneratePhotoOutfitPart({
        originalInput: currentPhotoConstraints,
        currentOutfitDescriptions: currentOutfitDescriptions,
        partToChange: part,
        currentPartDescription: photoSuggestion[part].description,
      });

      const { imageDataUri } = await generateOutfitImage({
        itemDescription: newDescription,
        gender: userProfile?.gender,
        category: part
      });

      setPhotoSuggestion((prev: PhotoSuggestion | null) => {
        if (!prev) return null;
        const updated = {
          ...prev,
          [part]: {
            description: newDescription,
            imageDataUri: imageDataUri
          }
        };
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('kolyoum_saved_photo_suggestion', JSON.stringify(updated));
          } catch (e) {}
        }
        return updated;
      });

    } catch (error) {
      handleAiError(error, toast);
    } finally {
      setRegeneratingPart(null);
    }
  };


  const handleApplyDailyWeatherOutfit = (
    outfit: SuggestOutfitOutput,
    _context: { weatherLabel: string; occasion: string }
  ) => {
    setSuggestion(outfit);
    setPhotoSuggestion(null);
    setBaseItemPhoto(null);
    setCurrentPhotoConstraints(null);
  };

  const [showCustomSection, setShowCustomSection] = useState(false);

  const handleToggleCustomSection = () => {
    setShowCustomSection(prev => {
      const next = !prev;
      if (next) {
        setTimeout(() => {
          const formEl = document.getElementById('stylek-manual-form');
          if (formEl) formEl.scrollIntoView({ behavior: 'smooth' });
        }, 150);
      }
      return next;
    });
  };

  return (
    <div className="space-y-6">
      <WeatherHeroCard
        gender={userProfile?.gender || 'Homme'}
        wardrobe={userProfile?.wardrobe || []}
        fullBodyPhotoUrl={userProfile?.fullBodyPhotoUrl}
        closeupPhotoUrl={userProfile?.closeupPhotoUrl}
        heightCm={userProfile?.heightCm ?? undefined}
        weightKg={userProfile?.weightKg ?? undefined}
        onApplyOutfit={handleApplyDailyWeatherOutfit}
        onScrollToForm={handleToggleCustomSection}
        isCustomFormOpen={showCustomSection}
      />

      {/* Bouton discret pour déplier/replier le styliste sur mesure si non ouvert */}
      <div className="flex justify-center pt-1">
        <button
          type="button"
          onClick={handleToggleCustomSection}
          className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors px-4 py-2 rounded-xl bg-muted/40 hover:bg-muted/70 border border-border/50"
        >
          <span>{showCustomSection ? "▲ Masquer la personnalisation avancée" : "▼ Besoin d'une tenue pour un événement précis ? (Mariage, Réunion, Soirée...)"}</span>
        </button>
      </div>

      {showCustomSection && (
        <div className="animate-in fade-in-50 duration-300 space-y-4 pt-2">
          <div className="text-center space-y-1">
            <h2 className="text-lg sm:text-xl font-bold font-headline text-foreground">
              Styliste sur-mesure pour occasion spécifique
            </h2>
            <p className="text-xs text-muted-foreground max-w-lg mx-auto">
              Précisez vos contraintes ou sélectionnez une pièce de votre dressing pour composer une tenue personnalisée.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
            <Card id="stylek-manual-form" className="scroll-mt-6">
              <OutfitForm
                isLoading={isGenerating}
                onSuggestOutfit={(input) => {
                  setShowCustomSection(true);
                  getSuggestion(input);
                }}
              />
            </Card>

            <Card className="min-h-[500px] flex flex-col justify-center items-center sticky top-24">
              <OutfitDisplay
                isLoading={isGenerating}
                suggestion={suggestion}
                photoSuggestion={photoSuggestion}
                gender={userProfile?.gender}
                onRegeneratePart={handleRegeneratePhotoPart}
                regeneratingPart={regeneratingPart}
                baseItemPhoto={baseItemPhoto}
              />
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
