
'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { NotificationSettings } from '@/components/settings/notification-settings';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Image from 'next/image';
import { useAuth } from '@/hooks/use-auth';
import { updateUserProfile } from '@/lib/firebase/firestore';
import { addPlace, deletePlace, updateCinemaTheaters, PlaceItem } from '@/lib/firebase/firestore';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { ArrowLeft, Save, Edit2, Database, RefreshCw, Plus, Trash2, X, UtensilsCrossed, Coffee, Sandwich, Pizza, Sun, Mountain, ShoppingBag, Loader2, User, UserSquare, UploadCloud, MapPin, Sparkles, Flame, ChefHat, Clapperboard, Film, History, Mail, ArrowRightLeft, RotateCcw, AlertCircle, AlertTriangle, Key, EyeOff, Search, Download, FileSpreadsheet, ShieldCheck } from 'lucide-react';
import { getCompletedCapsules, getSavedFavorites, mergeCompletedCapsules, mergeFavoritesSavoir } from '@/lib/5amem/capsule-storage';
import { findSimilarPlaceInZone, SimilarPlaceMatch } from '@/lib/place-matching-utils';
import { updateCustomDishRules } from '@/lib/firebase/firestore';
import { CUISINE_OPTIONS } from '@/lib/khrouj-stats-utils';
import { Badge } from '@/components/ui/badge';
const TypedBadge = Badge as any;
import { Separator } from '@/components/ui/separator';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Checkbox } from '@/components/ui/checkbox';
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from '@/components/ui/accordion';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useRouter, useSearchParams } from 'next/navigation';
import { cn } from '@/lib/utils';
import { getAge } from '@/lib/age-utils';

// Constante pour la zone globale des cinémas
const GLOBAL_CINEMA_ZONE = "Cinéma";

const formSchema = z.object({
  birthdate: z.string().optional(),
  heightCm: z.string().optional(),
  weightKg: z.string().optional(),
});

const COUNTRIES = [
  'France', 'États-Unis', 'Royaume-Uni', 'Allemagne', 'Italie', 'Espagne',
  'Japon', 'Corée du Sud', 'Canada', 'Australie', 'Inde', 'Chine',
  'Mexique', 'Brésil', 'Argentine', 'Russie', 'Suède', 'Norvège',
  'Danemark', 'Pays-Bas', 'Belgique', 'Suisse', 'Autriche', 'Pologne'
];

interface TfarrejSettings {
  preferredCountries: string[];
  preferredMinRating: number;
}

interface PlaceFormData {
  name: string;
  category: 'café' | 'restaurant' | 'fast-food' | 'bar' | 'parc' | 'musée' | 'cinéma' | 'théâtre' | 'autre';
  address?: string;
  description?: string;
  predefinedArea?: string;
}

interface CategoryPlaces {
  cafes?: string[];
  restaurants?: string[];
  fastFoods?: string[];
  brunch?: string[];
  kharjet?: string[];
  balade?: string[];
  shopping?: string[];
  cinemas?: string[];
}

export interface ClosedPlaceInfo {
  replacedBy?: string;
  category?: string;
  closedAt?: string;
  reason?: string;
}

interface ZoneData {
  zone: string;
  categories: CategoryPlaces;
  specialties?: Record<string, string[]>;
  closedPlaces?: Record<string, ClosedPlaceInfo>;
  ignoredPlaces?: string[];
}

interface PlacesDatabase {
  zones: ZoneData[];
}

const PLACE_CATEGORIES = [
  { value: 'café', label: 'Café' },
  { value: 'restaurant', label: 'Restaurant' },
  { value: 'fast-food', label: 'Fast Food' },
  { value: 'bar', label: 'Bar' },
  { value: 'parc', label: 'Parc' },
  { value: 'musée', label: 'Musée' },
  { value: 'cinéma', label: 'Cinéma' },
  { value: 'théâtre', label: 'Théâtre' },
  { value: 'autre', label: 'Autre' },
];

const PREDEFINED_AREAS = [
  'Ain Zaghouan Nord',
  'Boumhal',
  'Carthage',
  'Centre-ville de Tunis',
  'El Aouina',
  'El Manar',
  'Ennasr',
  'Ezzahra',
  'Gammarth',
  'Hammamet',
  'Jardins de Carthage',
  'La Goulette/Kram',
  'La Marsa',
  'La Soukra',
  'Le Bardo',
  'Les Berges du Lac 1',
  'Les Berges du Lac 2',
  'Menzah 1',
  'Menzah 5',
  'Menzah 6',
  'Menzah 8',
  'Menzah 9',
  'Mutuelleville / Alain Savary',
  'Mégrine',
  'Nabeul'
];

const fileToDataUri = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (error) => reject(error);
    reader.readAsDataURL(file);
  });
};

const compressProfilePhotoToDataUri = async (file: File, maxDim = 1024, quality = 0.85): Promise<string> => {
  const rawDataUri = await fileToDataUri(file);
  if (typeof window === 'undefined') return rawDataUri;
  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => {
      try {
        const largest = Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height);
        const scale = largest > maxDim ? maxDim / largest : 1;
        const targetW = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
        const targetH = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUri);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        resolve(canvas.toDataURL('image/jpeg', quality));
      } catch {
        resolve(rawDataUri);
      }
    };
    img.onerror = () => resolve(rawDataUri);
    img.src = rawDataUri;
  });
};

const PhotoUploader = ({
  title,
  currentImageUrl,
  onImageUpload,
}: {
  title: string,
  currentImageUrl?: string,
  onImageUpload: (dataUri: string) => Promise<void>,
}) => {
  const [isUploading, setIsUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(currentImageUrl || null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    setPreviewUrl(currentImageUrl || null);
  }, [currentImageUrl]);

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) {
      if (file.size > 20 * 1024 * 1024) {
        toast({
          variant: 'destructive',
          title: 'Fichier trop volumineux',
          description: 'Veuillez choisir une image de moins de 20 Mo.',
        });
        return;
      }
      setIsUploading(true);
      try {
        const dataUri = await compressProfilePhotoToDataUri(file, 1024, 0.85);
        setPreviewUrl(dataUri); // Show local preview immediately
        await onImageUpload(dataUri);
      } catch (error) {
        console.error(error);
        toast({ variant: 'destructive', title: 'Erreur de lecture', description: 'Impossible de traiter le fichier image.' });
        setPreviewUrl(currentImageUrl || null); // Revert preview on error
      } finally {
        setIsUploading(false);
      }
    }
  };

  return (
    <div className="space-y-2">
      <Label>{title}</Label>
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileSelect}
        className="hidden"
        accept="image/*"
      />
      <div
        className="relative w-full aspect-[3/4] rounded-lg border-2 border-dashed border-muted-foreground/30 flex flex-col items-center justify-center text-center p-4 cursor-pointer hover:bg-muted/50 transition-colors"
        onClick={() => fileInputRef.current?.click()}
      >
        {isUploading && (
          <div className="absolute inset-0 bg-background/80 flex items-center justify-center z-10">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        )}
        {previewUrl ? (
          <Image src={previewUrl} alt={title} fill unoptimized className="object-cover rounded-md" />
        ) : (
          <div className="text-muted-foreground">
            <UploadCloud className="h-10 w-10 mx-auto mb-2" />
            <p className="font-semibold">Cliquez pour téléverser</p>
            <p className="text-xs">JPG, PNG, WebP (optimisée auto)</p>
          </div>
        )}
      </div>

      

    </div>
  );
};


export default function SettingsPage() {
  const { user, userProfile, updateUserProfile: updateProfile } = useAuth();
  const { toast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const ADMIN_EMAIL = 'moslem.gouia@gmail.com';
  const isAdmin = user?.email?.toLowerCase().trim() === ADMIN_EMAIL;
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'profile' | 'tfarrej' | 'khrouj'>('profile');
  const [tfarrejSettings, setTfarrejSettings] = useState<TfarrejSettings>({
    preferredCountries: [],
    preferredMinRating: 6
  });
  const [isTfarrejLoading, setIsTfarrejLoading] = useState(false);
  const [newPlace, setNewPlace] = useState<PlaceFormData>({
    name: '',
    category: 'café',
    address: '',
    description: '',
    predefinedArea: ''
  });
  const [isAddingPlace, setIsAddingPlace] = useState(false);
  const [databaseMode, setDatabaseMode] = useState(false);
  const [placesDatabase, setPlacesDatabase] = useState<PlacesDatabase | null>(null);
  const [isLoadingDatabase, setIsLoadingDatabase] = useState(false);
  const [editingZone, setEditingZone] = useState<string | null>(null);
  const [editedPlaces, setEditedPlaces] = useState<string[]>([]);
  const [newPlaceName, setNewPlaceName] = useState<string | null>(null);
  const [selectedZone, setSelectedZone] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('cafes');
  const [editingSpecialties, setEditingSpecialties] = useState<{ zone: string; place: string } | null>(null);
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const [currentSpecialties, setCurrentSpecialties] = useState<string[]>([]);
  const [isSavingSpecialties, setIsSavingSpecialties] = useState(false);
  const specialtyInputRef = useRef<HTMLInputElement>(null);
  const [isAddingZone, setIsAddingZone] = useState(false);
  const [newZoneName, setNewZoneName] = useState('');

  // Custom Dish Rules state
  const [newDishKeyword, setNewDishKeyword] = useState('');
  const [newDishCuisine, setNewDishCuisine] = useState('');
  const [isSavingDishRule, setIsSavingDishRule] = useState(false);

  // Cinema Theaters state
  const [newCinemaName, setNewCinemaName] = useState('');
  const [isSavingCinema, setIsSavingCinema] = useState(false);

  // Closed & Replaced Places state
  const [replacingPlace, setReplacingPlace] = useState<{ zone: string; category: string; placeName: string } | null>(null);
  const [replacementNewName, setReplacementNewName] = useState('');
  const [replacementSpecialties, setReplacementSpecialties] = useState('');
  const [replacementReason, setReplacementReason] = useState('');
  const [isSubmittingReplacement, setIsSubmittingReplacement] = useState(false);
  const [zoneToDelete, setZoneToDelete] = useState<string | null>(null);
  const [isDeletingZone, setIsDeletingZone] = useState<boolean>(false);

  // Avertissement de doublon / lieu similaire existant
  const [duplicateWarning, setDuplicateWarning] = useState<{
    match: SimilarPlaceMatch;
    pendingAdd: {
      zone: string;
      category: string;
      placeName: string;
      isEditingMode?: boolean;
      discoveredId?: string;
      ignoreInSourceZone?: string;
    };
  } | null>(null);

  // État de recherche Groq Scout (Admin uniquement)
  const [isScouting, setIsScouting] = useState(false);
  const [discoveredPlaces, setDiscoveredPlaces] = useState<Array<{
    id: string;
    name: string;
    category: string;
    description: string;
    address?: string;
    targetZone: string;
    targetCategory: string;
  }>>([]);
  const [scoutedZone, setScoutedZone] = useState<string>('');
  const [scoutedCategory, setScoutedCategory] = useState<string>('');
  const [serperApiKey, setSerperApiKey] = useState<string>('');
  const [serperKeyInput, setSerperKeyInput] = useState<string>('');
  const [groqApiKey, setGroqApiKey] = useState<string>('');
  const [groqKeyInput, setGroqKeyInput] = useState<string>('');
  const [showGroqKeyModal, setShowGroqKeyModal] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedSerperKey = localStorage.getItem('kolyoum_serper_api_key') || '';
      setSerperApiKey(savedSerperKey);
      setSerperKeyInput(savedSerperKey);
      const savedGroqKey = localStorage.getItem('kolyoum_groq_api_key') || '';
      setGroqApiKey(savedGroqKey);
      setGroqKeyInput(savedGroqKey);
    }
  }, []);

  const allCustomCuisines = Array.from(
    new Set([
      ...CUISINE_OPTIONS,
      ...Object.values(userProfile?.customDishRules || {}).filter(Boolean),
    ])
  );

  // Charger la base de données des lieux
  const loadPlacesDatabase = async () => {
    setIsLoadingDatabase(true);
    try {
      const response = await fetch('/api/places-database-firestore');
      const data = await response.json();

      if (data.success) {
        setPlacesDatabase(data.data);
        toast({
          title: 'Base de données chargée',
          description: 'Les lieux ont été chargés avec succès'
        });
      } else {
        toast({
          variant: 'destructive',
          title: 'Erreur',
          description: 'Impossible de charger la base de données'
        });
      }
    } catch (error) {
      console.error('Error loading places database:', error);
      toast({
        variant: 'destructive',
        title: 'Erreur',
        description: 'Erreur lors du chargement'
      });
    } finally {
      setIsLoadingDatabase(false);
    }
  };

  // Charger la base de données quand on est sur l'onglet Khrouj
  useEffect(() => {
    if (activeTab === 'khrouj') {
      loadPlacesDatabase();
    }
  }, [activeTab]);

  // Migration automatique des salles privées vers la base globale
  useEffect(() => {
    const personalCinemas = userProfile?.cinemaTheaters || [];
    if (activeTab === 'khrouj' && personalCinemas.length > 0 && placesDatabase && user) {
      const migrateCinemas = async () => {
        try {
          const currentGlobalCinemas = getPlacesForZoneAndCategory(GLOBAL_CINEMA_ZONE, 'cinemas');
          const combinedCinemas = Array.from(new Set([...currentGlobalCinemas, ...personalCinemas]));
          
          // Si on a des nouvelles salles à ajouter au global
          if (combinedCinemas.length > currentGlobalCinemas.length) {
            await handleUpdateZoneCategory(GLOBAL_CINEMA_ZONE, combinedCinemas, 'cinemas');
          }
          
          // Une fois migré (ou si déjà présent), on vide la liste privée
          await updateCinemaTheaters(user.uid, []);
          console.log("Migration des cinémas terminée");
        } catch (error) {
          console.error("Erreur lors de la migration des cinémas:", error);
        }
      };
      migrateCinemas();
    }
  }, [activeTab, userProfile?.cinemaTheaters, !!placesDatabase, user]);

  // Sélectionner automatiquement la première zone et catégorie disponibles quand la base de données est chargée
  useEffect(() => {
    if (placesDatabase && databaseMode && placesDatabase.zones.length > 0) {
      // Si aucune zone n'est sélectionnée, sélectionner la première zone avec des catégories
      if (!selectedZone) {
        const firstZoneWithCategories = placesDatabase.zones.find((zone: ZoneData) =>
          Object.keys(zone.categories).some((cat: string) =>
            (zone.categories[cat as keyof CategoryPlaces]?.length || 0) > 0
          )
        );

        if (firstZoneWithCategories) {
          setSelectedZone(firstZoneWithCategories.zone);
          // Sélectionner la première catégorie disponible dans cette zone
          const firstCategory = Object.keys(firstZoneWithCategories.categories).find((cat: string) =>
            (firstZoneWithCategories.categories[cat as keyof CategoryPlaces]?.length || 0) > 0
          );
          if (firstCategory) {
            setSelectedCategory(firstCategory);
          }
        } else if (placesDatabase.zones.length > 0) {
          // Au moins sélectionner la première zone même si elle est vide
          setSelectedZone(placesDatabase.zones[0].zone);
        }
      }
    }
  }, [placesDatabase, databaseMode, selectedZone]);

  // Initialiser Firestore avec les données locales
  const initializeFirestore = async () => {
    try {
      const response = await fetch('/api/places-database-firestore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'init',
          initFromLocal: true
        })
      });

      const data = await response.json();

      if (data.success) {
        toast({
          title: 'Initialisation réussie',
          description: data.message || 'Firestore a été initialisé avec les données locales'
        });
        // Recharger les données
        loadPlacesDatabase();
      } else {
        toast({
          variant: 'destructive',
          title: 'Erreur d\'initialisation',
          description: data.error || 'Impossible d\'initialiser Firestore'
        });
      }
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Erreur',
        description: 'Erreur lors de l\'initialisation de Firestore'
      });
    }
  };

  const handleAddDishRule = async () => {
    if (!user || !newDishKeyword.trim() || !newDishCuisine) return;
    setIsSavingDishRule(true);
    try {
      const keyword = newDishKeyword.trim().toLowerCase();
      await updateCustomDishRules(user.uid, { [keyword]: newDishCuisine });
      setNewDishKeyword('');
      setNewDishCuisine('');
      toast({ title: 'Règle ajoutée ✓', description: `"${keyword}" sera classé en → ${newDishCuisine}` });
    } catch (e) {
      toast({ variant: 'destructive', title: 'Erreur', description: "Impossible d'enregistrer la règle." });
    } finally {
      setIsSavingDishRule(false);
    }
  };

  const handleAddCinema = async () => {
    if (!newCinemaName.trim()) return;
    setIsSavingCinema(true);
    try {
      const currentGlobalCinemas = getPlacesForZoneAndCategory(GLOBAL_CINEMA_ZONE, 'cinemas');
      
      if (!currentGlobalCinemas.includes(newCinemaName.trim())) {
        const updatedPlaces = [...currentGlobalCinemas, newCinemaName.trim()];
        await handleUpdateZoneCategory(GLOBAL_CINEMA_ZONE, updatedPlaces, 'cinemas');
        setNewCinemaName('');
        toast({ title: 'Salle ajoutée ✓', description: `${newCinemaName.trim()} est maintenant disponible pour tous` });
      } else {
        toast({ variant: 'destructive', title: 'Déjà présent', description: 'Cette salle est déjà dans la base de données' });
      }
    } catch (e) {
      toast({ variant: 'destructive', title: 'Erreur', description: "Impossible d'enregistrer la salle." });
    } finally {
      setIsSavingCinema(false);
    }
  };

  const handleDeleteCinema = async (theater: string) => {
    try {
      const currentGlobalCinemas = getPlacesForZoneAndCategory(GLOBAL_CINEMA_ZONE, 'cinemas');
      const updatedPlaces = currentGlobalCinemas.filter(t => t !== theater);
      await handleUpdateZoneCategory(GLOBAL_CINEMA_ZONE, updatedPlaces, 'cinemas');
      toast({ title: 'Salle supprimée pour tous' });
    } catch (e) {
      toast({ variant: 'destructive', title: 'Erreur', description: 'Impossible de supprimer la salle.' });
    }
  };

  const handleDeleteDishRule = async (keyword: string) => {
    if (!user) return;
    try {
      await updateCustomDishRules(user.uid, { [keyword]: null });
      toast({ title: 'Règle supprimée' });
    } catch (e) {
      toast({ variant: 'destructive', title: 'Erreur', description: 'Impossible de supprimer la règle.' });
    }
  };

  // Handlers pour les lieux fermés & remplacés
  const handleCloseAndReplacePlace = async () => {
    if (!replacingPlace || !replacementNewName.trim()) return;
    setIsSubmittingReplacement(true);
    try {
      const specialtiesArray = replacementSpecialties
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);

      const response = await fetch('/api/places-database-firestore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'closeAndReplacePlace',
          zone: replacingPlace.zone,
          category: normalizeCategoryForAPI(replacingPlace.category),
          closedPlaceName: replacingPlace.placeName,
          newPlaceName: replacementNewName.trim(),
          specialties: specialtiesArray,
          reason: replacementReason.trim() || undefined
        })
      });

      const data = await response.json();
      if (data.success) {
        toast({
          title: 'Lieu fermé et remplacé ✓',
          description: `« ${replacingPlace.placeName} » est fermé et remplacé par « ${replacementNewName.trim()} »`
        });
        setReplacingPlace(null);
        setReplacementNewName('');
        setReplacementSpecialties('');
        setReplacementReason('');
        loadPlacesDatabase();
      } else {
        toast({ variant: 'destructive', title: 'Erreur', description: data.error || 'Impossible d\'enregistrer le remplacement' });
      }
    } catch (e) {
      toast({ variant: 'destructive', title: 'Erreur', description: 'Erreur lors du remplacement' });
    } finally {
      setIsSubmittingReplacement(false);
    }
  };

  const handleReopenPlace = async (zone: string, placeName: string, category?: string) => {
    try {
      const response = await fetch('/api/places-database-firestore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'reopenPlace',
          zone,
          placeName,
          category: category ? normalizeCategoryForAPI(category) : undefined
        })
      });
      const data = await response.json();
      if (data.success) {
        toast({ title: 'Lieu réouvert ✓', description: `${placeName} a été remis dans la liste active` });
        loadPlacesDatabase();
      } else {
        toast({ variant: 'destructive', title: 'Erreur', description: data.error });
      }
    } catch (e) {
      toast({ variant: 'destructive', title: 'Erreur', description: 'Impossible de réouvrir le lieu' });
    }
  };

  const handleDeleteClosedPlace = async (zone: string, placeName: string) => {
    try {
      const response = await fetch('/api/places-database-firestore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'deleteClosedPlace',
          zone,
          placeName
        })
      });
      const data = await response.json();
      if (data.success) {
        toast({ title: 'Archive supprimée' });
        loadPlacesDatabase();
      }
    } catch (e) {
      toast({ variant: 'destructive', title: 'Erreur', description: 'Erreur lors de la suppression' });
    }
  };

  // Handler pour la suppression complète d'une zone
  const handleDeleteZone = async () => {
    if (!zoneToDelete) return;
    setIsDeletingZone(true);
    try {
      const response = await fetch('/api/places-database-firestore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'deleteZone',
          zone: zoneToDelete
        })
      });

      const data = await response.json();
      if (data.success) {
        toast({
          title: 'Zone supprimée ✓',
          description: `La zone "${zoneToDelete}" et tous ses lieux ont été définitivement supprimés.`
        });
        const deletedZoneName = zoneToDelete;
        setZoneToDelete(null);
        if (selectedZone === deletedZoneName) {
          setSelectedZone('');
        }
        loadPlacesDatabase();
      } else {
        toast({
          variant: 'destructive',
          title: 'Erreur',
          description: data.error || 'Impossible de supprimer la zone'
        });
      }
    } catch (e) {
      toast({
        variant: 'destructive',
        title: 'Erreur',
        description: 'Erreur réseau lors de la suppression de la zone'
      });
    } finally {
      setIsDeletingZone(false);
    }
  };

  // Handlers pour la gestion de la base de données
  const handleUpdateZoneCategory = async (zone: string, places: string[], category: string): Promise<boolean> => {
    console.log('handleUpdateZoneCategory appelé:', { zone, placesCount: places.length, category });
    try {
      const response = await fetch('/api/places-database-firestore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update',
          zone,
          places,
          category
        })
      });

      console.log('Response status:', response.status);
      const data = await response.json();
      console.log('Response data:', data);

      if (data.success) {
        setEditingZone(null);
        setEditedPlaces([]);
        loadPlacesDatabase();
        toast({
          title: 'Zone mise à jour',
          description: `Les lieux de ${zone} (${getCategoryDisplayName(category)}) ont été mis à jour`
        });
        return true;
      } else {
        console.error('API Error:', data.error);
        toast({
          variant: 'destructive',
          title: 'Erreur',
          description: data.error || 'Impossible de mettre à jour la zone'
        });
        return false;
      }
    } catch (error) {
      console.error('Network Error:', error);
      toast({
        variant: 'destructive',
        title: 'Erreur',
        description: 'Erreur lors de la mise à jour'
      });
      return false;
    }
  };

  // Normaliser le nom de la catégorie pour l'API
  const normalizeCategoryForAPI = (category: string) => {
    const lower = category?.toLowerCase() || '';
    return lower === 'cafés' || lower === 'café' || lower === 'cafes' ? 'cafes' :
      lower === 'restaurant' || lower === 'restaurants' ? 'restaurants' :
        lower === 'fast-food' || lower === 'fast food' || lower === 'fastfoods' ? 'fastFoods' :
          lower === 'brunch' ? 'brunch' :
            lower === 'kharjet' || lower === 'balade' ? 'kharjet' :
              lower === 'shopping' ? 'shopping' :
                lower === 'bars' ? 'bars' :
                  lower === 'cinéma' || lower === 'cinemas' ? 'cinemas' :
                    lower;
  };

  const handleAddPlaceToZoneCategory = (zone: string, category: string, force: boolean = false) => {
    console.log('handleAddPlaceToZoneCategory appelé avec:', { zone, category, newPlaceName, force });
    if (!newPlaceName || !newPlaceName.trim()) {
      console.log('newPlaceName est vide, annulation');
      return;
    }

    const trimmedPlaceName = newPlaceName.trim();

    // Détection d'un lieu similaire déjà existant dans cette zone
    if (!force) {
      const zoneCategories = getCategoriesForZone(zone);
      const similarMatch = findSimilarPlaceInZone(trimmedPlaceName, zoneCategories as any, category);

      if (similarMatch) {
        setDuplicateWarning({
          match: similarMatch,
          pendingAdd: {
            zone,
            category,
            placeName: trimmedPlaceName,
            isEditingMode: false,
          },
        });
        return;
      }
    }

    const currentPlaces = getPlacesForZoneAndCategory(zone, category);
    const updatedPlaces = [...currentPlaces, trimmedPlaceName];

    console.log('Mise à jour des lieux:', { currentPlaces: currentPlaces.length, updatedPlaces: updatedPlaces.length });

    handleUpdateZoneCategory(zone, updatedPlaces, normalizeCategoryForAPI(category));
    setNewPlaceName(null); // Fermer le champ d'ajout rapide
  };

  const handleRemovePlaceFromZoneCategory = (zone: string, placeToRemove: string, category: string) => {
    const currentPlaces = getPlacesForZoneAndCategory(zone, category);
    const updatedPlaces = currentPlaces.filter((p: string) => p !== placeToRemove);

    handleUpdateZoneCategory(zone, updatedPlaces, normalizeCategoryForAPI(category));
  };

  const handleStartEditingZoneCategory = (zone: string, category: string) => {
    const currentPlaces = getPlacesForZoneAndCategory(zone, category);
    setEditingZone(`${zone}-${category}`);
    setEditedPlaces(currentPlaces);
  };

  const handleSaveZoneCategory = (zone: string, category: string) => {
    handleUpdateZoneCategory(zone, editedPlaces, normalizeCategoryForAPI(category));
  };

  const handleAddPlaceToEditing = (force: boolean = false) => {
    if (!newPlaceName || !newPlaceName.trim()) return;
    const trimmedPlaceName = newPlaceName.trim();

    if (!force && selectedZone) {
      const zoneCategories = getCategoriesForZone(selectedZone);
      const activeCategories = {
        ...zoneCategories,
        [normalizeCategoryForAPI(selectedCategory)]: editedPlaces,
      };
      const similarMatch = findSimilarPlaceInZone(trimmedPlaceName, activeCategories as any, selectedCategory);

      if (similarMatch) {
        setDuplicateWarning({
          match: similarMatch,
          pendingAdd: {
            zone: selectedZone,
            category: selectedCategory,
            placeName: trimmedPlaceName,
            isEditingMode: true,
          },
        });
        return;
      }
    }

    setEditedPlaces([...editedPlaces, trimmedPlaceName]);
    setNewPlaceName(null);
  };

  const commitDiscoveredPlace = async (params: {
    discoveredId: string;
    placeName: string;
    targetZone: string;
    targetCategory: string;
    ignoreInSourceZone?: string;
  }) => {
    const trimmedName = params.placeName.trim();
    const apiCategory = normalizeCategoryForAPI(params.targetCategory);
    const currentPlaces = getPlacesForZoneAndCategory(params.targetZone, apiCategory);
    const updatedPlaces = [...currentPlaces, trimmedName];

    const saved = await handleUpdateZoneCategory(params.targetZone, updatedPlaces, apiCategory);
    if (!saved) return;

    setDiscoveredPlaces(prev => prev.filter(p => p.id !== params.discoveredId));

    let ignoredInOldZone = false;
    if (params.ignoreInSourceZone && params.ignoreInSourceZone !== params.targetZone) {
      try {
        await fetch('/api/places-database-firestore', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'ignorePlace',
            zone: params.ignoreInSourceZone,
            placeName: trimmedName,
          }),
        });
        ignoredInOldZone = true;
        loadPlacesDatabase();
      } catch (err) {
        console.error('Error ignoring reassigned place in source zone:', err);
      }
    }

    toast({
      title: 'Lieu ajouté ✓',
      description: ignoredInOldZone
        ? `« ${trimmedName} » ajouté à ${params.targetZone} (${getCategoryDisplayName(apiCategory)}) et ignoré dans ${params.ignoreInSourceZone}.`
        : `« ${trimmedName} » a été ajouté à ${params.targetZone} (${getCategoryDisplayName(apiCategory)})`,
    });
  };

  const handleConfirmDuplicateAdd = async () => {
    if (!duplicateWarning) return;
    const { zone, category, placeName, isEditingMode, discoveredId, ignoreInSourceZone } = duplicateWarning.pendingAdd;
    setDuplicateWarning(null);

    if (discoveredId) {
      await commitDiscoveredPlace({
        discoveredId,
        placeName,
        targetZone: zone,
        targetCategory: category,
        ignoreInSourceZone,
      });
      return;
    }

    if (isEditingMode) {
      setEditedPlaces(prev => [...prev, placeName]);
      setNewPlaceName(null);
    } else {
      const currentPlaces = getPlacesForZoneAndCategory(zone, category);
      const updatedPlaces = [...currentPlaces, placeName];
      handleUpdateZoneCategory(zone, updatedPlaces, normalizeCategoryForAPI(category));
      setNewPlaceName(null);
    }
  };

  const handleCancelDuplicateAdd = () => {
    setDuplicateWarning(null);
  };

  // Handlers pour l'éclaireur Google Maps / Serper / Groq (Admin moslem.gouia@gmail.com)
  const handleScoutZone = async (overrideKeys?: { serper?: string; groq?: string }) => {
    if (!selectedZone || !isAdmin) return;
    const effectiveSerper = overrideKeys?.serper ?? serperApiKey ?? (typeof window !== 'undefined' ? localStorage.getItem('kolyoum_serper_api_key') : '') ?? '';
    const effectiveGroq = overrideKeys?.groq ?? groqApiKey ?? (typeof window !== 'undefined' ? localStorage.getItem('kolyoum_groq_api_key') : '') ?? '';

    if (!effectiveSerper && !effectiveGroq) {
      setShowGroqKeyModal(true);
      return;
    }

    setIsScouting(true);
    try {
      const zoneCategories = getCategoriesForZone(selectedZone);
      const currentZoneData = placesDatabase?.zones.find((z: ZoneData) => z.zone === selectedZone);
      const ignoredPlaces = currentZoneData?.ignoredPlaces || [];

      const response = await fetch('/api/admin/scout-places', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          zone: selectedZone,
          zoneCategories,
          category: selectedCategory,
          ignoredPlaces,
          requesterEmail: user?.email,
          serperApiKey: effectiveSerper.trim() || undefined,
          groqApiKey: effectiveGroq.trim() || undefined,
        }),
      });

      const data = await response.json();
      if (data.success) {
        const stamp = Date.now();
        const defaultCat = normalizeCategoryForAPI(selectedCategory);
        const mappedPlaces = (data.discoveredPlaces || []).map(
          (p: { name: string; category: string; description: string; address?: string }, idx: number) => ({
            ...p,
            id: `${stamp}_${idx}_${p.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
            targetZone: selectedZone,
            targetCategory: normalizeCategoryForAPI(p.category || defaultCat),
          })
        );
        setDiscoveredPlaces(mappedPlaces);
        setScoutedZone(selectedZone);
        setScoutedCategory(defaultCat);
        const catLabel = getCategoryDisplayName(selectedCategory);
        const engineLabel = effectiveSerper ? 'Google Maps (Serper)' : 'Groq (Qwen)';

        if ((data.discoveredPlaces || []).length === 0) {
          if (data.rawCount && data.rawCount > 0) {
            toast({
              title: 'Aucune nouveauté',
              description: `${data.rawCount} établissement(s) analysé(s) via ${engineLabel}, mais ils sont déjà tous répertoriés dans ${selectedZone} (${catLabel}).`,
            });
          } else {
            toast({
              title: 'Aucun lieu détecté',
              description: `Aucun nouveau ${catLabel.toLowerCase()} non enregistré n'a été trouvé pour ${selectedZone}.`,
            });
          }
        } else {
          toast({
            title: 'Recherche terminée !',
            description: `${data.discoveredPlaces.length} nouveau(x) ${catLabel.toLowerCase()} réel(s) trouvé(s) via ${engineLabel} pour ${selectedZone}.`,
          });
        }
      } else {
        if (data.error && (data.error.toLowerCase().includes('clé api manquante') || data.error.toLowerCase().includes('clé api groq'))) {
          setShowGroqKeyModal(true);
        }
        toast({
          variant: 'destructive',
          title: 'Recherche de lieux',
          description: data.error || 'Impossible de chercher de nouveaux lieux.',
        });
      }
    } catch (e: any) {
      toast({
        variant: 'destructive',
        title: 'Erreur réseau',
        description: e?.message || 'Impossible de contacter le service de recherche.',
      });
    } finally {
      setIsScouting(false);
    }
  };

  const handleSaveApiKeys = () => {
    const trimmedSerper = serperKeyInput.trim();
    const trimmedGroq = groqKeyInput.trim();

    setSerperApiKey(trimmedSerper);
    setGroqApiKey(trimmedGroq);

    if (typeof window !== 'undefined') {
      if (trimmedSerper) {
        localStorage.setItem('kolyoum_serper_api_key', trimmedSerper);
      } else {
        localStorage.removeItem('kolyoum_serper_api_key');
      }

      if (trimmedGroq) {
        localStorage.setItem('kolyoum_groq_api_key', trimmedGroq);
      } else {
        localStorage.removeItem('kolyoum_groq_api_key');
      }
    }

    setShowGroqKeyModal(false);
    toast({
      title: 'Clés enregistrées ✓',
      description: 'Vos paramètres de recherche ont été enregistrés pour cet appareil.',
    });

    if (selectedZone && (trimmedSerper || trimmedGroq)) {
      handleScoutZone({ serper: trimmedSerper, groq: trimmedGroq });
    }
  };

  const handleUpdateDiscoveredTarget = (
    id: string,
    updates: { targetZone?: string; targetCategory?: string }
  ) => {
    setDiscoveredPlaces(prev =>
      prev.map(item => (item.id === id ? { ...item, ...updates } : item))
    );
  };

  const handleAddDiscoveredPlace = async (candidate: {
    id: string;
    name: string;
    category: string;
    targetZone: string;
    targetCategory: string;
  }) => {
    const targetZone = candidate.targetZone || scoutedZone;
    const targetCategory = normalizeCategoryForAPI(candidate.targetCategory || candidate.category);
    if (!targetZone) return;

    const trimmedName = candidate.name.trim();
    const targetZoneCategories = getCategoriesForZone(targetZone);
    const similarMatch = findSimilarPlaceInZone(trimmedName, targetZoneCategories as any, targetCategory);
    const ignoreInSourceZone =
      scoutedZone && targetZone !== scoutedZone ? scoutedZone : undefined;

    if (similarMatch) {
      setDuplicateWarning({
        match: similarMatch,
        pendingAdd: {
          zone: targetZone,
          category: targetCategory,
          placeName: trimmedName,
          discoveredId: candidate.id,
          ignoreInSourceZone,
        },
      });
      return;
    }

    await commitDiscoveredPlace({
      discoveredId: candidate.id,
      placeName: trimmedName,
      targetZone,
      targetCategory,
      ignoreInSourceZone,
    });
  };

  const handleDismissDiscoveredPlace = async (candidateId: string, placeName: string) => {
    if (!scoutedZone) return;
    setDiscoveredPlaces(prev => prev.filter(p => p.id !== candidateId));
    try {
      await fetch('/api/places-database-firestore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'ignorePlace',
          zone: scoutedZone,
          placeName: placeName.trim(),
        }),
      });
      loadPlacesDatabase();
      toast({
        title: 'Lieu ignoré',
        description: `« ${placeName} » ne sera plus reproposé pour ${scoutedZone}.`,
      });
    } catch (err) {
      console.error('Error ignoring place:', err);
    }
  };

  const handleUnignorePlace = async (zone: string, placeName: string) => {
    try {
      const res = await fetch('/api/places-database-firestore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'unignorePlace',
          zone,
          placeName: placeName.trim(),
        }),
      });
      const data = await res.json();
      if (data.success) {
        loadPlacesDatabase();
        toast({
          title: 'Lieu réautorisé ✓',
          description: `« ${placeName} » peut à nouveau être proposé pour ${zone}.`,
        });
      }
    } catch (err) {
      console.error('Error unignoring place:', err);
    }
  };

  const handleRemovePlaceFromEditing = (placeToRemove: string) => {
    setEditedPlaces(editedPlaces.filter((p: string) => p !== placeToRemove));
  };

  const handleCancelEditing = () => {
    setEditingZone(null);
    setEditedPlaces([]);
    setNewPlaceName(null);
  };

  const handleAddZone = async () => {
    if (!newZoneName.trim()) return;

    // Create new zone via update endpoint (will create doc if not exists)
    // Initialize with empty cafes list to create structure
    await handleUpdateZoneCategory(newZoneName.trim(), [], 'cafes');

    setNewZoneName('');
    setIsAddingZone(false);
    // Auto-select will happen via useEffect when database reloads
    setSelectedZone(newZoneName.trim());
  };

  // Obtenir toutes les zones disponibles
  const getAvailableZones = () => {
    if (!placesDatabase) return [];
    return placesDatabase.zones || [];
  };

  // Obtenir les catégories disponibles pour une zone spécifique
  const getCategoriesForZone = (zone: string) => {
    if (!placesDatabase) return {};
    const zoneData = placesDatabase.zones.find((z: ZoneData) => z.zone === zone);
    return zoneData?.categories || {};
  };

  // Obtenir les lieux pour une zone et catégorie spécifiques
  const getPlacesForZoneAndCategory = (zone: string, category: string) => {
    const categories = getCategoriesForZone(zone);
    const categoryKey = normalizeCategoryForAPI(category);
    if (categoryKey === 'kharjet') {
      return categories.kharjet || categories.balade || [];
    }
    return categories[categoryKey as keyof CategoryPlaces] || [];
  };

  // Obtenir le nom d'affichage de la catégorie
  const getCategoryDisplayName = (category: string) => {
    const names: { [key: string]: string } = {
      'cafes': 'Cafés',
      'restaurants': 'Restaurants',
      'fastFoods': 'Fast Food',
      'brunch': 'Brunch',
      'kharjet': 'Kharjet',
      'balade': 'Kharjet',
      'shopping': 'Shopping',
      'cinemas': 'Cinémas'
    };
    return names[category] || category.charAt(0).toUpperCase() + category.slice(1);
  };

  const getSpecialtiesForPlace = (zone: string, placeName: string): string[] => {
    if (!placesDatabase) return [];
    const zoneData = placesDatabase.zones.find((z: ZoneData) => z.zone === zone);
    if (!zoneData || !zoneData.specialties) return [];

    const trimmedName = placeName.trim();
    // Essayer avec le nom tel quel et le nom trimé
    return zoneData.specialties[trimmedName] || zoneData.specialties[placeName] || [];
  };

  const handleUpdateSpecialties = async (zone: string, placeName: string, specialties: string[]) => {
    const trimmedPlaceName = placeName.trim();
    setIsSavingSpecialties(true);
    try {
      const response = await fetch('/api/places-database-firestore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update',
          zone,
          specialties: { [trimmedPlaceName]: specialties }
        })
      });

      const data = await response.json();
      if (data.success) {
        setEditingSpecialties(null);
        loadPlacesDatabase();
        toast({
          title: 'Spécialités mises à jour',
          description: `Les plats pour ${placeName} ont été enregistrés`
        });
      }
    } catch (error) {
      toast({ variant: 'destructive', title: 'Erreur', description: 'Erreur lors de la mise à jour des plats' });
    } finally {
      setIsSavingSpecialties(false);
    }
  };

  // Fermer les suggestions de recherche au clic externe
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Modèle plat de tous les lieux de la base pour la recherche globale
  interface GlobalPlaceItem {
    name: string;
    zone: string;
    categoryKey: string;
    categoryLabel: string;
    specialties: string[];
  }

  const allGlobalPlaces = useMemo<GlobalPlaceItem[]>(() => {
    if (!placesDatabase?.zones) return [];
    const list: GlobalPlaceItem[] = [];
    const categoriesList: (keyof CategoryPlaces)[] = [
      'cafes',
      'restaurants',
      'fastFoods',
      'brunch',
      'kharjet',
      'shopping',
      'cinemas'
    ];

    for (const zoneData of placesDatabase.zones) {
      const zone = zoneData.zone;
      if (!zoneData.categories) continue;
      for (const catKey of categoriesList) {
        const placesInCat = zoneData.categories[catKey];
        if (Array.isArray(placesInCat)) {
          for (const place of placesInCat) {
            if (!place || !place.trim()) continue;
            const trimmed = place.trim();
            const specialties = zoneData.specialties?.[trimmed] || zoneData.specialties?.[place] || [];
            list.push({
              name: trimmed,
              zone,
              categoryKey: catKey,
              categoryLabel: getCategoryDisplayName(catKey),
              specialties
            });
          }
        }
      }
    }
    return list;
  }, [placesDatabase]);

  const normalizeSearch = (text: string) =>
    (text || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();

  const searchFilteredPlaces = useMemo(() => {
    const q = normalizeSearch(globalSearchQuery);
    if (!q) return [];
    const tokens = q.split(/\s+/).filter(Boolean);
    if (tokens.length === 0) return [];

    return allGlobalPlaces.filter((item) => {
      const searchable = normalizeSearch(
        `${item.name} ${item.zone} ${item.categoryLabel} ${item.specialties.join(' ')}`
      );
      return tokens.every((token) => searchable.includes(token));
    });
  }, [allGlobalPlaces, globalSearchQuery]);

  const assistedSuggestions = useMemo(() => {
    const q = normalizeSearch(globalSearchQuery);
    if (!q) return [];

    const matches = [...searchFilteredPlaces];
    matches.sort((a, b) => {
      const aNameStarts = normalizeSearch(a.name).startsWith(q);
      const bNameStarts = normalizeSearch(b.name).startsWith(q);
      if (aNameStarts && !bNameStarts) return -1;
      if (!aNameStarts && bNameStarts) return 1;
      return a.name.localeCompare(b.name, 'fr');
    });

    return matches.slice(0, 8);
  }, [searchFilteredPlaces, globalSearchQuery]);

  // Obtenir toutes les catégories disponibles (toutes les zones confondues)
  const getAllAvailableCategories = () => {
    if (!placesDatabase) return [];
    const categoriesSet = new Set<string>();
    placesDatabase.zones.forEach((zone: ZoneData) => {
      Object.keys(zone.categories).forEach((cat: string) => {
        if (zone.categories[cat as keyof CategoryPlaces]?.length) {
          categoriesSet.add(cat);
        }
      });
    });
    return Array.from(categoriesSet);
  };

  // Obtenir les statistiques globales
  const getGlobalStats = () => {
    if (!placesDatabase) return { totalPlaces: 0, zonesCount: 0, categoriesCount: 0 };

    let totalPlaces = 0;
    const categoriesSet = new Set<string>();

    placesDatabase.zones.forEach((zone: ZoneData) => {
      Object.keys(zone.categories).forEach((cat: string) => {
        const places = zone.categories[cat as keyof CategoryPlaces] || [];
        if (places.length > 0) {
          categoriesSet.add(cat);
          totalPlaces += places.length;
        }
      });
    });

    return {
      totalPlaces,
      zonesCount: placesDatabase.zones.length,
      categoriesCount: categoriesSet.size
    };
  };

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      birthdate: userProfile?.birthdate || '',
      heightCm: userProfile?.heightCm ? String(userProfile.heightCm) : '',
      weightKg: userProfile?.weightKg ? String(userProfile.weightKg) : '',
    },
  });

  useEffect(() => {
    if (userProfile) {
      form.reset({
        birthdate: userProfile.birthdate || '',
        heightCm: userProfile.heightCm ? String(userProfile.heightCm) : '',
        weightKg: userProfile.weightKg ? String(userProfile.weightKg) : '',
      });
      setTfarrejSettings({
        preferredCountries: userProfile.preferredCountries || [],
        preferredMinRating: userProfile.preferredMinRating || 6
      });
    }
  }, [userProfile, form]);


  // Handle URL tab parameter
  useEffect(() => {
    const tab = searchParams.get('tab');
    const db = searchParams.get('db');
    if (tab === 'tfarrej' || tab === 'khrouj' || tab === 'profile') {
      setActiveTab(tab as any);
      if (tab === 'khrouj' && db === 'true') {
        setDatabaseMode(true);
      }
    }
  }, [searchParams]);

  const handleCountryChange = (country: string, checked: boolean) => {
    setTfarrejSettings(prev => ({
      ...prev,
      preferredCountries: checked
        ? [...prev.preferredCountries, country]
        : prev.preferredCountries.filter(c => c !== country)
    }));
  };

  const handleRatingChange = (value: number[]) => {
    setTfarrejSettings(prev => ({
      ...prev,
      preferredMinRating: value[0]
    }));
  };

  const handleSaveTfarrejSettings = async () => {
    if (!user) return;

    setIsTfarrejLoading(true);
    try {
      await updateProfile({
        preferredCountries: tfarrejSettings.preferredCountries,
        preferredMinRating: tfarrejSettings.preferredMinRating
      });

      toast({
        title: 'Paramètres sauvegardés',
        description: 'Vos préférences Tfarrej ont été mises à jour'
      });
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Erreur',
        description: 'Impossible de sauvegarder les paramètres'
      });
    } finally {
      setIsTfarrejLoading(false);
    }
  };

  const handleAddPlace = async () => {
    if (!user || !newPlace.name.trim()) return;

    setIsAddingPlace(true);
    try {
      await addPlace(user.uid, {
        name: newPlace.name.trim(),
        category: newPlace.category,
        address: newPlace.address?.trim(),
        description: newPlace.description?.trim(),
        predefinedArea: newPlace.predefinedArea
      });

      setNewPlace({
        name: '',
        category: 'café',
        address: '',
        description: '',
        predefinedArea: ''
      });

      toast({
        title: 'Lieu ajouté',
        description: `${newPlace.name} a été ajouté à vos lieux`
      });
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Erreur',
        description: 'Impossible d\'ajouter le lieu'
      });
    } finally {
      setIsAddingPlace(false);
    }
  };

  const handleDeletePlace = async (place: PlaceItem) => {
    if (!user) return;

    try {
      await deletePlace(user.uid, place);
      toast({
        title: 'Lieu supprimé',
        description: `${place.name} a été supprimé`
      });
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Erreur',
        description: 'Impossible de supprimer le lieu'
      });
    }
  };

  const handleImageUpload = async (dataUri: string, type: 'fullBody' | 'closeup') => {
    if (!user) {
      toast({ variant: 'destructive', title: 'Erreur', description: 'Utilisateur non connecté.' });
      return;
    }
    try {
      const fieldToUpdate = type === 'fullBody' ? 'fullBodyPhotoUrl' : 'closeupPhotoUrl';
      await updateUserProfile(user.uid, { [fieldToUpdate]: dataUri }, true); // Pass true to force local-only update for this
      toast({ title: 'Photo mise à jour !', description: 'Votre nouvelle photo a été enregistrée localement.' });
    } catch (error) {
      console.error(error);
      toast({ variant: 'destructive', title: 'Erreur de sauvegarde', description: 'Impossible de sauvegarder votre photo.' });
    }
  };

  async function onSubmit(values: z.infer<typeof formSchema>) {
    if (!user) {
      toast({ variant: 'destructive', title: 'Erreur', description: 'Utilisateur non connecté.' });
      return;
    }

    const rawHeight = String(values.heightCm || '').trim();
    const rawWeight = String(values.weightKg || '').trim();
    const parsedHeight = rawHeight ? Math.round(Number(rawHeight)) : null;
    const parsedWeight = rawWeight ? Math.round(Number(rawWeight)) : null;

    if (parsedHeight !== null && (!Number.isFinite(parsedHeight) || parsedHeight < 120 || parsedHeight > 230)) {
      toast({
        variant: 'destructive',
        title: 'Taille invalide',
        description: 'Veuillez indiquer une taille comprise entre 120 et 230 cm.',
      });
      return;
    }

    if (parsedWeight !== null && (!Number.isFinite(parsedWeight) || parsedWeight < 35 || parsedWeight > 220)) {
      toast({
        variant: 'destructive',
        title: 'Poids invalide',
        description: 'Veuillez indiquer un poids compris entre 35 et 220 kg.',
      });
      return;
    }

    setIsLoading(true);
    try {
      await updateUserProfile(user.uid, {
        ...(values.birthdate ? { birthdate: values.birthdate } : {}),
        heightCm: parsedHeight,
        weightKg: parsedWeight,
      });
      toast({
        title: 'Profil mis à jour !',
        description: 'Vos informations et mensurations ont été enregistrées.',
      });
      form.reset(
        {
          birthdate: values.birthdate,
          heightCm: parsedHeight !== null ? String(parsedHeight) : '',
          weightKg: parsedWeight !== null ? String(parsedWeight) : '',
        },
        { keepValues: true }
      );
    } catch (error) {
      toast({ variant: 'destructive', title: 'Erreur', description: 'Impossible de sauvegarder vos informations.' });
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  }

  const handleExportAllDataJson = () => {
    if (!user || !userProfile) {
      toast({ variant: 'destructive', title: 'Aucune donnée', description: 'Profil non encore chargé.' });
      return;
    }

    try {
      const todayStr = new Date().toISOString().slice(0, 10);
      const emailPrefix = (user.email || 'utilisateur').split('@')[0].replace(/[^a-zA-Z0-9_-]/g, '_');

      const visitsCount = userProfile.visits?.length || 0;
      const seenMoviesCount = userProfile.seenMoviesData?.length || userProfile.seenMovieTitles?.length || 0;
      const watchlistMoviesCount = userProfile.moviesToWatch?.length || 0;
      const seenSeriesCount = userProfile.seenSeriesData?.length || userProfile.seenSeriesTitles?.length || 0;
      const watchlistSeriesCount = userProfile.seriesToWatch?.length || 0;
      const wardrobeCount = userProfile.wardrobe?.length || 0;
      const brainAttemptsCount = userProfile.brainAttempts?.length || 0;
      const mergedCapsules = mergeCompletedCapsules(getCompletedCapsules(), userProfile.completedCapsules || []);
      const mergedFavorites = mergeFavoritesSavoir(getSavedFavorites(), userProfile.favoritesSavoir || []);

      // Copie en lecture seule sans exposer le token push FCM
      const { fcmToken: _omittedToken, ...safeProfileData } = userProfile;
      safeProfileData.completedCapsules = mergedCapsules;
      safeProfileData.favoritesSavoir = mergedFavorites;

      const exportPayload = {
        meta: {
          app: 'Kol Youm',
          version: '1.0',
          exportedAt: new Date().toISOString(),
          uid: user.uid,
          email: user.email,
        },
        summary: {
          visitsCount,
          seenMoviesCount,
          watchlistMoviesCount,
          seenSeriesCount,
          watchlistSeriesCount,
          wardrobeCount,
          brainAttemptsCount,
          completedCapsulesCount: mergedCapsules.length,
        },
        data: safeProfileData,
      };

      const jsonString = JSON.stringify(exportPayload, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `kol-youm-sauvegarde-${emailPrefix}-${todayStr}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast({
        title: 'Sauvegarde téléchargée ✓',
        description: `${visitsCount} sorties, ${seenMoviesCount} films vus et ${wardrobeCount} pièces exportés.`,
      });
    } catch (err) {
      console.error('Export JSON error:', err);
      toast({
        variant: 'destructive',
        title: 'Erreur d’export',
        description: 'Impossible de générer le fichier de sauvegarde.',
      });
    }
  };

  const handleExportKhroujCsv = () => {
    if (!userProfile?.visits || userProfile.visits.length === 0) {
      toast({
        title: 'Aucune sortie à exporter',
        description: 'Votre historique Khrouj est actuellement vide.',
      });
      return;
    }

    try {
      const todayStr = new Date().toISOString().slice(0, 10);
      const emailPrefix = (user?.email || 'utilisateur').split('@')[0].replace(/[^a-zA-Z0-9_-]/g, '_');

      const escapeCsv = (val: unknown) => {
        const str = String(val ?? '').replace(/\r?\n/g, ' ').trim();
        return `"${str.replace(/"/g, '""')}"`;
      };

      const headers = ['Date', 'Lieu', 'Catégorie', 'Zone', 'Plat / Détail', 'Source', 'Lien Momenty'];
      const sortedVisits = [...userProfile.visits].sort((a, b) => (Number(b.date) || 0) - (Number(a.date) || 0));

      const rows = sortedVisits.map((v) => {
        const dateFormatted = v.date ? new Date(Number(v.date)).toLocaleDateString('fr-FR') : '';
        const zone = (v as any).zone || (v as any).cityName || '';
        const detail = v.orderedItem || v.dishName || (v as any).description || (v as any).note || '';
        const source = v.source === 'momenty' ? 'Momenty' : 'Kol Youm';
        const url = v.momentyUrl || '';

        return [
          escapeCsv(dateFormatted),
          escapeCsv(v.placeName),
          escapeCsv(v.category),
          escapeCsv(zone),
          escapeCsv(detail),
          escapeCsv(source),
          escapeCsv(url),
        ].join(';');
      });

      const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `kol-youm-khrouj-${emailPrefix}-${todayStr}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast({
        title: 'Export CSV prêt ✓',
        description: `${sortedVisits.length} sortie(s) Khrouj exportée(s) pour Excel.`,
      });
    } catch (err) {
      console.error('Export CSV error:', err);
      toast({
        variant: 'destructive',
        title: 'Erreur d’export CSV',
        description: 'Impossible de générer le fichier CSV.',
      });
    }
  };

  return (
    <div className="container mx-auto px-2 sm:px-4 py-4 max-w-4xl">
      <div className="flex items-center gap-4 mb-6">
        <Button variant="ghost" onClick={() => router.back()}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <h1 className="text-2xl font-bold">Paramètres</h1>
      </div>

      <div className="flex gap-1 mb-6 border-b">
        <button
          className={`px-4 py-2 font-medium transition-colors ${activeTab === 'profile'
            ? 'text-primary border-b-2 border-primary'
            : 'text-muted-foreground hover:text-foreground'
            }`}
          onClick={() => setActiveTab('profile')}
        >
          Profil
        </button>
        <button
          className={`px-4 py-2 font-medium transition-colors ${activeTab === 'tfarrej'
            ? 'text-primary border-b-2 border-primary'
            : 'text-muted-foreground hover:text-foreground'
            }`}
          onClick={() => setActiveTab('tfarrej')}
        >
          Tfarrej
        </button>
        <button
          className={`px-4 py-2 font-medium transition-colors ${activeTab === 'khrouj'
            ? 'text-primary border-b-2 border-primary'
            : 'text-muted-foreground hover:text-foreground'
            }`}
          onClick={() => setActiveTab('khrouj')}
        >
          Khrouj
        </button>
      </div>

      {activeTab === 'profile' && (
        <div className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold font-headline tracking-tight">Paramètres du Profil</h2>
            <p className="text-muted-foreground">
              Gérez vos informations pour une expérience sur mesure.
            </p>
          </div>

          <Card>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)}>
                <CardHeader>
                  <CardTitle>Vos informations</CardTitle>
                  <CardDescription>
                    Ces informations nous aident à personnaliser les suggestions pour vous.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* Adresse e-mail d'authentification */}
                  <div className="flex flex-col space-y-2">
                    <FormLabel>Compte de connexion</FormLabel>
                    <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/40 backdrop-blur-sm">
                      <div className="flex items-center gap-3">
                        <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-primary/10 text-primary">
                          <Mail className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-foreground tracking-tight">
                            {user?.email || userProfile?.email || 'Non connecté'}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Adresse e-mail utilisée pour votre authentification
                          </p>
                        </div>
                      </div>
                      <TypedBadge variant="secondary" className="text-[11px] font-medium px-2.5 py-0.5">
                        Authentifié
                      </TypedBadge>
                    </div>
                  </div>

                  <div className="flex flex-col space-y-2">
                    <FormLabel>Sexe</FormLabel>
                    <div className="flex items-center gap-2">
                      {userProfile?.gender === 'Femme' ? <User className="h-5 w-5 text-primary" /> : <UserSquare className="h-5 w-5 text-primary" />}
                      <TypedBadge variant="outline">{userProfile?.gender || 'Non défini'}</TypedBadge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Ce choix a été fait lors de votre première connexion.
                    </p>
                  </div>

                  <FormField
                    control={form.control}
                    name="birthdate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Âge</FormLabel>
                        <FormControl>
                          <div className="space-y-2">
                            <Input type="date" {...field} className="max-w-xs" />
                            {field.value && (
                              <p className="text-sm text-muted-foreground">
                                Âge actuel : {getAge({ birthdate: field.value })} ans
                              </p>
                            )}
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-md">
                    <FormField
                      control={form.control}
                      name="heightCm"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Taille (cm)</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              inputMode="numeric"
                              min={120}
                              max={230}
                              placeholder="Ex: 175"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="weightKg"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Poids (kg)</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              inputMode="numeric"
                              min={35}
                              max={220}
                              placeholder="Ex: 74"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground -mt-3">
                    Utilisées dans Stylek pour adapter la silhouette des looks générés (et préserver vos proportions lors de l’essayage virtuel IA).
                  </p>
                </CardContent>
                <CardFooter>
                  <Button type="submit" disabled={isLoading || !form.formState.isDirty}>
                    {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                    Enregistrer les modifications
                  </Button>
                </CardFooter>
              </form>
            </Form>
          </Card>

          <Separator />

          <Card>
            <CardHeader>
              <CardTitle>Vos photos</CardTitle>
              <CardDescription>
                Ces photos sont utilisées pour la génération d'images dans StyleK.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <PhotoUploader
                title="Photo en pied"
                currentImageUrl={userProfile?.fullBodyPhotoUrl}
                onImageUpload={(dataUri) => handleImageUpload(dataUri, 'fullBody')}
              />
              <PhotoUploader
                title="Photo de près"
                currentImageUrl={userProfile?.closeupPhotoUrl}
                onImageUpload={(dataUri) => handleImageUpload(dataUri, 'closeup')}
              />
            </CardContent>
          </Card>

          <Separator />

          <Card>
            <CardHeader>
              <CardTitle>Wrap-Up Mensuel</CardTitle>
              <CardDescription>
                Revivez vos meilleurs moments et découvrez vos statistiques du mois passé.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button onClick={() => router.push('?wrapup=true')} className="w-full sm:w-auto flex items-center gap-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white border-0">
                <Sparkles className="h-5 w-5" />
                Relancer mon Wrap-Up
              </Button>
            </CardContent>
          </Card>

          <Separator />

          <NotificationSettings />

          <Separator />

          {/* Sauvegarde & Export complet des données personnelles */}
          <Card className="border-primary/20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg sm:text-xl">
                <ShieldCheck className="h-5 w-5 text-primary" />
                Sauvegarde & Export de mes données
              </CardTitle>
              <CardDescription>
                Téléchargez à tout moment une copie personnelle de toutes vos données (lecture seule, sans aucun impact sur votre historique en ligne).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {userProfile && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="rounded-xl border bg-muted/30 p-3 text-center">
                    <p className="text-lg font-bold text-foreground">{userProfile.visits?.length || 0}</p>
                    <p className="text-[11px] text-muted-foreground">Sorties Khrouj</p>
                  </div>
                  <div className="rounded-xl border bg-muted/30 p-3 text-center">
                    <p className="text-lg font-bold text-foreground">
                      {(userProfile.seenMoviesData?.length || userProfile.seenMovieTitles?.length || 0) + (userProfile.seenSeriesData?.length || userProfile.seenSeriesTitles?.length || 0)}
                    </p>
                    <p className="text-[11px] text-muted-foreground">Films & Séries vus</p>
                  </div>
                  <div className="rounded-xl border bg-muted/30 p-3 text-center">
                    <p className="text-lg font-bold text-foreground">
                      {(userProfile.moviesToWatch?.length || 0) + (userProfile.seriesToWatch?.length || 0)}
                    </p>
                    <p className="text-[11px] text-muted-foreground">Liste « À voir »</p>
                  </div>
                  <div className="rounded-xl border bg-muted/30 p-3 text-center">
                    <p className="text-lg font-bold text-foreground">{userProfile.wardrobe?.length || 0}</p>
                    <p className="text-[11px] text-muted-foreground">Pièces Dressing</p>
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <Button
                  type="button"
                  onClick={handleExportAllDataJson}
                  disabled={!userProfile}
                  className="w-full sm:w-auto flex items-center gap-2"
                >
                  <Download className="h-4 w-4" />
                  <span>Télécharger ma sauvegarde complète (.json)</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  onClick={handleExportKhroujCsv}
                  disabled={!userProfile?.visits?.length}
                  className="w-full sm:w-auto flex items-center gap-2"
                >
                  <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                  <span>Exporter mes sorties Khrouj (.csv)</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'tfarrej' && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Filtres de films</CardTitle>
              <CardDescription>
                Personnalisez vos suggestions de films selon vos préférences.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Pays préférés */}
              <div>
                <Label className="text-base font-medium mb-3 block">
                  Pays préférés
                </Label>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {COUNTRIES.map((country) => (
                    <div key={country} className="flex items-center space-x-2">
                      <Checkbox
                        id={country}
                        checked={tfarrejSettings.preferredCountries.includes(country)}
                        onCheckedChange={(checked) =>
                          handleCountryChange(country, checked as boolean)
                        }
                      />
                      <Label
                        htmlFor={country}
                        className="text-sm font-normal cursor-pointer"
                      >
                        {country}
                      </Label>
                    </div>
                  ))}
                </div>
              </div>

              {/* Note minimale */}
              <div>
                <Label className="text-base font-medium mb-3 block">
                  Note minimale: {tfarrejSettings.preferredMinRating}/10
                </Label>
                <Slider
                  value={[tfarrejSettings.preferredMinRating]}
                  onValueChange={handleRatingChange}
                  min={0}
                  max={10}
                  step={0.5}
                  className="w-full"
                />
                <div className="flex justify-between text-xs text-muted-foreground mt-1">
                  <span>0</span>
                  <span>5</span>
                  <span>10</span>
                </div>
              </div>

              <div className="flex gap-2 pt-4">
                <Button onClick={handleSaveTfarrejSettings} disabled={isTfarrejLoading}>
                  {isTfarrejLoading ? 'Sauvegarde...' : 'Sauvegarder'}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setTfarrejSettings({
                    preferredCountries: [],
                    preferredMinRating: 6
                  })}
                >
                  Réinitialiser
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'khrouj' && (
        <div className="space-y-6">

          {/* ── Base de données des lieux ── */}
          <Card className="border-x-0 sm:border rounded-none sm:rounded-xl shadow-none sm:shadow-sm -mx-2 sm:mx-0">
            <CardHeader className="px-3 sm:px-6">
              <CardTitle className="text-lg sm:text-xl">Base de données des lieux</CardTitle>
              <CardDescription className="text-xs sm:text-sm">
                Gérez les cafés, restaurants et autres lieux du système IA.
              </CardDescription>
            </CardHeader>
            <CardContent className="px-2 sm:px-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                  <h3 className="text-lg font-medium flex items-center gap-2">
                    <Database className="h-5 w-5" />
                    Gestion de la base de données
                  </h3>
                  <p className="text-sm text-muted-foreground">Administrez tous les lieux du système IA</p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                  {isAdmin && (
                    <div className="flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleScoutZone()}
                        disabled={isScouting || !selectedZone}
                        className="border-amber-300 bg-amber-50/70 hover:bg-amber-100/80 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-800"
                        title={selectedZone ? `Découvrir les ${getCategoryDisplayName(selectedCategory || 'cafes').toLowerCase()} réels dans ${selectedZone} via Google Maps` : 'Sélectionnez d’abord une zone'}
                      >
                        {isScouting ? (
                          <>
                            <Loader2 className="mr-1.5 h-4 w-4 animate-spin text-amber-600" />
                            Recherche...
                          </>
                        ) : (
                          <>
                            <Sparkles className="mr-1.5 h-4 w-4 text-amber-600" />
                            {serperApiKey ? 'Découvrir (Maps)' : 'Découvrir (IA)'}
                          </>
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setSerperKeyInput(serperApiKey);
                          setGroqKeyInput(groqApiKey);
                          setShowGroqKeyModal(true);
                        }}
                        className="h-8 px-2 text-amber-800 hover:text-amber-950 hover:bg-amber-100/60 dark:text-amber-200"
                        title="Configurer les clés de recherche (Serper Google Maps / Groq)"
                      >
                        <Key className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={loadPlacesDatabase}
                    disabled={isLoadingDatabase}
                  >
                    <RefreshCw className={`mr-2 h-4 w-4 ${isLoadingDatabase ? 'animate-spin' : ''}`} />
                    Actualiser
                  </Button>
                  <Button
                    variant={databaseMode ? "destructive" : "default"}
                    onClick={() => setDatabaseMode(!databaseMode)}
                  >
                    {databaseMode ? (
                      <>
                        <X className="mr-2 h-4 w-4" />
                        Quitter le mode BD
                      </>
                    ) : (
                      <>
                        <Database className="mr-2 h-4 w-4" />
                        Mode base de données
                      </>
                    )}
                  </Button>
                </div>
              </div>

              {databaseMode && (
                <div className="space-y-6">
                  {isLoadingDatabase && (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="h-6 w-6 animate-spin mr-2" />
                      <span>Chargement de la base de données...</span>
                    </div>
                  )}

                  {placesDatabase && placesDatabase.zones.length === 0 && (
                    <Card className="border-dashed border-2">
                      <CardContent className="p-6 text-center">
                        <div className="space-y-4">
                          <div className="text-muted-foreground">
                            <Database className="h-12 w-12 mx-auto mb-2 opacity-50" />
                            <p className="text-lg font-medium">Base de données vide</p>
                            <p className="text-sm">
                              Firestore ne contient aucune donnée. Initialisez-la avec les données du fichier local.
                            </p>
                          </div>
                          <Button
                            onClick={initializeFirestore}
                            className="mx-auto"
                          >
                            <Database className="h-4 w-4 mr-2" />
                            Initialiser Firestore
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {placesDatabase && placesDatabase.zones.length > 0 && (
                    <>
                      {/* ── Champ de recherche globale avec saisie assistée ── */}
                      <div ref={searchContainerRef} className="relative mb-5">
                        <div className="relative">
                          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                          <Input
                            type="text"
                            placeholder="Rechercher un restaurant, café, fast-food, plat, zone..."
                            value={globalSearchQuery}
                            onChange={(e) => {
                              setGlobalSearchQuery(e.target.value);
                              setShowSuggestions(true);
                            }}
                            onFocus={() => {
                              if (globalSearchQuery.trim()) setShowSuggestions(true);
                            }}
                            className="pl-10 pr-28 h-11 bg-card border-border/80 shadow-xs text-sm rounded-xl focus-visible:ring-blue-500"
                          />
                          <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                            {globalSearchQuery && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setGlobalSearchQuery('');
                                  setShowSuggestions(false);
                                }}
                                className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground rounded-full"
                                title="Effacer la recherche"
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            )}
                            <TypedBadge variant="secondary" className="text-[11px] px-2 py-0.5 font-normal text-muted-foreground">
                              {globalSearchQuery.trim() ? `${searchFilteredPlaces.length} résultat(s)` : `${allGlobalPlaces.length} lieux`}
                            </TypedBadge>
                          </div>
                        </div>

                        {/* Dropdown de saisie assistée (autocomplete) */}
                        {showSuggestions && globalSearchQuery.trim().length > 0 && (
                          <div className="absolute z-50 left-0 right-0 mt-1.5 bg-popover/95 backdrop-blur-md border border-border shadow-xl rounded-xl overflow-hidden max-h-80 overflow-y-auto animate-in fade-in-50 zoom-in-98 duration-150">
                            {assistedSuggestions.length > 0 ? (
                              <div className="p-1 divide-y divide-border/40">
                                <div className="px-3 py-1.5 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center justify-between bg-muted/40">
                                  <span>Suggestions ({assistedSuggestions.length})</span>
                                  <span className="text-[10px] normal-case text-muted-foreground/80">Cliquez pour voir</span>
                                </div>
                                {assistedSuggestions.map((item, idx) => (
                                  <div
                                    key={`${item.zone}-${item.categoryKey}-${item.name}-${idx}`}
                                    onClick={() => {
                                      setGlobalSearchQuery(item.name);
                                      setShowSuggestions(false);
                                    }}
                                    className="p-2.5 hover:bg-accent/60 cursor-pointer rounded-lg transition-colors flex items-center justify-between gap-3 group"
                                  >
                                    <div className="flex flex-col gap-0.5 min-w-0">
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <span className="font-semibold text-sm text-foreground group-hover:text-primary transition-colors truncate">
                                          {item.name}
                                        </span>
                                        <TypedBadge variant="outline" className="text-[10px] px-1.5 py-0 h-4 shrink-0 bg-blue-50/50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 border-blue-200">
                                          📍 {item.zone}
                                        </TypedBadge>
                                        <TypedBadge variant="secondary" className="text-[10px] px-1.5 py-0 h-4 shrink-0">
                                          {item.categoryLabel}
                                        </TypedBadge>
                                      </div>
                                      {item.specialties.length > 0 && (
                                        <p className="text-[11px] text-muted-foreground truncate">
                                          🍽️ <span className="italic">{item.specialties.slice(0, 4).join(', ')}{item.specialties.length > 4 ? '...' : ''}</span>
                                        </p>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <a
                                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([item.name, item.zone, 'Tunisie'].filter(Boolean).join(' '))}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="h-6 w-6 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400 border border-rose-200 dark:border-rose-800 flex items-center justify-center transition-transform hover:scale-110"
                                        title="Ouvrir dans Google Maps"
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        <MapPin className="h-3 w-3" />
                                      </a>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div className="p-4 text-center text-sm text-muted-foreground">
                                Aucun lieu trouvé pour « <span className="font-medium text-foreground">{globalSearchQuery}</span> »
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {globalSearchQuery.trim() ? (
                        /* ── Mode Résultats de Recherche Globale ── */
                        <div className="space-y-3 sm:space-y-4 mb-6">
                          <div className="flex items-center justify-between flex-wrap gap-2 px-1">
                            <div className="flex items-center gap-2">
                              <h4 className="text-sm sm:text-base font-semibold">
                                Résultats dans toute la base ({searchFilteredPlaces.length})
                              </h4>
                              <TypedBadge variant="secondary" className="text-xs">
                                « {globalSearchQuery} »
                              </TypedBadge>
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setGlobalSearchQuery('');
                                setShowSuggestions(false);
                              }}
                              className="h-7 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                            >
                              <X className="h-3.5 w-3.5 mr-1" />
                              Effacer et revenir
                            </Button>
                          </div>

                          {searchFilteredPlaces.length === 0 ? (
                            <Card className="border border-dashed p-8 text-center text-muted-foreground">
                              <p className="text-sm font-medium">Aucun restaurant, café ou lieu ne correspond à votre recherche.</p>
                              <p className="text-xs mt-1 text-muted-foreground/80">
                                Essayez avec une autre orthographe, une zone (ex: La Marsa, Ennasr) ou un plat (ex: Pizza, Burger).
                              </p>
                              <Button
                                variant="outline"
                                size="sm"
                                className="mt-4"
                                onClick={() => {
                                  setGlobalSearchQuery('');
                                  setShowSuggestions(false);
                                }}
                              >
                                Retour à la navigation par zone
                              </Button>
                            </Card>
                          ) : (
                            <div className="grid grid-cols-1 gap-2.5 sm:gap-3">
                              {searchFilteredPlaces.map((item, index) => {
                                const isEditingThis = editingSpecialties?.zone === item.zone && editingSpecialties?.place === item.name;

                                return (
                                  <div key={`${item.zone}-${item.categoryKey}-${item.name}-${index}`} className="flex flex-col border rounded-xl p-2.5 sm:p-4 bg-card hover:border-blue-200 transition-all group shadow-2xs">
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                                      <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                                        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                                          <span className="text-sm font-semibold text-foreground tracking-tight">{item.name}</span>
                                          <a
                                            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([item.name, item.zone, 'Tunisie'].filter(Boolean).join(' '))}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center justify-center h-6 w-6 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400 border border-rose-200 dark:border-rose-800 transition-transform hover:scale-110 shrink-0"
                                            title={`Localiser « ${item.name} » sur Google Maps`}
                                            aria-label={`Localiser ${item.name} sur Google Maps`}
                                            onClick={(e) => e.stopPropagation()}
                                          >
                                            <MapPin className="h-3.5 w-3.5" />
                                          </a>
                                          <Button
                                            variant="outline"
                                            size="sm"
                                            className="h-5 px-1.5 text-[10px] text-blue-700 bg-blue-50/60 border-blue-200 hover:bg-blue-100 hover:text-blue-800 dark:bg-blue-950/30 dark:text-blue-300 dark:border-blue-800"
                                            title={`Voir dans la zone ${item.zone}`}
                                            onClick={() => {
                                              setSelectedZone(item.zone);
                                              setSelectedCategory(item.categoryKey);
                                              setGlobalSearchQuery('');
                                              setShowSuggestions(false);
                                            }}
                                          >
                                            📍 {item.zone}
                                          </Button>
                                          <TypedBadge variant="secondary" className="text-[10px] px-1.5 py-0 h-5">
                                            {item.categoryLabel}
                                          </TypedBadge>
                                        </div>
                                        <div className="flex flex-wrap gap-1.5">
                                          {item.specialties.map((s, idx) => (
                                            <TypedBadge key={idx} variant="secondary" className="text-[10px] sm:text-xs px-2 py-0 h-5 bg-blue-50 text-blue-700 border-blue-100 hover:bg-blue-100 transition-colors">
                                              {s}
                                            </TypedBadge>
                                          ))}
                                          {item.specialties.length === 0 && !isEditingThis && (
                                            <span className="text-[10px] text-muted-foreground italic">Aucun plat défini</span>
                                          )}
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-1.5 sm:gap-2 pt-2 sm:pt-0 border-t sm:border-0 w-full sm:w-auto mt-1 sm:mt-0 justify-end flex-wrap sm:flex-nowrap">
                                        <Button
                                          size="sm"
                                          variant={isEditingThis ? "default" : "outline"}
                                          onClick={() => {
                                            setEditingSpecialties(isEditingThis ? null : { zone: item.zone, place: item.name });
                                            setCurrentSpecialties(item.specialties);
                                            if (!isEditingThis) {
                                              setTimeout(() => specialtyInputRef.current?.focus(), 100);
                                            }
                                          }}
                                          className={cn("h-8 px-2 sm:px-3 text-xs flex-1 sm:flex-none", isEditingThis && "bg-blue-600 hover:bg-blue-700 text-white")}
                                        >
                                          <UtensilsCrossed className="h-3.5 w-3.5 mr-1 sm:mr-1.5 shrink-0" />
                                          <span>{isEditingThis ? "Fermer" : "Plats"}</span>
                                        </Button>
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          title="Lieu fermé et remplacé"
                                          onClick={() => {
                                            setReplacingPlace({ zone: item.zone, category: item.categoryKey, placeName: item.name });
                                            setReplacementNewName('');
                                            setReplacementSpecialties('');
                                            setReplacementReason('');
                                          }}
                                          className="h-8 px-2 sm:px-2.5 text-xs text-amber-600 border-amber-200 hover:bg-amber-50 hover:text-amber-700 hover:border-amber-300 flex-1 sm:flex-none font-medium"
                                        >
                                          <ArrowRightLeft className="h-3.5 w-3.5 mr-1 sm:mr-1.5 shrink-0" />
                                          <span>Remplacer</span>
                                        </Button>
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          title="Supprimer ce lieu"
                                          onClick={() => handleRemovePlaceFromZoneCategory(item.zone, item.name, item.categoryKey)}
                                          className="h-8 px-2 sm:px-2.5 text-xs text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700 hover:border-red-300 flex-1 sm:flex-none font-medium transition-colors"
                                        >
                                          <Trash2 className="h-3.5 w-3.5 mr-1 sm:mr-1.5 shrink-0" />
                                          <span>Supprimer</span>
                                        </Button>
                                      </div>
                                    </div>

                                    {/* Éditeur de spécialités */}
                                    {isEditingThis && (
                                      <div className="mt-4 pt-4 border-t space-y-4 animate-in slide-in-from-top-2 duration-300">
                                        <div className="flex flex-col gap-2">
                                          <Label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Ajouter une spécialité</Label>
                                          <div className="flex flex-col sm:flex-row gap-2">
                                            <div className="flex gap-2 flex-1">
                                              <Input
                                                ref={specialtyInputRef}
                                                placeholder="Ex: chapati, malfouf..."
                                                className="h-10 sm:h-9 text-sm focus-visible:ring-blue-500 flex-1"
                                                onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
                                                  if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    const val = e.currentTarget.value.trim();
                                                    if (val && !currentSpecialties.some((s: string) => s.toLowerCase() === val.toLowerCase())) {
                                                      setCurrentSpecialties([...currentSpecialties, val]);
                                                      e.currentTarget.value = '';
                                                    }
                                                  }
                                                }}
                                              />
                                              <Button
                                                size="sm"
                                                type="button"
                                                className="h-10 sm:h-9 px-3 shrink-0"
                                                onClick={() => {
                                                  if (specialtyInputRef.current) {
                                                    const val = specialtyInputRef.current.value.trim();
                                                    if (val && !currentSpecialties.some((s: string) => s.toLowerCase() === val.toLowerCase())) {
                                                      setCurrentSpecialties([...currentSpecialties, val]);
                                                      specialtyInputRef.current.value = '';
                                                    }
                                                  }
                                                }}
                                              >
                                                <Plus className="h-4 w-4" />
                                              </Button>
                                            </div>

                                            <div className="flex gap-2">
                                              <Button
                                                size="sm"
                                                className="h-10 sm:h-9 bg-green-600 hover:bg-green-700 text-white flex-1 sm:flex-none"
                                                onClick={() => handleUpdateSpecialties(item.zone, item.name, currentSpecialties)}
                                                disabled={isSavingSpecialties}
                                              >
                                                {isSavingSpecialties ? (
                                                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                                ) : (
                                                  <Save className="h-4 w-4 mr-2" />
                                                )}
                                                <span className="sm:hidden lg:inline">Enregistrer</span>
                                                <span className="hidden sm:inline lg:hidden">OK</span>
                                              </Button>
                                              <Button
                                                size="sm"
                                                variant="ghost"
                                                className="h-10 sm:h-9 flex-1 sm:flex-none"
                                                onClick={() => setEditingSpecialties(null)}
                                                disabled={isSavingSpecialties}
                                              >
                                                <X className="h-4 w-4 mr-2" />
                                                Annuler
                                              </Button>
                                            </div>
                                          </div>
                                        </div>

                                        {/* Liste des badges avec suppression */}
                                        <div className="space-y-1.5">
                                          <Label className="text-[11px] font-medium text-muted-foreground">Plats et spécialités actuels :</Label>
                                          <div className="flex flex-wrap gap-1.5 p-2.5 bg-muted/30 rounded-lg min-h-[40px] items-center border">
                                            {currentSpecialties.map((s, idx) => (
                                              <TypedBadge key={idx} variant="secondary" className="gap-1.5 pl-2.5 pr-1.5 py-1 text-xs bg-background border shadow-2xs">
                                                {s}
                                                <button
                                                  type="button"
                                                  onClick={() => setCurrentSpecialties(currentSpecialties.filter((it: string) => it !== s))}
                                                  className="hover:bg-muted p-0.5 rounded-full transition-colors"
                                                >
                                                  <X className="h-3 w-3 text-muted-foreground hover:text-foreground" />
                                                </button>
                                              </TypedBadge>
                                            ))}
                                            {currentSpecialties.length === 0 && (
                                              <span className="text-xs text-muted-foreground italic px-1">Aucune spécialité ajoutée</span>
                                            )}
                                          </div>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      ) : (
                        <>
                          {/* Sélecteurs Zone et Catégorie */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <Label className="text-sm font-medium">Zone</Label>
                            <div className="flex items-center gap-1.5">
                              {selectedZone && !isAddingZone && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-6 px-2 text-xs text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                                  title={`Supprimer la zone ${selectedZone} et tous ses lieux`}
                                  onClick={() => setZoneToDelete(selectedZone)}
                                >
                                  <Trash2 className="h-3 w-3 mr-1" />
                                  Supprimer la zone
                                </Button>
                              )}
                              {!isAddingZone && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-6 px-2 text-xs text-primary bg-primary/10 hover:bg-primary/20"
                                  onClick={() => setIsAddingZone(true)}
                                >
                                  <Plus className="h-3 w-3 mr-1" />
                                  Ajouter
                                </Button>
                              )}
                            </div>
                          </div>

                          {isAddingZone ? (
                            <div className="flex gap-2 animate-in fade-in zoom-in-95 duration-200">
                              <Input
                                placeholder="Nom de la zone (ex: Rades)"
                                value={newZoneName}
                                onChange={(e) => setNewZoneName(e.target.value)}
                                className="h-10 bg-background"
                                autoFocus
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleAddZone();
                                  if (e.key === 'Escape') setIsAddingZone(false);
                                }}
                              />
                              <Button size="icon" onClick={handleAddZone} disabled={!newZoneName.trim()}>
                                <Save className="h-4 w-4" />
                              </Button>
                              <Button size="icon" variant="ghost" onClick={() => setIsAddingZone(false)}>
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          ) : (
                            <Select value={selectedZone} onValueChange={(value) => {
                              setSelectedZone(value);
                              // Sélectionner automatiquement la première catégorie disponible dans cette zone
                              const zoneData = placesDatabase.zones.find(z => z.zone === value);
                              if (zoneData) {
                                const firstCategory = Object.keys(zoneData.categories).find(cat =>
                                  (zoneData.categories[cat as keyof CategoryPlaces]?.length || 0) > 0
                                );
                                if (firstCategory) {
                                  setSelectedCategory(firstCategory);
                                }
                              }
                            }}>
                              <SelectTrigger className="w-full bg-background h-10">
                                <SelectValue placeholder="Choisir une zone" />
                              </SelectTrigger>
                              <SelectContent>
                                {placesDatabase.zones.map((zone) => (
                                  <SelectItem key={zone.zone} value={zone.zone}>
                                    {zone.zone}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                        </div>
                        <div className="space-y-2">
                          <Label className="text-sm font-medium">Catégorie</Label>
                          <Select
                            value={selectedCategory}
                            onValueChange={setSelectedCategory}
                            disabled={!selectedZone}
                          >
                            <SelectTrigger className="w-full bg-background">
                              <SelectValue placeholder={selectedZone ? "Choisir une catégorie" : "Sélectionnez d'abord une zone"} />
                            </SelectTrigger>
                            <SelectContent>
                              {selectedZone ? (
                                <>
                                  <SelectItem value="cafes">
                                    Cafés ({getPlacesForZoneAndCategory(selectedZone, 'cafes').length})
                                  </SelectItem>
                                  <SelectItem value="restaurants">
                                    Restaurants ({getPlacesForZoneAndCategory(selectedZone, 'restaurants').length})
                                  </SelectItem>
                                  <SelectItem value="fastFoods">
                                    Fast Food ({getPlacesForZoneAndCategory(selectedZone, 'fastFoods').length})
                                  </SelectItem>
                                  <SelectItem value="brunch">
                                    Brunch ({getPlacesForZoneAndCategory(selectedZone, 'brunch').length})
                                  </SelectItem>
                                  <SelectItem value="kharjet">
                                    Kharjet ({getPlacesForZoneAndCategory(selectedZone, 'kharjet').length})
                                  </SelectItem>
                                  <SelectItem value="shopping">
                                    Shopping ({getPlacesForZoneAndCategory(selectedZone, 'shopping').length})
                                  </SelectItem>
                                  <SelectItem value="cinemas">
                                    Cinémas ({getPlacesForZoneAndCategory(selectedZone, 'cinemas').length})
                                  </SelectItem>
                                </>
                              ) : (
                                <SelectItem value="placeholder" disabled>Sélectionnez d'abord une zone</SelectItem>
                              )}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      {/* ── Section Découvertes IA Gemini (Admin uniquement) ── */}
                      {isAdmin && discoveredPlaces.length > 0 && (
                        <Card className="border-amber-300 dark:border-amber-800 bg-gradient-to-br from-amber-50/60 via-background to-orange-50/30 dark:from-amber-950/20 dark:via-background dark:to-orange-950/10 shadow-sm animate-in fade-in duration-300 mb-6">
                          <CardHeader className="pb-3 border-b border-amber-200/50 dark:border-amber-900/30">
                            <div className="flex items-center justify-between flex-wrap gap-2">
                              <div className="flex items-center gap-2.5">
                                <div className="h-8 w-8 rounded-lg bg-amber-500/15 flex items-center justify-center text-amber-600">
                                  <Sparkles className="h-4 w-4" />
                                </div>
                                <div>
                                  <CardTitle className="text-sm font-bold text-amber-900 dark:text-amber-200">
                                    Nouveaux {getCategoryDisplayName(scoutedCategory || selectedCategory).toLowerCase()} trouvés pour « {scoutedZone} »
                                  </CardTitle>
                                  <CardDescription className="text-xs">
                                    {discoveredPlaces.length} proposition(s) prête(s) — ajustez la zone ou la catégorie avant d’ajouter si besoin.
                                  </CardDescription>
                                </div>
                              </div>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setDiscoveredPlaces([])}
                                className="text-xs text-muted-foreground hover:text-foreground h-8"
                              >
                                Fermer la liste
                              </Button>
                            </div>
                          </CardHeader>
                          <CardContent className="pt-4 space-y-3">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              {discoveredPlaces.map((candidate) => {
                                const initialCategory = normalizeCategoryForAPI(candidate.category);
                                const effectiveZone = candidate.targetZone || scoutedZone;
                                const effectiveCategory = normalizeCategoryForAPI(
                                  candidate.targetCategory || initialCategory
                                );
                                const isZoneChanged = effectiveZone !== scoutedZone;
                                const isCategoryChanged = effectiveCategory !== initialCategory;
                                const isReassigned = isZoneChanged || isCategoryChanged;
                                const baseCategories = [
                                  'cafes',
                                  'restaurants',
                                  'fastFoods',
                                  'brunch',
                                  'kharjet',
                                  'shopping',
                                  'cinemas',
                                ];
                                const categoryChoices = baseCategories.includes(initialCategory)
                                  ? baseCategories
                                  : [...baseCategories, initialCategory];

                                return (
                                <div
                                  key={candidate.id}
                                  className={cn(
                                    "flex flex-col justify-between p-3.5 rounded-xl border bg-white dark:bg-slate-900 shadow-xs transition-colors",
                                    isReassigned
                                      ? "border-blue-300 dark:border-blue-700 hover:border-blue-400"
                                      : "border-amber-200 dark:border-amber-900/50 hover:border-amber-400"
                                  )}
                                >
                                  <div className="space-y-2">
                                    <div className="flex items-start justify-between gap-2">
                                      <span className="font-bold text-sm text-foreground">{candidate.name}</span>
                                      <div className="flex items-center gap-1 shrink-0">
                                        {isReassigned && (
                                          <TypedBadge variant="secondary" className="text-[10px] bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200 border-none">
                                            Déplacé
                                          </TypedBadge>
                                        )}
                                        <TypedBadge variant="secondary" className="text-[10px] bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200 border-none">
                                          {getCategoryDisplayName(effectiveCategory)}
                                        </TypedBadge>
                                      </div>
                                    </div>
                                    {candidate.description && (
                                      <p className="text-xs text-muted-foreground line-clamp-2">
                                        {candidate.description}
                                      </p>
                                    )}
                                    {candidate.address && (
                                      <p className="text-[11px] text-slate-500 flex items-center gap-1">
                                        <MapPin className="h-3 w-3 shrink-0" />
                                        <span className="truncate">{candidate.address}</span>
                                      </p>
                                    )}

                                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                                      <div className="space-y-0.5">
                                        <span className="text-[10px] font-medium text-muted-foreground block">
                                          Zone d’ajout
                                        </span>
                                        <Select
                                          value={effectiveZone}
                                          onValueChange={(value) =>
                                            handleUpdateDiscoveredTarget(candidate.id, { targetZone: value })
                                          }
                                        >
                                          <SelectTrigger className="h-7 text-[11px] bg-background px-2">
                                            <SelectValue placeholder="Zone" />
                                          </SelectTrigger>
                                          <SelectContent>
                                            {(placesDatabase?.zones || []).map((z) => (
                                              <SelectItem key={z.zone} value={z.zone} className="text-xs">
                                                {z.zone}
                                              </SelectItem>
                                            ))}
                                          </SelectContent>
                                        </Select>
                                      </div>
                                      <div className="space-y-0.5">
                                        <span className="text-[10px] font-medium text-muted-foreground block">
                                          Catégorie d’ajout
                                        </span>
                                        <Select
                                          value={effectiveCategory}
                                          onValueChange={(value) =>
                                            handleUpdateDiscoveredTarget(candidate.id, { targetCategory: value })
                                          }
                                        >
                                          <SelectTrigger className="h-7 text-[11px] bg-background px-2">
                                            <SelectValue placeholder="Catégorie" />
                                          </SelectTrigger>
                                          <SelectContent>
                                            {categoryChoices.map((catKey) => (
                                              <SelectItem key={catKey} value={catKey} className="text-xs">
                                                {getCategoryDisplayName(catKey)} ({effectiveZone ? getPlacesForZoneAndCategory(effectiveZone, catKey).length : 0})
                                              </SelectItem>
                                            ))}
                                          </SelectContent>
                                        </Select>
                                      </div>
                                    </div>

                                    {isZoneChanged && (
                                      <p className="text-[10px] text-blue-700 dark:text-blue-300 leading-tight">
                                        Sera ajouté dans « {effectiveZone} » et ignoré dans « {scoutedZone} ».
                                      </p>
                                    )}
                                  </div>

                                  <div className="flex items-center justify-between gap-2 pt-3 mt-2 border-t border-slate-100 dark:border-slate-800">
                                    <a
                                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([candidate.name, candidate.address, effectiveZone, 'Tunisie'].filter(Boolean).join(' '))}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-xs text-blue-600 hover:text-blue-700 dark:text-blue-400 flex items-center gap-1 hover:underline"
                                      title="Vérifier sur Google Maps"
                                    >
                                      <MapPin className="h-3 w-3" />
                                      Vérifier Maps ↗
                                    </a>
                                    <div className="flex flex-col gap-1 items-end shrink-0">
                                      <Button
                                        size="sm"
                                        onClick={() => handleAddDiscoveredPlace(candidate)}
                                        className="h-6 px-2.5 text-xs bg-amber-600 hover:bg-amber-700 text-white font-medium justify-center w-full"
                                      >
                                        <Plus className="h-3 w-3 mr-1" />
                                        {isReassigned ? 'Ajouter ici' : 'Ajouter'}
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => handleDismissDiscoveredPlace(candidate.id, candidate.name)}
                                        className="h-5 px-2 text-[11px] text-muted-foreground hover:text-red-600 justify-center w-full"
                                      >
                                        Ignorer
                                      </Button>
                                    </div>
                                  </div>
                                </div>
                                );
                              })}
                            </div>
                          </CardContent>
                        </Card>
                      )}

                      {/* Statistiques */}
                      <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-4 sm:mb-6">
                        <Card className="bg-gradient-to-r from-blue-50 to-blue-100 border-blue-200">
                          <CardContent className="p-2 sm:p-4">
                            <div className="flex items-center justify-between">
                              <div>
                                <p className="text-[11px] sm:text-sm text-blue-600 font-medium">Total lieux</p>
                                <p className="text-base sm:text-2xl font-bold text-blue-900">
                                  {getGlobalStats().totalPlaces}
                                </p>
                              </div>
                              <MapPin className="h-5 w-5 sm:h-8 sm:w-8 text-blue-500 shrink-0" />
                            </div>
                          </CardContent>
                        </Card>
                        <Card className="bg-gradient-to-r from-green-50 to-green-100 border-green-200">
                          <CardContent className="p-2 sm:p-4">
                            <div className="flex items-center justify-between">
                              <div>
                                <p className="text-[11px] sm:text-sm text-green-600 font-medium">Zones</p>
                                <p className="text-base sm:text-2xl font-bold text-green-900">
                                  {getGlobalStats().zonesCount}
                                </p>
                              </div>
                              <Database className="h-5 w-5 sm:h-8 sm:w-8 text-green-500 shrink-0" />
                            </div>
                          </CardContent>
                        </Card>
                        <Card className="bg-gradient-to-r from-purple-50 to-purple-100 border-purple-200">
                          <CardContent className="p-2 sm:p-4">
                            <div className="flex items-center justify-between">
                              <div>
                                <p className="text-[11px] sm:text-sm text-purple-600 font-medium">Catégories</p>
                                <p className="text-base sm:text-2xl font-bold text-purple-900">
                                  {getGlobalStats().categoriesCount}
                                </p>
                              </div>
                              <Plus className="h-5 w-5 sm:h-8 sm:w-8 text-purple-500 shrink-0" />
                            </div>
                          </CardContent>
                        </Card>
                      </div>

                      {/* Gestion des lieux pour la zone et catégorie sélectionnées */}
                      {selectedZone && selectedCategory && (
                        <div className="space-y-3 sm:space-y-4">
                          <h4 className="text-sm sm:text-base font-semibold px-1">
                            {selectedZone} - {getCategoryDisplayName(selectedCategory)}
                          </h4>

                          <Card className="border border-border/70 rounded-xl shadow-xs overflow-hidden">
                            <CardHeader className="p-3 sm:px-6 sm:py-4 pb-2 sm:pb-3 border-b bg-muted/20">
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="flex items-center gap-2 overflow-hidden">
                                  <h5 className="font-medium truncate">{selectedZone}</h5>
                                  <TypedBadge variant="secondary" className="text-xs flex-shrink-0">
                                    {getPlacesForZoneAndCategory(selectedZone, selectedCategory).length} lieux
                                  </TypedBadge>
                                </div>
                                <div className="flex gap-1 flex-wrap sm:flex-nowrap justify-end w-full sm:w-auto mt-2 sm:mt-0">
                                  {editingZone === `${selectedZone}-${selectedCategory}` ? (
                                    <>
                                      <Button size="sm" onClick={() => handleSaveZoneCategory(selectedZone, selectedCategory)} className="flex-1 sm:flex-none">
                                        <Save className="h-3 w-3 mr-1" />
                                        Sauver
                                      </Button>
                                      <Button size="sm" variant="outline" onClick={() => setEditingZone(null)} className="flex-1 sm:flex-none">
                                        <X className="h-3 w-3 mr-1" />
                                        Annuler
                                      </Button>
                                    </>
                                  ) : (
                                    <>
                                      <Button size="sm" variant="ghost" onClick={() => handleStartEditingZoneCategory(selectedZone, selectedCategory)} className="flex-1 sm:flex-none">
                                        <Edit2 className="h-3 w-3 mr-1" />
                                        Modifier
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="default" // Changed to default for better visibility
                                        className="flex-1 sm:flex-none bg-primary/10 text-primary hover:bg-primary/20 hover:text-primary"
                                        onClick={() => {
                                          console.log('Bouton Ajouter cliqué!');
                                          setNewPlaceName(''); // Active le champ d'ajout rapide
                                        }}
                                      >
                                        <Plus className="h-3 w-3 mr-1" />
                                        Ajouter
                                      </Button>
                                    </>
                                  )}
                                </div>
                              </div>
                            </CardHeader>
                            <CardContent className="p-2 sm:p-6 pt-3 sm:pt-4">
                              {editingZone === `${selectedZone}-${selectedCategory}` ? (
                                <div className="space-y-3">
                                  {/* Ajouter un lieu en mode édition */}
                                  <div className="flex gap-2">
                                    <Input
                                      placeholder="Nouveau lieu..."
                                      value={newPlaceName || ''}
                                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewPlaceName(e.target.value)}
                                      onKeyPress={(e: React.KeyboardEvent<HTMLInputElement>) => e.key === 'Enter' && handleAddPlaceToEditing()}
                                      className="flex-1"
                                    />
                                    <Button size="sm" onClick={() => handleAddPlaceToEditing()} disabled={!newPlaceName || !newPlaceName.trim()}>
                                      <Plus className="h-3 w-3" />
                                    </Button>
                                  </div>

                                  {/* Liste des lieux en édition */}
                                  <div className="space-y-1">
                                    {editedPlaces.map((place, index) => (
                                      <div key={index} className="flex items-center justify-between p-2 border rounded-lg bg-muted/30">
                                        <div className="flex items-center gap-1.5 min-w-0">
                                          <span className="text-sm truncate font-medium">{place}</span>
                                          <a
                                            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([place, selectedZone, 'Tunisie'].filter(Boolean).join(' '))}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center justify-center h-6 w-6 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400 border border-rose-200 dark:border-rose-800 transition-transform hover:scale-105 shrink-0"
                                            title={`Localiser « ${place} » sur Google Maps`}
                                            aria-label={`Localiser ${place} sur Google Maps`}
                                          >
                                            <MapPin className="h-3.5 w-3.5" />
                                          </a>
                                        </div>
                                        <Button
                                          size="sm"
                                          variant="ghost"
                                          onClick={() => handleRemovePlaceFromEditing(place)}
                                          className="text-red-500 h-7 w-7 p-0 hover:bg-red-50"
                                        >
                                          <Trash2 className="h-3.5 w-3.5" />
                                        </Button>
                                      </div>
                                    ))}
                                    {editedPlaces.length === 0 && (
                                      <p className="text-sm text-muted-foreground text-center py-2">
                                        Aucun lieu dans cette catégorie
                                      </p>
                                    )}
                                  </div>
                                </div>
                              ) : (
                                <div className="space-y-1">
                                  {/* Ajout rapide de lieu */}
                                  {(newPlaceName !== null) && (
                                    <div className="flex flex-col sm:flex-row gap-2 p-3 border rounded bg-blue-50/50 mb-3 animate-in fade-in zoom-in-95 duration-200">
                                      <Input
                                        placeholder="Nom du nouveau lieu..."
                                        value={newPlaceName || ''}
                                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewPlaceName(e.target.value)}
                                        onKeyPress={(e: React.KeyboardEvent<HTMLInputElement>) => {
                                          if (e.key === 'Enter') {
                                            handleAddPlaceToZoneCategory(selectedZone, selectedCategory);
                                          }
                                        }}
                                        className="flex-1 bg-white"
                                      />
                                      <div className="flex gap-2">
                                        <Button
                                          size="sm"
                                          className="flex-1 sm:flex-none"
                                          onClick={() => handleAddPlaceToZoneCategory(selectedZone, selectedCategory)}
                                          disabled={!newPlaceName || !newPlaceName.trim()}
                                        >
                                          <Plus className="h-4 w-4 mr-2" />
                                          Ajouter
                                        </Button>
                                        <Button
                                          size="sm"
                                          variant="ghost"
                                          className="h-9 w-9 p-0"
                                          onClick={() => setNewPlaceName(null)}
                                        >
                                          <X className="h-4 w-4" />
                                        </Button>
                                      </div>
                                    </div>
                                  )}

                                  {/* Liste des lieux */}
                                  <div className="grid grid-cols-1 gap-2.5 sm:gap-3">
                                    {getPlacesForZoneAndCategory(selectedZone, selectedCategory).map((place, index) => {
                                      const specialties = getSpecialtiesForPlace(selectedZone, place);
                                      const isEditingThis = editingSpecialties?.zone === selectedZone && editingSpecialties?.place === place;

                                      return (
                                        <div key={index} className="flex flex-col border rounded-xl p-2.5 sm:p-4 bg-card hover:border-blue-200 transition-all group shadow-2xs">
                                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                                            <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                                              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                                                <span className="text-sm font-semibold text-foreground tracking-tight">{place}</span>
                                                <a
                                                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([place, selectedZone, 'Tunisie'].filter(Boolean).join(' '))}`}
                                                  target="_blank"
                                                  rel="noopener noreferrer"
                                                  className="inline-flex items-center justify-center h-6 w-6 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400 border border-rose-200 dark:border-rose-800 transition-transform hover:scale-110 shrink-0"
                                                  title={`Localiser « ${place} » sur Google Maps`}
                                                  aria-label={`Localiser ${place} sur Google Maps`}
                                                  onClick={(e) => e.stopPropagation()}
                                                >
                                                  <MapPin className="h-3.5 w-3.5" />
                                                </a>
                                              </div>
                                              <div className="flex flex-wrap gap-1.5">
                                                {specialties.map((s, idx) => (
                                                  <TypedBadge key={idx} variant="secondary" className="text-[10px] sm:text-xs px-2 py-0 h-5 bg-blue-50 text-blue-700 border-blue-100 hover:bg-blue-100 transition-colors">
                                                    {s}
                                                  </TypedBadge>
                                                ))}
                                                {specialties.length === 0 && !isEditingThis && (
                                                  <span className="text-[10px] text-muted-foreground italic">Aucun plat défini</span>
                                                )}
                                              </div>
                                            </div>
                                            <div className="flex items-center gap-1.5 sm:gap-2 pt-2 sm:pt-0 border-t sm:border-0 w-full sm:w-auto mt-1 sm:mt-0 justify-end flex-wrap sm:flex-nowrap">
                                              <Button
                                                size="sm"
                                                variant={isEditingThis ? "default" : "outline"}
                                                onClick={() => {
                                                  setEditingSpecialties(isEditingThis ? null : { zone: selectedZone, place });
                                                  setCurrentSpecialties(specialties);
                                                  if (!isEditingThis) {
                                                    setTimeout(() => specialtyInputRef.current?.focus(), 100);
                                                  }
                                                }}
                                                className={cn("h-8 px-2 sm:px-3 text-xs flex-1 sm:flex-none", isEditingThis && "bg-blue-600 hover:bg-blue-700 text-white")}
                                              >
                                                <UtensilsCrossed className="h-3.5 w-3.5 mr-1 sm:mr-1.5 shrink-0" />
                                                <span>{isEditingThis ? "Fermer" : "Plats"}</span>
                                              </Button>
                                              <Button
                                                size="sm"
                                                variant="outline"
                                                title="Lieu fermé et remplacé"
                                                onClick={() => {
                                                  setReplacingPlace({ zone: selectedZone, category: selectedCategory, placeName: place });
                                                  setReplacementNewName('');
                                                  setReplacementSpecialties('');
                                                  setReplacementReason('');
                                                }}
                                                className="h-8 px-2 sm:px-2.5 text-xs text-amber-600 border-amber-200 hover:bg-amber-50 hover:text-amber-700 hover:border-amber-300 flex-1 sm:flex-none font-medium"
                                              >
                                                <ArrowRightLeft className="h-3.5 w-3.5 mr-1 sm:mr-1.5 shrink-0" />
                                                <span>Remplacer</span>
                                              </Button>
                                              <Button
                                                size="sm"
                                                variant="outline"
                                                title="Supprimer ce lieu"
                                                onClick={() => handleRemovePlaceFromZoneCategory(selectedZone, place, selectedCategory)}
                                                className="h-8 px-2 sm:px-2.5 text-xs text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700 hover:border-red-300 flex-1 sm:flex-none font-medium transition-colors"
                                              >
                                                <Trash2 className="h-3.5 w-3.5 mr-1 sm:mr-1.5 shrink-0" />
                                                <span>Supprimer</span>
                                              </Button>
                                            </div>
                                          </div>

                                          {/* Éditeur de spécialités */}
                                          {isEditingThis && (
                                            <div className="mt-4 pt-4 border-t space-y-4 animate-in slide-in-from-top-2 duration-300">
                                              <div className="flex flex-col gap-2">
                                                <Label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Ajouter une spécialité</Label>
                                                <div className="flex flex-col sm:flex-row gap-2">
                                                  <div className="flex gap-2 flex-1">
                                                    <Input
                                                      ref={specialtyInputRef}
                                                      placeholder="Ex: chapati, malfouf..."
                                                      className="h-10 sm:h-9 text-sm focus-visible:ring-blue-500 flex-1"
                                                      onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
                                                        if (e.key === 'Enter') {
                                                          e.preventDefault();
                                                          const val = e.currentTarget.value.trim();
                                                          if (val && !currentSpecialties.some((s: string) => s.toLowerCase() === val.toLowerCase())) {
                                                            setCurrentSpecialties([...currentSpecialties, val]);
                                                            e.currentTarget.value = '';
                                                          }
                                                        }
                                                      }}
                                                    />
                                                    <Button
                                                      size="sm"
                                                      type="button"
                                                      variant="outline"
                                                      className="h-10 sm:h-9 px-3 border-blue-200 text-blue-600 hover:bg-blue-50"
                                                      onClick={() => {
                                                        const input = specialtyInputRef.current;
                                                        if (input) {
                                                          const val = input.value.trim();
                                                          if (val && !currentSpecialties.some((s: string) => s.toLowerCase() === val.toLowerCase())) {
                                                            setCurrentSpecialties([...currentSpecialties, val]);
                                                            input.value = '';
                                                            input.focus();
                                                          }
                                                        }
                                                      }}
                                                    >
                                                      <Plus className="h-4 w-4" />
                                                    </Button>
                                                  </div>
                                                  <div className="flex gap-2">
                                                    <Button
                                                      size="sm"
                                                      className="h-10 sm:h-9 px-4 bg-green-600 hover:bg-green-700 flex-1 sm:flex-none"
                                                      onClick={() => handleUpdateSpecialties(selectedZone, place, currentSpecialties)}
                                                      disabled={isSavingSpecialties}
                                                    >
                                                      {isSavingSpecialties ? (
                                                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                                      ) : (
                                                        <Save className="h-4 w-4 mr-2" />
                                                      )}
                                                      <span className="sm:hidden lg:inline">Enregistrer</span>
                                                      <span className="hidden sm:inline lg:hidden">OK</span>
                                                    </Button>
                                                    <Button
                                                      size="sm"
                                                      variant="ghost"
                                                      className="h-10 sm:h-9 flex-1 sm:flex-none"
                                                      onClick={() => setEditingSpecialties(null)}
                                                      disabled={isSavingSpecialties}
                                                    >
                                                      <X className="h-4 w-4 mr-2" />
                                                      Annuler
                                                    </Button>
                                                  </div>
                                                </div>
                                              </div>

                                              <div className="space-y-2">
                                                <Label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Liste actuelle</Label>
                                                <div className="flex flex-wrap gap-2 p-3 border rounded-lg bg-muted/20 min-h-[40px]">
                                                  {currentSpecialties.map((s, idx) => (
                                                    <TypedBadge key={idx} variant="secondary" className="pl-3 pr-1 gap-2 py-1 h-7 text-xs bg-white border-blue-200">
                                                      {s}
                                                      <button
                                                        onClick={() => setCurrentSpecialties(currentSpecialties.filter((item: string) => item !== s))}
                                                        className="hover:text-red-600 rounded-full hover:bg-red-50 p-1 transition-colors"
                                                      >
                                                        <X className="h-3 w-3" />
                                                      </button>
                                                    </TypedBadge>
                                                  ))}
                                                  {currentSpecialties.length === 0 && (
                                                    <span className="text-xs text-muted-foreground italic py-1">Appuyez sur Entrée pour ajouter un plat</span>
                                                  )}
                                                </div>
                                              </div>
                                            </div>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                  {/* Section des lieux fermés & remplacés */}
                                  {(() => {
                                    const zoneData = placesDatabase?.zones.find((z: ZoneData) => z.zone === selectedZone);
                                    const closedMap = zoneData?.closedPlaces || {};
                                    const closedEntries = Object.entries(closedMap);
                                    if (closedEntries.length === 0) return null;

                                    return (
                                      <div className="mt-8 pt-6 border-t border-dashed">
                                        <div className="flex items-center justify-between mb-3">
                                          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                                            <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
                                            Lieux fermés ou remplacés ({closedEntries.length})
                                          </span>
                                        </div>
                                        <div className="space-y-2">
                                          {closedEntries.map(([closedName, info]: [string, any]) => (
                                            <div key={closedName} className="flex items-center justify-between p-3 rounded-lg bg-amber-500/5 border border-amber-200/60 dark:border-amber-900/30 text-xs">
                                              <div className="flex flex-col gap-0.5">
                                                <div className="flex items-center gap-2 flex-wrap">
                                                  <span className="font-semibold line-through text-muted-foreground">{closedName}</span>
                                                  {info.replacedBy ? (
                                                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                                                      ➔ Remplacé par <strong className="underline underline-offset-2">{info.replacedBy}</strong>
                                                      <a
                                                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([info.replacedBy, selectedZone, 'Tunisie'].filter(Boolean).join(' '))}`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center justify-center h-5 w-5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400 border border-rose-200 dark:border-rose-800 transition-transform hover:scale-105 shrink-0 ml-0.5"
                                                        title={`Localiser « ${info.replacedBy} » sur Google Maps`}
                                                      >
                                                        <MapPin className="h-3 w-3" />
                                                      </a>
                                                    </span>
                                                  ) : (
                                                    <span className="text-red-500 italic">(Fermé définitivement)</span>
                                                  )}
                                                </div>
                                                {info.closedAt && (
                                                  <span className="text-[10px] text-muted-foreground">
                                                    Fermé le {new Date(info.closedAt).toLocaleDateString('fr-FR')}
                                                  </span>
                                                )}
                                              </div>
                                              <div className="flex items-center gap-1">
                                                <Button
                                                  size="sm"
                                                  variant="ghost"
                                                  className="h-7 px-2 text-[11px] text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                                                  onClick={() => handleReopenPlace(selectedZone, closedName, info.category)}
                                                >
                                                  <RotateCcw className="h-3 w-3 mr-1" />
                                                  Rétablir
                                                </Button>
                                                <Button
                                                  size="sm"
                                                  variant="ghost"
                                                  className="h-7 w-7 p-0 text-muted-foreground hover:text-red-600"
                                                  onClick={() => handleDeleteClosedPlace(selectedZone, closedName)}
                                                >
                                                  <Trash2 className="h-3 w-3" />
                                                </Button>
                                              </div>
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    );
                                  })()}

                                  {/* Section des lieux ignorés par l'IA */}
                                  {(() => {
                                    const zoneData = placesDatabase?.zones.find((z: ZoneData) => z.zone === selectedZone);
                                    const ignored = zoneData?.ignoredPlaces || [];
                                    if (ignored.length === 0) return null;

                                    return (
                                      <div className="mt-6 pt-4 border-t border-dashed">
                                        <div className="flex items-center justify-between mb-2.5">
                                          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                                            <EyeOff className="h-3.5 w-3.5 text-slate-500" />
                                            Lieux ignorés par l'IA ({ignored.length})
                                          </span>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                          {ignored.map((ignoredName: string) => (
                                            <TypedBadge
                                              key={ignoredName}
                                              variant="secondary"
                                              className="pl-2.5 pr-1 gap-1.5 py-1 text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                                            >
                                              <span className="line-through">{ignoredName}</span>
                                              <button
                                                onClick={() => handleUnignorePlace(selectedZone, ignoredName)}
                                                className="hover:text-emerald-600 rounded-full hover:bg-emerald-50 dark:hover:bg-emerald-950 p-1 transition-colors"
                                                title="Réautoriser ce lieu (l'IA pourra à nouveau le proposer)"
                                              >
                                                <RotateCcw className="h-3 w-3" />
                                              </button>
                                            </TypedBadge>
                                          ))}
                                        </div>
                                      </div>
                                    );
                                  })()}

                                  {getPlacesForZoneAndCategory(selectedZone, selectedCategory).length === 0 && (
                                    <div className="text-center py-4">
                                      <p className="text-sm text-muted-foreground mb-3">
                                        Aucun lieu dans cette catégorie pour cette zone
                                      </p>
                                      <Button
                                        size="sm"
                                        onClick={() => {
                                          console.log('Bouton Ajouter cliqué!');
                                          setNewPlaceName(''); // Active le champ d'ajout rapide
                                        }}
                                        className="mx-auto"
                                      >
                                        <Plus className="h-3 w-3 mr-1" />
                                        Ajouter le premier lieu
                                      </Button>
                                    </div>
                                  )}
                                </div>
                              )}
                            </CardContent>
                          </Card>
                        </div>
                      )}

                      {(!selectedZone || !selectedCategory) && (
                        <Card>
                          <CardContent className="p-6 text-center">
                            <p className="text-muted-foreground">
                              Sélectionnez une zone et une catégorie pour commencer à gérer les lieux.
                            </p>
                          </CardContent>
                        </Card>
                      )}
                        </>
                      )}
                    </>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* ── Mes Salles de Cinéma ── */}
          <Card className="border-x-0 sm:border rounded-none sm:rounded-xl shadow-none sm:shadow-sm -mx-2 sm:mx-0 border-violet-100 dark:border-slate-800 overflow-hidden mb-6">
            <CardHeader className="px-3 sm:px-6 bg-gradient-to-r from-violet-500/10 to-purple-500/10 border-b border-violet-100/50">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-violet-500 to-purple-500 flex items-center justify-center shadow-md shadow-violet-500/20">
                  <Clapperboard className="h-5 w-5 text-white" />
                </div>
                <div>
                  <CardTitle className="text-sm font-black uppercase tracking-tight">Mes Salles de Cinéma</CardTitle>
                  <CardDescription className="text-xs font-normal">Définissez vos cinémas préférés pour les retrouver dans Khrouj.</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-5 pb-6">
              <div className="flex gap-2 mb-4">
                <Input
                  placeholder="Nom de la salle (ex: Pathé Lac, Le Colisée...)"
                  value={newCinemaName}
                  onChange={(e) => setNewCinemaName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleAddCinema(); }}
                  className="flex-1"
                />
                <Button
                  onClick={handleAddCinema}
                  disabled={!newCinemaName.trim() || isSavingCinema}
                  className="bg-violet-600 hover:bg-violet-700 text-white shrink-0"
                >
                  {isSavingCinema ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                </Button>
              </div>

              {getPlacesForZoneAndCategory(GLOBAL_CINEMA_ZONE, "cinemas").length === 0 ? (
                <div className="flex flex-col items-center justify-center py-6 text-center border border-dashed border-violet-200 dark:border-slate-700 rounded-xl bg-violet-50/20 dark:bg-slate-900/20">
                  <Film className="h-8 w-8 text-violet-200 dark:text-violet-900 mb-2" />
                  <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Aucune salle définie</p>
                  <p className="text-[10px] text-muted-foreground mt-1">Ajoutez une salle ci-dessus pour l'utiliser dans Khrouj.</p>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {getPlacesForZoneAndCategory(GLOBAL_CINEMA_ZONE, "cinemas").sort().map((theater, idx) => (
                    <TypedBadge key={idx} variant="secondary" className="pl-3 pr-1 gap-2 py-1.5 h-auto text-xs bg-white dark:bg-slate-800 border-violet-200 dark:border-violet-900 text-violet-700 dark:text-violet-300">
                      {theater}
                      <button
                        onClick={() => handleDeleteCinema(theater)}
                        className="hover:text-red-600 rounded-full hover:bg-red-50 dark:hover:bg-red-950/30 p-1 transition-colors"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </TypedBadge>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* ── Mes Règles Culinaires ── */}
          <Card className="border-x-0 sm:border rounded-none sm:rounded-xl shadow-none sm:shadow-sm -mx-2 sm:mx-0 border-orange-100 dark:border-slate-800 overflow-hidden">
            <Accordion type="single" collapsible className="w-full">
              <AccordionItem value="rules" className="border-none">
                <AccordionTrigger className="hover:no-underline px-3 sm:px-6 py-4 bg-gradient-to-r from-orange-500/10 to-amber-500/10 border-b border-orange-100/50 dark:border-slate-800/50 outline-none">
                  <div className="flex items-center gap-3 text-left w-full">
                    <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center shadow-md shadow-orange-500/20 shrink-0">
                      <ChefHat className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <div className="text-sm font-black uppercase tracking-tight text-slate-800 dark:text-slate-100">
                        Mes Règles Culinaires
                      </div>
                      <div className="text-xs mt-0.5 text-muted-foreground font-normal">
                        Attribuez un plat à une cuisine — prioritaire sur la détection automatique du Passeport.
                      </div>
                    </div>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="px-6 pt-5 pb-6">
                  {/* Add rule form */}
                  <div className="flex flex-col sm:flex-row gap-2 mb-4">
                    <Input
                      id="dish-keyword-input"
                      placeholder="Mot-clé plat (ex: osban, harissa, mloukhia)"
                      value={newDishKeyword}
                      onChange={(e) => setNewDishKeyword(e.target.value)}
                      className="flex-1"
                      onKeyDown={(e) => { if (e.key === 'Enter') handleAddDishRule(); }}
                    />
                    <Select value={newDishCuisine} onValueChange={setNewDishCuisine}>
                      <SelectTrigger className="w-full sm:w-44" id="dish-cuisine-select">
                        <SelectValue placeholder="Cuisine..." />
                      </SelectTrigger>
                      <SelectContent>
                        {allCustomCuisines.map(c => (
                          <SelectItem key={c} value={c}>{c}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      id="add-dish-rule-btn"
                      onClick={handleAddDishRule}
                      disabled={!newDishKeyword.trim() || !newDishCuisine || isSavingDishRule}
                      className="bg-orange-500 hover:bg-orange-600 text-white shrink-0"
                    >
                      {isSavingDishRule
                        ? <Loader2 className="h-4 w-4 animate-spin" />
                        : <Plus className="h-4 w-4" />}
                    </Button>
                  </div>

                  {/* Existing rules */}
                  {Object.keys(userProfile?.customDishRules || {}).length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-6 text-center border border-dashed border-orange-200 dark:border-slate-700 rounded-xl bg-orange-50/20 dark:bg-slate-900/20">
                      <Flame className="h-8 w-8 text-orange-200 dark:text-orange-900 mb-2" />
                      <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Aucune règle définie</p>
                      <p className="text-[10px] text-muted-foreground mt-1">
                        Ajoutez un mot-clé ci-dessus pour forcer la classification d'un plat.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                        {Object.keys(userProfile?.customDishRules || {}).length} règle(s) active(s)
                      </p>
                      <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-100 dark:border-slate-800 overflow-hidden">
                        {Object.entries(userProfile?.customDishRules || {}).map(([keyword, cuisine]) => (
                          <div
                            key={keyword}
                            className="flex items-center justify-between px-4 py-3 bg-white dark:bg-slate-900 hover:bg-orange-50/30 dark:hover:bg-slate-800/30 transition-colors"
                          >
                            <div className="flex items-center gap-3">
                              <div className="h-7 w-7 rounded-lg bg-orange-100 dark:bg-orange-950/30 flex items-center justify-center shrink-0">
                                <UtensilsCrossed className="h-3.5 w-3.5 text-orange-600" />
                              </div>
                              <div>
                                <p className="text-sm font-black text-slate-800 dark:text-slate-100 tracking-tight">{keyword}</p>
                                <p className="text-[10px] font-bold text-orange-600 uppercase tracking-widest">→ {cuisine as string}</p>
                              </div>
                            </div>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20"
                              onClick={() => handleDeleteDishRule(keyword)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </Card>

        </div>
      )}

      {/* Modal de remplacement de lieu */}
      <Dialog open={!!replacingPlace} onOpenChange={(open) => !open && setReplacingPlace(null)}>
        <DialogContent className="w-[calc(100vw-1rem)] sm:w-full max-w-[calc(100vw-1rem)] sm:max-w-[480px] p-4 sm:p-6 rounded-2xl sm:rounded-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ArrowRightLeft className="h-5 w-5 text-amber-500" />
              Déclarer fermé & Remplacer
            </DialogTitle>
            <DialogDescription>
              Le lieu <strong className="text-foreground font-semibold">« {replacingPlace?.placeName} »</strong> sera marqué comme fermé et ne sera plus proposé dans le Décisionnaire Khrouj.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-3">
            <div className="space-y-1.5">
              <Label htmlFor="newPlaceName" className="text-xs font-semibold">
                Nom du nouveau lieu remplaçant <span className="text-red-500">*</span>
              </Label>
              <Input
                id="newPlaceName"
                placeholder="Ex: Manga Coffee, Smash Burger..."
                value={replacementNewName}
                onChange={(e) => setReplacementNewName(e.target.value)}
                className="h-9"
                autoFocus
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="replacementSpecialties" className="text-xs font-semibold">
                Plats / Spécialités du nouveau lieu (séparés par des virgules)
              </Label>
              <Input
                id="replacementSpecialties"
                placeholder="Ex: Bubble tea, Ramen, Cheesecake..."
                value={replacementSpecialties}
                onChange={(e) => setReplacementSpecialties(e.target.value)}
                className="h-9"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="replacementReason" className="text-xs font-semibold text-muted-foreground">
                Note ou motif (optionnel)
              </Label>
              <Input
                id="replacementReason"
                placeholder="Ex: Rachat de fonds de commerce en 2026"
                value={replacementReason}
                onChange={(e) => setReplacementReason(e.target.value)}
                className="h-9"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-2 flex-col-reverse sm:flex-row mt-2">
            <Button
              variant="outline"
              onClick={() => setReplacingPlace(null)}
              disabled={isSubmittingReplacement}
              className="w-full sm:w-auto"
            >
              Annuler
            </Button>
            <Button
              onClick={handleCloseAndReplacePlace}
              disabled={!replacementNewName.trim() || isSubmittingReplacement}
              className="bg-amber-600 hover:bg-amber-700 text-white w-full sm:w-auto"
            >
              {isSubmittingReplacement ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Enregistrement...
                </>
              ) : (
                'Confirmer le remplacement'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de confirmation de suppression de zone */}
      <Dialog open={!!zoneToDelete} onOpenChange={(open) => !open && !isDeletingZone && setZoneToDelete(null)}>
        <DialogContent className="w-[calc(100vw-1rem)] sm:w-full max-w-[calc(100vw-1rem)] sm:max-w-[480px] p-4 sm:p-6 rounded-2xl sm:rounded-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center gap-3 mb-1">
              <div className="h-10 w-10 rounded-full bg-red-100 dark:bg-red-950/50 flex items-center justify-center shrink-0">
                <AlertCircle className="h-6 w-6 text-red-600 dark:text-red-400" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold text-red-600 dark:text-red-400">
                  Supprimer la zone « {zoneToDelete} » ?
                </DialogTitle>
                <DialogDescription className="text-xs mt-0.5">
                  Cette action est irréversible et supprimera la zone ainsi que tous ses établissements.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {(() => {
            const targetZoneData = placesDatabase?.zones.find((z: ZoneData) => z.zone === zoneToDelete);
            let totalPlacesCount = 0;
            if (targetZoneData) {
              Object.values(targetZoneData.categories).forEach((arr: any) => {
                if (Array.isArray(arr)) totalPlacesCount += arr.length;
              });
            }
            const closedCount = Object.keys(targetZoneData?.closedPlaces || {}).length;

            return (
              <div className="py-3 space-y-3">
                <div className="p-3.5 rounded-lg bg-red-50/70 dark:bg-red-950/20 border border-red-200 dark:border-red-900/40 text-xs text-red-900 dark:text-red-200 space-y-1.5">
                  <p className="font-semibold flex items-center gap-1.5">
                    ⚠️ Avertissement important :
                  </p>
                  <p>
                    Vous êtes sur le point de supprimer définitivement la zone <strong className="font-bold">« {zoneToDelete} »</strong>.
                  </p>
                  <ul className="list-disc list-inside space-y-1 text-[11px] pt-1 text-red-800 dark:text-red-300">
                    <li><strong className="font-bold">{totalPlacesCount}</strong> lieu(x) actif(s) seront supprimés</li>
                    {closedCount > 0 && (
                      <li><strong className="font-bold">{closedCount}</strong> archive(s) de lieu(x) fermé(s) seront effacée(s)</li>
                    )}
                    <li>Tous les plats et spécialités associés à cette zone seront détruits</li>
                    <li>Le Décisionnaire Khrouj ne proposera plus cette zone</li>
                  </ul>
                </div>
                <p className="text-xs text-muted-foreground text-center">
                  Voulez-vous vraiment continuer et supprimer cette zone ?
                </p>
              </div>
            );
          })()}

          <DialogFooter className="gap-2 sm:gap-2 flex-col-reverse sm:flex-row mt-2">
            <Button
              variant="outline"
              onClick={() => setZoneToDelete(null)}
              disabled={isDeletingZone}
              className="w-full sm:w-auto"
            >
              Annuler
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteZone}
              disabled={isDeletingZone}
              className="bg-red-600 hover:bg-red-700 text-white gap-1.5 w-full sm:w-auto"
            >
              {isDeletingZone ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Suppression...
                </>
              ) : (
                <>
                  <Trash2 className="h-4 w-4" />
                  Supprimer définitivement la zone
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal d'avertissement de doublon / lieu similaire existant */}
      <Dialog open={!!duplicateWarning} onOpenChange={(open) => !open && handleCancelDuplicateAdd()}>
        <DialogContent className="w-[calc(100vw-1rem)] sm:w-full max-w-[calc(100vw-1rem)] sm:max-w-[480px] p-4 sm:p-6 rounded-2xl sm:rounded-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center gap-3 mb-1">
              <div className="h-10 w-10 rounded-full bg-amber-100 dark:bg-amber-950/50 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold text-amber-700 dark:text-amber-400">
                  Lieu similaire déjà présent dans cette zone
                </DialogTitle>
                <DialogDescription className="text-xs mt-0.5">
                  Zone concernée : <strong className="text-foreground">{duplicateWarning?.pendingAdd.zone}</strong>
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {duplicateWarning && (
            <div className="py-2 space-y-3">
              <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 text-xs space-y-2.5">
                <p className="text-muted-foreground">
                  Un établissement portant un nom presque identique existe déjà dans cette zone :
                </p>

                <div className="grid grid-cols-1 gap-2 pt-1">
                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-amber-200/80 dark:border-amber-900/50">
                    <div className="flex flex-col">
                      <span className="text-[10px] uppercase font-bold text-muted-foreground">Lieu existant</span>
                      <span className="text-sm font-bold text-slate-800 dark:text-slate-100">
                        {duplicateWarning.match.existingName}
                      </span>
                    </div>
                    <TypedBadge variant="secondary" className="text-xs bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200 border-none">
                      {duplicateWarning.match.categoryDisplayName}
                    </TypedBadge>
                  </div>

                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-900/40">
                    <div className="flex flex-col">
                      <span className="text-[10px] uppercase font-bold text-muted-foreground">Nouveau lieu que vous ajoutez</span>
                      <span className="text-sm font-bold text-blue-700 dark:text-blue-300">
                        {duplicateWarning.pendingAdd.placeName}
                      </span>
                    </div>
                    <TypedBadge variant="outline" className="text-xs border-blue-200 text-blue-600">
                      {getCategoryDisplayName(duplicateWarning.pendingAdd.category)}
                    </TypedBadge>
                  </div>
                </div>

                <div className="text-[11px] text-amber-800 dark:text-amber-300 flex items-center gap-1.5 pt-1">
                  <span className="font-semibold">Détection :</span> {duplicateWarning.match.reason}
                  {!duplicateWarning.match.isSameCategory && (
                    <span className="italic">
                      (déjà présent dans une autre catégorie de la même zone)
                    </span>
                  )}
                </div>
              </div>

              <p className="text-xs text-muted-foreground text-center">
                Voulez-vous quand même valider et ajouter ce lieu ou annuler ?
              </p>
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-2 flex-col-reverse sm:flex-row mt-2">
            <Button
              variant="outline"
              onClick={handleCancelDuplicateAdd}
              className="w-full sm:w-auto"
            >
              Annuler
            </Button>
            <Button
              onClick={handleConfirmDuplicateAdd}
              className="bg-amber-600 hover:bg-amber-700 text-white font-medium gap-1.5 w-full sm:w-auto"
            >
              Valider et ajouter quand même
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialogue Configuration Clés de Recherche (Serper & Groq) */}
      <Dialog open={showGroqKeyModal} onOpenChange={setShowGroqKeyModal}>
        <DialogContent className="w-[calc(100vw-1rem)] sm:w-full max-w-[calc(100vw-1rem)] sm:max-w-md p-4 sm:p-6 rounded-2xl sm:rounded-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold">
              <Key className="h-4 w-4 text-amber-600" />
              Recherche de Lieux : Configuration API
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground pt-1">
              Pour rechercher de <strong>vrais établissements Google Maps</strong> sans aucune hallucination, nous utilisons l'API Google Maps Serper.dev.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Option 1: Serper.dev (Recommandé) */}
            <div className="space-y-1.5 p-3 rounded-lg bg-emerald-500/10 border border-emerald-300/50 dark:border-emerald-800/40">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                  Clé Serper.dev (Google Maps Réel) ⭐
                </Label>
                <span className="text-[10px] bg-emerald-200 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 px-1.5 py-0.5 rounded font-semibold">
                  0% hallucination
                </span>
              </div>
              <Input
                type="password"
                placeholder="Collez votre clé Serper ici..."
                value={serperKeyInput}
                onChange={(e) => setSerperKeyInput(e.target.value)}
                className="font-mono text-xs bg-white dark:bg-slate-900"
              />
              <p className="text-[11px] text-muted-foreground pt-1">
                ⚡ <strong>2 500 requêtes gratuites (sans carte bancaire)</strong> :<br />
                1. Connectez-vous sur <a href="https://serper.dev" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline font-semibold">serper.dev ↗</a> avec Google<br />
                2. Copiez votre clé sur le tableau de bord et collez-la ci-dessus.
              </p>
            </div>

            {/* Option 2: Groq (Fallback) */}
            <div className="space-y-1.5 p-3 rounded-lg bg-slate-500/5 border border-slate-200 dark:border-slate-800">
              <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Clé API Groq (Fallback IA optionnel)
              </Label>
              <Input
                type="password"
                placeholder="gsk_..."
                value={groqKeyInput}
                onChange={(e) => setGroqKeyInput(e.target.value)}
                className="font-mono text-xs bg-white dark:bg-slate-900"
              />
              <p className="text-[11px] text-muted-foreground">
                Gratuit sur <a href="https://console.groq.com/keys" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline">console.groq.com/keys ↗</a>.
              </p>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-2 flex-col-reverse sm:flex-row mt-2">
            <Button variant="outline" onClick={() => setShowGroqKeyModal(false)} className="w-full sm:w-auto">
              Annuler
            </Button>
            <Button
              onClick={handleSaveApiKeys}
              className="bg-amber-600 hover:bg-amber-700 text-white font-medium w-full sm:w-auto"
              disabled={!serperKeyInput.trim() && !groqKeyInput.trim()}
            >
              Enregistrer et Lancer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
}
