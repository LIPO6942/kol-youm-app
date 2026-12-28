'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import React from 'react';
import {
  Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger,
} from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Film, Trash2, Eye, Loader2, Star, ExternalLink, Search, Grid3X3, List, X, Calendar, Plus, Check, ChevronDown, Ticket, Clapperboard, Video, Disc, Tv, Swords, Layers, Edit2, MoreHorizontal, Dices } from "lucide-react";
import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/hooks/use-toast';
import { moveItemFromWatchlistToSeen, clearUserMovieList, removeMovieFromList, addSeenMovieWithDate, addSeenSeriesWithDate, addItemToWatchlist, getStoredMovieRanking, getStoredSeriesRanking, MonthlyMovieRanking, isTestMovieTitle, backfillMoviePosters, MovieCategory, updateMovieCategory, MovieCollectionInfo, updateMovieViewingDate, MOVIE_CATEGORY_CONFIG, normalizeWatchlistSourceKey } from '@/lib/firebase/firestore';
import { storeUserInDb } from '@/lib/indexeddb';
import { Checkbox } from '@/components/ui/checkbox';
import { MovieDuelModal } from '@/components/tfarrej/MovieDuelModal';
import { CinematicDnaModal } from '@/components/tfarrej/CinematicDnaModal';
import { MovieCategoryPicker, CategoryBadge, CategorySelectModal } from '@/components/tfarrej/movie-category-picker';
import { SagaDetailModal } from '@/components/tfarrej/SagaDetailModal';
import { ManageSagaDialog } from '@/components/tfarrej/ManageSagaDialog';
import { guessMovieCategory } from '@/lib/movie-category-utils';
import { checkMovieReunionsAfterSeen } from '@/lib/tfarrej/movie-credits-client';
import { formatCountryCode, getCountryFullName } from '@/lib/country-code-utils';
import type { DuelMovieItem } from '@/lib/movie-duel-engine';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import Image from 'next/image';
import { cn } from '@/lib/utils';

// Default Poster Styles
const DEFAULT_POSTERS = [
  { id: 'icon-popcorn', name: 'Popcorn', className: 'bg-red-600', icon: Tv }, // Using Tv as fallback for Popcorn/Screen
  { id: 'icon-ticket', name: 'Ticket', className: 'bg-blue-600', icon: Ticket },
  { id: 'icon-clapper', name: 'Clapper', className: 'bg-emerald-600', icon: Clapperboard },
  { id: 'icon-camera', name: 'Camera', className: 'bg-purple-600', icon: Video },
  { id: 'icon-reel', name: 'Reel', className: 'bg-yellow-500', icon: Disc },
  { id: 'icon-star', name: 'Star', className: 'bg-slate-700', icon: Star },
];

interface MovieDetails {
  title: string;
  rating?: number;
  wikipediaUrl?: string;
  tmdbId?: number;
  tmdbUrl?: string;
  year?: number;
  country?: string;
  posterUrl?: string;
  viewedAt?: number;
  collection?: MovieCollectionInfo | null;
  genres?: string[];
  synopsis?: string;
}

interface SearchResult {
  id: number;
  title: string;
  originalTitle: string;
  year: number | null;
  rating: number;
  posterUrl: string | null;
  country?: string | null;
  genres?: string[];
  synopsis?: string;
  category?: MovieCategory;
}

interface MovieListSheetProps {
  trigger: React.ReactNode;
  title: string;
  description: string;
  listType: 'moviesToWatch' | 'seenMovieTitles' | 'seriesToWatch' | 'seenSeriesTitles';
  type?: 'movie' | 'tv';
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

// Add Movie Dialog Component
function AddMovieDialog({ onAdd, isOpen, onOpenChange, type = 'movie', mode = 'seen', initialMovie = null }: {
  onAdd: (movie: SearchResult, viewedAt: Date, category?: MovieCategory) => Promise<void>;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  type?: 'movie' | 'tv';
  mode?: 'seen' | 'watchlist';
  initialMovie?: SearchResult | null;
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedMovie, setSelectedMovie] = useState<SearchResult | null>(null);
  const [viewedDate, setViewedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedCategory, setSelectedCategory] = useState<MovieCategory>('Drame');
  const [isAdding, setIsAdding] = useState(false);

  // Manual Mode State
  const [isManualMode, setIsManualMode] = useState(false);
  const [manualTitle, setManualTitle] = useState('');
  const [manualYear, setManualYear] = useState('');
  const [manualPosterVariant, setManualPosterVariant] = useState(DEFAULT_POSTERS[0].id);

  // Set initial movie if provided
  useEffect(() => {
    if (isOpen && initialMovie) {
      setSelectedMovie(initialMovie);
      if (initialMovie.title) {
        setSelectedCategory(initialMovie.category || guessMovieCategory(initialMovie.title, initialMovie.genres, initialMovie.synopsis));
      }
    }
  }, [isOpen, initialMovie]);

  // Auto-guess category when movie or title changes
  useEffect(() => {
    if (selectedMovie?.title) {
      setSelectedCategory(selectedMovie.category || guessMovieCategory(selectedMovie.title, selectedMovie.genres, selectedMovie.synopsis));
    } else if (manualTitle.trim()) {
      setSelectedCategory(guessMovieCategory(manualTitle));
    }
  }, [selectedMovie, manualTitle]);

  // Search TMDb
  const searchTMDb = useCallback(async (query: string) => {
    if (!query.trim() || query.length < 2) {
      setSearchResults([]);
      return;
    }

    console.log(`AddMovieDialog searching TMDb: type=${type}, query="${query}"`);
    setIsSearching(true);
    try {
      const response = await fetch(`/api/tmdb-search?q=${encodeURIComponent(query)}&type=${type}`);
      if (response.ok) {
        const data = await response.json();
        setSearchResults(data.results || []);
      }
    } catch (error) {
      console.error('Erreur recherche TMDb:', error);
    } finally {
      setIsSearching(false);
    }
  }, [type]);

  // Debounce search
  useEffect(() => {
    if (isManualMode) return;
    const timer = setTimeout(() => {
      if (searchQuery.length >= 2) {
        searchTMDb(searchQuery);
      } else {
        setSearchResults([]);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, searchTMDb, isManualMode]);

  // Ensure manual title is pre-filled when switching mode
  useEffect(() => {
    if (isManualMode && searchQuery && !manualTitle) {
      console.log('Auto-filling manual title with:', searchQuery);
      setManualTitle(searchQuery);
    }
  }, [isManualMode, searchQuery]);

  const handleAdd = async (e?: React.MouseEvent) => {
    // Prevent default just in case it's triggered inside a form somehow
    if (e) e.preventDefault();

    console.log('handleAdd clicked', { isManualMode, manualTitle, manualYear, selectedMovie });

    if (isManualMode) {
      if (!manualTitle.trim()) {
        console.warn('Manual title empty');
        return;
      }

      setIsAdding(true);
      try {
        console.log('Processing manual add...');
        const yearInt = manualYear ? parseInt(manualYear, 10) : null;
        const pseudoMovie: SearchResult = {
          id: -Date.now(), // Negative ID to avoid collision
          title: manualTitle,
          originalTitle: manualTitle,
          year: !isNaN(yearInt!) ? yearInt : null, // Handle NaN if parseInt fails
          rating: 0,
          posterUrl: `default:${manualPosterVariant}`
        };

        console.log('Calling onAdd with', pseudoMovie, selectedCategory);
        await onAdd(pseudoMovie, new Date(viewedDate), selectedCategory);
        console.log('onAdd completed');
        resetAndClose();
      } catch (err) {
        console.error('Error in handleAdd (manual):', err);
      } finally {
        setIsAdding(false);
      }
    } else {
      if (!selectedMovie) return;
      setIsAdding(true);
      try {
        await onAdd(selectedMovie, new Date(viewedDate), selectedCategory);
        resetAndClose();
      } catch (err) {
        console.error('Error in handleAdd (search):', err);
      } finally {
        setIsAdding(false);
      }
    }
  };

  const resetAndClose = () => {
    setSearchQuery('');
    setSearchResults([]);
    setSelectedMovie(null);
    setIsManualMode(false);
    setManualTitle('');
    setManualYear('');
    setManualPosterVariant(DEFAULT_POSTERS[0].id);
    setViewedDate(new Date().toISOString().split('T')[0]);
    onOpenChange(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) resetAndClose(); else onOpenChange(open); }}>
      <DialogContent className="sm:max-w-[520px] max-h-[90vh] sm:max-h-[85vh] overflow-hidden flex flex-col rounded-2xl shadow-xl border border-border bg-card text-card-foreground">
        <DialogHeader className="shrink-0 pb-1">
          <DialogTitle className="flex items-center gap-2">
            <Plus className="h-5 w-5" />
            {isManualMode
              ? 'Ajout manuel'
              : mode === 'watchlist'
                ? `Ajouter à voir (${type === 'movie' ? 'film' : 'série'})`
                : `Ajouter ${type === 'movie' ? 'un film' : 'une série'} vu${type === 'tv' ? 'e' : ''}`}
          </DialogTitle>
          <DialogDescription>
            {isManualMode
              ? `Entrez les détails ${type === 'movie' ? 'du film' : 'de la série'} manuellement.`
              : mode === 'watchlist'
                ? `Recherchez ${type === 'movie' ? 'un film' : 'une série'} à mettre de côté.`
                : `Recherchez ${type === 'movie' ? 'un film' : 'une série'} et indiquez quand vous l'avez vu${type === 'tv' ? 'e' : ''}.`}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto min-h-0 pr-1 sm:pr-1.5 flex flex-col gap-4">
          {!isManualMode ? (
            <>
              {/* Search Input */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder={`Rechercher ${type === 'movie' ? 'un film' : 'une série'} (FR/EN)...`}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                  autoFocus
                />
              </div>

              {/* Search Results */}
              {(isSearching || searchResults.length > 0) && (
                <ScrollArea className="flex-1 h-[400px] border rounded-lg p-2 bg-muted/20">
                  {isSearching ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 pb-4">
                      {searchResults.map(movie => (
                        <button
                          key={movie.id}
                          onClick={(e: React.MouseEvent) => {
                            e.preventDefault();
                            setSelectedMovie(movie);
                          }}
                          className={`relative rounded-lg overflow-hidden aspect-[2/3] transition-all text-left ${selectedMovie?.id === movie.id
                            ? 'ring-2 ring-primary ring-offset-2'
                            : 'hover:ring-2 hover:ring-muted-foreground'
                            }`}
                        >
                          {movie.posterUrl ? (
                            <Image
                              src={movie.posterUrl}
                              alt={movie.title}
                              fill
                              className="object-cover"
                              sizes="80px"
                            />
                          ) : (
                            <div className="w-full h-full bg-muted flex items-center justify-center">
                              {type === 'movie' ? <Film className="h-6 w-6 text-muted-foreground" /> : <Tv className="h-6 w-6 text-muted-foreground" />}
                            </div>
                          )}
                          {selectedMovie?.id === movie.id && (
                            <div className="absolute inset-0 bg-primary/20 flex items-center justify-center">
                              <Check className="h-8 w-8 text-primary" />
                            </div>
                          )}
                          <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-1">
                            <p className="text-[9px] text-white line-clamp-2 leading-tight">{movie.title}</p>
                            {movie.year && <p className="text-[8px] text-white/70">{movie.year}</p>}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </ScrollArea>
              )}

              {/* Selected Movie */}
              {selectedMovie && (
                <div className="space-y-3 p-3 bg-muted/50 rounded-lg flex-shrink-0">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-18 rounded overflow-hidden flex-shrink-0 relative">
                      {selectedMovie.posterUrl ? (
                        <Image
                          src={selectedMovie.posterUrl}
                          alt={selectedMovie.title}
                          width={48}
                          height={72}
                          className="object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-muted flex items-center justify-center">
                          {type === 'movie' ? <Film className="h-5 w-5" /> : <Tv className="h-5 w-5" />}
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{selectedMovie.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {selectedMovie.year && `${selectedMovie.year} • `}
                        {selectedMovie.rating > 0 && `⭐ ${selectedMovie.rating}/10`}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Manual Entry Toggle Link */}
              <div className="text-center pt-2 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setManualTitle(searchQuery);
                    setIsManualMode(true);
                  }}
                  className="text-xs text-muted-foreground hover:text-primary underline"
                >
                  {type === 'movie' ? 'Film' : 'Série'} introuvable ? Ajouter "{searchQuery || (type === 'movie' ? 'ce film' : 'cette série')}" {mode === 'watchlist' ? 'à voir' : ''} manuellement
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="manualTitle">Titre {type === 'movie' ? 'du film' : 'de la série'}</Label>
                <Input
                  id="manualTitle"
                  placeholder={`Titre ${type === 'movie' ? 'du film' : 'de la série'}`}
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                  autoFocus
                />
              </div>

              <div className="space-y-2">
                <Label>Style de l'affiche</Label>
                <div className="grid grid-cols-6 gap-2">
                  {DEFAULT_POSTERS.map((poster) => {
                    const Icon = poster.icon;
                    return (
                      <button
                        key={poster.id}
                        onClick={() => setManualPosterVariant(poster.id)}
                        className={`h-12 w-full rounded-md ${poster.className} relative border-2 transition-all flex items-center justify-center ${manualPosterVariant === poster.id ? 'border-primary ring-2 ring-primary ring-offset-1' : 'border-transparent hover:scale-105'
                          }`}
                        title={poster.name}
                      >
                        <Icon className="h-5 w-5 text-white/90" />
                        {manualPosterVariant === poster.id && (
                          <div className="absolute -top-2 -right-2 bg-primary rounded-full p-0.5">
                            <Check className="h-3 w-3 text-white" />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="manualYear">Année de sortie (optionnel)</Label>
                <Input
                  id="manualYear"
                  type="number"
                  placeholder="Ex: 2024"
                  value={manualYear}
                  onChange={(e) => setManualYear(e.target.value)}
                />
              </div>
            </div>
          )}

          {/* Category Picker (Only for movie seen mode) */}
          {(selectedMovie || isManualMode) && mode === 'seen' && type === 'movie' && (
            <div className="p-3 sm:p-3.5 rounded-2xl bg-muted/40 border border-border/80 space-y-2.5">
              <Label className="text-xs font-bold flex items-center justify-between text-foreground">
                <span className="flex items-center gap-1.5">
                  <span className="text-sm">🏷️</span>
                  <span>Catégorie du film :</span>
                </span>
                <span className="text-[11px] text-muted-foreground font-normal">Pour le classement par genre</span>
              </Label>
              <MovieCategoryPicker
                selectedCategory={selectedCategory}
                onSelectCategory={setSelectedCategory}
                variant="pills"
                size="sm"
              />
            </div>
          )}

          {/* Date Picker (Common - Only for seen mode) */}
          {(selectedMovie || isManualMode) && mode === 'seen' && (
            <div className="space-y-2">
              <Label htmlFor="viewedDate">Vu le :</Label>
              <Input
                id="viewedDate"
                type="date"
                value={viewedDate}
                onChange={(e) => setViewedDate(e.target.value)}
                max={new Date().toISOString().split('T')[0]}
              />
            </div>
          )}
        </div>

        <DialogFooter className="shrink-0 pt-3 border-t border-border gap-2 sm:gap-0 mt-2 bg-card/95 backdrop-blur-xs">
          <Button variant="outline" onClick={isManualMode ? () => setIsManualMode(false) : resetAndClose}>
            {isManualMode ? 'Retour' : 'Annuler'}
          </Button>
          <Button
            onClick={handleAdd}
            disabled={(!isManualMode && !selectedMovie) || (isManualMode && !manualTitle.trim()) || isAdding}
          >
            {isAdding ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
            Ajouter
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Helper partagé pour extraire l'horodatage le plus précis pour un film ou une série
export function resolveMovieViewTimestamp(
  movieTitle: string,
  options: {
    localViewedDates?: Record<string, number | null>;
    seenMoviesData?: any[];
    movieDetails?: Record<string, MovieDetails>;
    userProfile?: any;
    isSeries?: boolean;
  }
): number {
  const cleanStr = (s?: any) => String(s || '').toLowerCase().trim().replace(/['’`]/g, "'");
  const norm = cleanStr(movieTitle);
  const origNorm = (movieTitle || '').toLowerCase().trim();

  // 1. Date locale modifiée récemment dans la boîte de dialogue
  if (options.localViewedDates) {
    const localDate = options.localViewedDates[norm] ?? options.localViewedDates[origNorm];
    if (localDate !== undefined) {
      return localDate || 0;
    }
  }

  // 2. Métadonnées dans seenMoviesData / seenSeriesData
  const seenData = options.seenMoviesData?.find((m: any) => cleanStr(m?.title) === norm || m?.title?.toLowerCase()?.trim() === origNorm);
  if (seenData?.viewedAt) {
    return seenData.viewedAt;
  }

  // 3. MovieDetails
  const details = options.movieDetails?.[movieTitle] || (options.movieDetails && Object.entries(options.movieDetails).find(([k]) => cleanStr(k) === norm)?.[1]);
  if (details?.viewedAt) {
    return details.viewedAt;
  }

  // 4. Visites au Cinéma (Khrouj)
  const cinemaVisit = options.userProfile?.visits?.find((v: any) => v.category === 'Cinéma' && (cleanStr(v.orderedItem) === norm || v.orderedItem?.toLowerCase()?.trim() === origNorm));
  if (cinemaVisit?.date) {
    const visitTs = new Date(cinemaVisit.date).getTime();
    if (!isNaN(visitTs)) return visitTs;
  }

  // 5. Repli sur addedAt UNIQUEMENT si c'est une date ancienne (pas Date.now() d'aujourd'hui)
  if (seenData?.addedAt) {
    const TWO_DAYS = 48 * 60 * 60 * 1000;
    const isRecentAddedAt = (Date.now() - seenData.addedAt) < TWO_DAYS;
    if (!isRecentAddedAt) return seenData.addedAt;
  }

  // 6. Historique seenMovieHistory
  const historyItem = ((options.userProfile as any)?.seenMovieHistory || []).find((h: any) => cleanStr(h?.title) === norm || h?.title?.toLowerCase()?.trim() === origNorm);
  if (historyItem?.addedAt) {
    return historyItem.addedAt;
  }

  // 7. Classements mensuels (profil Firestore et localStorage)
  const isSeries = !!options.isSeries;
  const rankings = isSeries ? (options.userProfile?.seriesRankings || {}) : (options.userProfile?.movieRankings || {});
  let foundTime: number | undefined;

  for (const [mKey, r] of Object.entries(rankings as Record<string, any>)) {
    if (!r) continue;
    const match = (r.rankedTitles || []).some((t: string) => cleanStr(t) === norm)
      || (r.initialRankedTitles || []).some((t: string) => cleanStr(t) === norm)
      || (r.newlyAddedTitles || []).some((t: string) => cleanStr(t) === norm);
    if (match) {
      if (Array.isArray(r.duelHistory)) {
        const duel = r.duelHistory.find((d: any) => cleanStr(d?.winner) === norm || cleanStr(d?.loser) === norm);
        if (duel && typeof (duel.timestamp || duel.date) === 'number') {
          foundTime = duel.timestamp || duel.date;
          break;
        }
      }
      if (r.updatedAt || r.publishedAt) {
        foundTime = r.updatedAt || r.publishedAt;
        break;
      }
      const [yStr, mStr] = mKey.split('-');
      const y = parseInt(yStr, 10);
      const m = parseInt(mStr, 10) - 1;
      if (!isNaN(y) && !isNaN(m)) {
        foundTime = new Date(y, m, 15).getTime();
        break;
      }
    }
  }

  if (!foundTime && typeof window !== 'undefined') {
    try {
      const lsKey = isSeries ? 'kolyoum_series_rankings' : 'kolyoum_movie_rankings';
      const lsAll = localStorage.getItem(lsKey);
      if (lsAll) {
        const parsed = JSON.parse(lsAll);
        for (const [mKey, r] of Object.entries(parsed as Record<string, any>)) {
          if (!r) continue;
          const match = (r.rankedTitles || []).some((t: string) => cleanStr(t) === norm);
          if (match) {
            if (r.updatedAt || r.publishedAt) {
              foundTime = r.updatedAt || r.publishedAt;
              break;
            }
            const [yStr, mStr] = mKey.split('-');
            const y = parseInt(yStr, 10);
            const m = parseInt(mStr, 10) - 1;
            if (!isNaN(y) && !isNaN(m)) {
              foundTime = new Date(y, m, 15).getTime();
              break;
            }
          }
        }
      }
    } catch { }
  }

  if (foundTime) return foundTime;

  // 8. Repli sur l'année de sortie TMDb
  if (details?.year) {
    return new Date(details.year, 0, 1).getTime();
  }
  if (seenData?.year) {
    return new Date(seenData.year, 0, 1).getTime();
  }

  return 0;
}

// Composant séparé pour le contenu du Sheet
function MovieListContent({
  listType,
  onMarkAsWatched,
  onRemove,
  isUpdating,
  onAddManual,
  movieDetails,
  isLoadingDetails,
  type = 'movie',
  removedTitles,
}: {
  listType: 'moviesToWatch' | 'seenMovieTitles' | 'seriesToWatch' | 'seenSeriesTitles';
  onMarkAsWatched: (movieTitle: string) => Promise<void>;
  onRemove: (movieTitle: string) => Promise<void>;
  isUpdating: boolean;
  onAddManual: (movie?: SearchResult) => void;
  type?: 'movie' | 'tv';
  movieDetails: Record<string, MovieDetails>;
  isLoadingDetails: boolean;
  removedTitles?: Set<string>;
}) {
  const { user, userProfile } = useAuth();
  const { toast } = useToast();

  // Constants
  const TWO_YEARS_MS = 2 * 365 * 24 * 60 * 60 * 1000; // ~2 years in milliseconds

  // State for search, filter, and view mode
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [showOldMovies, setShowOldMovies] = useState(false);
  const [isDuelModalOpen, setIsDuelModalOpen] = useState(false);
  const [isDnaModalOpen, setIsDnaModalOpen] = useState(false);
  const [editingCategoryMovie, setEditingCategoryMovie] = useState<{ title: string; category?: MovieCategory } | null>(null);
  const [selectedSaga, setSelectedSaga] = useState<{ id: string; name: string; isCustom?: boolean; posterUrl?: string } | null>(null);
  const [manageSagaMovie, setManageSagaMovie] = useState<{ title: string; posterUrl?: string } | null>(null);
  const [movieToDelete, setMovieToDelete] = useState<string | null>(null);
  const [activeMovieActions, setActiveMovieActions] = useState<string | null>(null);

  // State for editing viewing date
  const [editingDateMovie, setEditingDateMovie] = useState<{
    title: string;
    viewedAt?: number;
    watchedInCinema?: boolean;
  } | null>(null);
  const [editDateMode, setEditDateMode] = useState<'none' | 'year' | 'exact'>('exact');
  const [editExactDate, setEditExactDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [editApproxYear, setEditApproxYear] = useState<string>('');
  const [editWatchedInCinema, setEditWatchedInCinema] = useState<boolean>(false);
  const [isSavingDate, setIsSavingDate] = useState<boolean>(false);
  const [localViewedDates, setLocalViewedDates] = useState<Record<string, number | null>>({});
  const [localCategories, setLocalCategories] = useState<Record<string, MovieCategory>>({});
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('all');
  const [isRouletteOpen, setIsRouletteOpen] = useState(false);
  const [rouletteMovie, setRouletteMovie] = useState<string | null>(null);
  const [isRolling, setIsRolling] = useState(false);

  const openDateModal = useCallback((title: string, viewedAt?: number, watchedInCinema?: boolean) => {
    setEditingDateMovie({ title, viewedAt, watchedInCinema });
    setEditWatchedInCinema(!!watchedInCinema);
    if (viewedAt) {
      const d = new Date(viewedAt);
      if (d.getMonth() === 5 && d.getDate() === 15) {
        setEditDateMode('year');
        setEditApproxYear(String(d.getFullYear()));
        setEditExactDate(d.toISOString().split('T')[0]);
      } else {
        setEditDateMode('exact');
        setEditExactDate(d.toISOString().split('T')[0]);
        setEditApproxYear(String(d.getFullYear()));
      }
    } else {
      setEditDateMode('none');
      setEditExactDate(new Date().toISOString().split('T')[0]);
      setEditApproxYear(String(new Date().getFullYear()));
    }
  }, []);

  const handleSaveViewingDate = async () => {
    if (!editingDateMovie) return;
    const effectiveUid = user?.uid || userProfile?.uid || 'guest';
    setIsSavingDate(true);
    try {
      let finalTimestamp: number | null = null;
      if (editDateMode === 'year') {
        const y = parseInt(editApproxYear, 10);
        if (!isNaN(y) && y >= 1900 && y <= 2100) {
          finalTimestamp = new Date(y, 5, 15).getTime();
        }
      } else if (editDateMode === 'exact') {
        const parsed = new Date(editExactDate).getTime();
        if (!isNaN(parsed)) {
          finalTimestamp = parsed;
        }
      }

      const norm = editingDateMovie.title.toLowerCase().trim();
      const mediaType: 'movie' | 'tv' = (type === 'tv' || listType === 'seenSeriesTitles' || listType === 'seriesToWatch') ? 'tv' : 'movie';

      // 1. Mise à jour instantanée du state React local
      setLocalViewedDates(prev => ({
        ...prev,
        [norm]: finalTimestamp,
      }));

      // 2. Dispatch de l'événement pour màj immédiate dans use-auth
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('kolyoum_movie_date_updated', {
          detail: {
            title: editingDateMovie.title,
            viewedAt: finalTimestamp || undefined,
            watchedInCinema: editWatchedInCinema,
            mediaType,
          }
        }));
      }

      // 3. Sauvegarde locale dans IndexedDB et tâche de fond Firestore (non-bloquant)
      updateMovieViewingDate(
        effectiveUid,
        editingDateMovie.title,
        finalTimestamp,
        mediaType,
        editWatchedInCinema
      ).catch(e => {
        console.warn('Sauvegarde date en arrière-plan échouée (sera retenté au prochain sync):', e);
      });

      toast({
        title: "Date mise à jour",
        description: `La date de visionnage pour "${editingDateMovie.title}" a été enregistrée.`,
      });
      setEditingDateMovie(null);
    } catch (e) {
      console.error("Error saving viewing date:", e);
      toast({
        title: "Erreur",
        description: "Impossible d'enregistrer la date.",
        variant: "destructive",
      });
    } finally {
      setIsSavingDate(false);
    }
  };

  const getMovieSaga = useCallback((title: string, details?: MovieDetails, seenItem?: any): MovieCollectionInfo | null => {
    const norm = title.toLowerCase().trim();
    const sagaId = userProfile?.movieSagaLinks?.[norm];
    if (sagaId) {
      const custom = userProfile?.customSagas?.[sagaId];
      if (custom) {
        return { id: custom.id, name: custom.name, posterUrl: custom.posterUrl, isCustom: true };
      }
      const ranking = userProfile?.sagaRankings?.[sagaId];
      if (ranking) {
        return { id: ranking.sagaId, name: ranking.sagaName, isCustom: String(ranking.sagaId).startsWith('custom_') };
      }
    }
    if (seenItem?.collection) return seenItem.collection;
    if (details?.collection) return details.collection;
    return null;
  }, [userProfile?.movieSagaLinks, userProfile?.customSagas, userProfile?.sagaRankings]);


  const movieTitles = useMemo(() => {
    const cleanStr = (s?: any) => String(s || '').toLowerCase().trim().replace(/['’`]/g, "'");
    const raw = userProfile?.[listType];
    const rawTitles = (Array.isArray(raw) ? raw : []).filter((t: any) => typeof t === 'string' && !isTestMovieTitle(t));
    const rejectedSet = new Set([
      ...(listType === 'seenSeriesTitles' || listType === 'seriesToWatch'
        ? (userProfile?.rejectedSeriesTitles || [])
        : (userProfile?.rejectedMovieTitles || [])),
      ...Array.from(removedTitles || []),
    ].map((t: string) => cleanStr(t)));

    if (listType === 'seenMovieTitles') {
      const fromData = (Array.isArray(userProfile?.seenMoviesData) ? userProfile.seenMoviesData : [])
        .map(m => m?.title)
        .filter((t): t is string => typeof t === 'string' && !isTestMovieTitle(t) && !rejectedSet.has(cleanStr(t)));
      const cinemaVisits = (Array.isArray(userProfile?.visits) ? userProfile.visits : [])
        .filter(v => v && v.category === 'Cinéma' && v.orderedItem && typeof v.orderedItem === 'string' && !isTestMovieTitle(v.orderedItem) && !rejectedSet.has(cleanStr(v.orderedItem)))
        .map(v => v.orderedItem as string);

      const fromRankings: string[] = [];
      if (userProfile?.movieRankings && typeof userProfile.movieRankings === 'object') {
        Object.values(userProfile.movieRankings).forEach((r: any) => {
          if (Array.isArray(r?.rankedTitles)) {
            r.rankedTitles.forEach((t: any) => {
              if (typeof t === 'string' && t.trim() && !isTestMovieTitle(t) && !rejectedSet.has(cleanStr(t))) {
                fromRankings.push(t.trim());
              }
            });
          }
        });
      }
      if (typeof window !== 'undefined') {
        try {
          const allLS = localStorage.getItem('kolyoum_movie_rankings');
          if (allLS) {
            Object.values(JSON.parse(allLS)).forEach((r: any) => {
              if (Array.isArray(r?.rankedTitles)) {
                r.rankedTitles.forEach((t: any) => {
                  if (typeof t === 'string' && t.trim() && !isTestMovieTitle(t) && !rejectedSet.has(cleanStr(t))) {
                    fromRankings.push(t.trim());
                  }
                });
              }
            });
          }
        } catch { }
      }

      return Array.from(new Set([...rawTitles, ...fromData, ...cinemaVisits, ...fromRankings]))
        .filter(t => !rejectedSet.has(cleanStr(t)));
    }
    if (listType === 'seenSeriesTitles') {
      const fromData = (Array.isArray(userProfile?.seenSeriesData) ? userProfile.seenSeriesData : [])
        .map(s => s?.title)
        .filter((t): t is string => typeof t === 'string' && !isTestMovieTitle(t) && !rejectedSet.has(cleanStr(t)));

      const fromRankings: string[] = [];
      if (userProfile?.seriesRankings && typeof userProfile.seriesRankings === 'object') {
        Object.values(userProfile.seriesRankings).forEach((r: any) => {
          if (Array.isArray(r?.rankedTitles)) {
            r.rankedTitles.forEach((t: any) => {
              if (typeof t === 'string' && t.trim() && !isTestMovieTitle(t) && !rejectedSet.has(cleanStr(t))) {
                fromRankings.push(t.trim());
              }
            });
          }
        });
      }
      if (typeof window !== 'undefined') {
        try {
          const allLS = localStorage.getItem('kolyoum_series_rankings');
          if (allLS) {
            Object.values(JSON.parse(allLS)).forEach((r: any) => {
              if (Array.isArray(r?.rankedTitles)) {
                r.rankedTitles.forEach((t: any) => {
                  if (typeof t === 'string' && t.trim() && !isTestMovieTitle(t) && !rejectedSet.has(cleanStr(t))) {
                    fromRankings.push(t.trim());
                  }
                });
              }
            });
          }
        } catch { }
      }

      return Array.from(new Set([...rawTitles, ...fromData, ...fromRankings]))
        .filter(t => !rejectedSet.has(cleanStr(t)));
    }
    if (listType === 'moviesToWatch') {
      const seenSet = new Set([
        ...(userProfile?.seenMovieTitles || []),
        ...((Array.isArray(userProfile?.seenMoviesData) ? userProfile.seenMoviesData : []).map(m => m?.title)),
        ...((Array.isArray(userProfile?.visits) ? userProfile.visits : []).filter(v => v?.category === 'Cinéma' && v?.orderedItem).map(v => v.orderedItem)),
      ].filter((t): t is string => typeof t === 'string' && !!t.trim()).map(t => cleanStr(t)));

      const seenInList = new Set<string>();
      return rawTitles.filter(t => {
        const norm = cleanStr(t);
        if (!norm || rejectedSet.has(norm) || seenSet.has(norm) || seenInList.has(norm)) {
          return false;
        }
        seenInList.add(norm);
        return true;
      });
    }
    if (listType === 'seriesToWatch') {
      const seenSet = new Set([
        ...(userProfile?.seenSeriesTitles || []),
        ...((Array.isArray(userProfile?.seenSeriesData) ? userProfile.seenSeriesData : []).map(s => s?.title)),
      ].filter((t): t is string => typeof t === 'string' && !!t.trim()).map(t => cleanStr(t)));

      const seenInList = new Set<string>();
      return rawTitles.filter(t => {
        const norm = cleanStr(t);
        if (!norm || rejectedSet.has(norm) || seenSet.has(norm) || seenInList.has(norm)) {
          return false;
        }
        seenInList.add(norm);
        return true;
      });
    }
    return rawTitles.filter(t => !rejectedSet.has(cleanStr(t)));
  }, [userProfile, listType, removedTitles]);

  const seenMoviesData = type === 'movie' ? userProfile?.seenMoviesData : userProfile?.seenSeriesData;

  const currentMonthKey = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }, []);

  const currentMonthIndex = useMemo(() => new Date().getMonth(), []);
  const currentYear = useMemo(() => new Date().getFullYear(), []);

  const isSeries = type === 'tv' || listType === 'seenSeriesTitles';

  const [localRanking, setLocalRanking] = useState<MonthlyMovieRanking | null>(() => {
    return isSeries
      ? getStoredSeriesRanking(currentMonthKey, userProfile)
      : getStoredMovieRanking(currentMonthKey, userProfile);
  });

  useEffect(() => {
    const handleRankingUpdate = (e: any) => {
      const detail = e.detail;
      const isSeriesEvent = e.type === 'kolyoum_series_ranking_updated' || detail?.mediaType === 'tv';
      if (isSeriesEvent && isSeries) {
        if (!detail) {
          const stored = getStoredSeriesRanking(currentMonthKey, userProfile);
          if (stored) setLocalRanking(stored);
          return;
        }
        if (detail.monthKey === currentMonthKey || !detail.monthKey) {
          const fresh = detail.ranking || getStoredSeriesRanking(currentMonthKey, userProfile);
          if (fresh) setLocalRanking(fresh);
        }
      } else if (!isSeriesEvent && !isSeries) {
        if (!detail) {
          const stored = getStoredMovieRanking(currentMonthKey, userProfile);
          if (stored) setLocalRanking(stored);
          return;
        }
        if (detail.monthKey === currentMonthKey || !detail.monthKey) {
          const fresh = detail.ranking || getStoredMovieRanking(currentMonthKey, userProfile);
          if (fresh) setLocalRanking(fresh);
        }
      }
    };

    window.addEventListener('kolyoum_ranking_updated', handleRankingUpdate);
    window.addEventListener('kolyoum_series_ranking_updated', handleRankingUpdate);
    window.addEventListener('storage', handleRankingUpdate);
    return () => {
      window.removeEventListener('kolyoum_ranking_updated', handleRankingUpdate);
      window.removeEventListener('kolyoum_series_ranking_updated', handleRankingUpdate);
      window.removeEventListener('storage', handleRankingUpdate);
    };
  }, [currentMonthKey, userProfile, isSeries]);

  const existingRanking = useMemo(() => {
    const normalizeTitle = (t?: string) => (t || '').toLowerCase().trim().replace(/['’`]/g, "'");
    const rejectedTitles = new Set([
      ...(isSeries ? (userProfile?.rejectedSeriesTitles || []) : (userProfile?.rejectedMovieTitles || [])),
      ...Array.from(removedTitles || []),
    ].map(t => normalizeTitle(t)));
    const watchlistTitles = new Set((isSeries ? (userProfile?.seriesToWatch || []) : (userProfile?.moviesToWatch || [])).map(t => normalizeTitle(t)));

    const seenTitlesSet = new Set([
      ...(isSeries ? (userProfile?.seenSeriesTitles || []) : (userProfile?.seenMovieTitles || [])),
      ...(Array.isArray(isSeries ? userProfile?.seenSeriesData : userProfile?.seenMoviesData)
        ? (isSeries ? userProfile!.seenSeriesData! : userProfile!.seenMoviesData!).map((m: any) => m?.title)
        : []),
      ...(!isSeries && Array.isArray(userProfile?.visits)
        ? userProfile!.visits!.filter((v: any) => v?.category === 'Cinéma' && v?.orderedItem).map((v: any) => v.orderedItem)
        : []),
    ].filter((t): t is string => typeof t === 'string' && !!t.trim()).map(t => normalizeTitle(t)));

    const sanitize = (r: MonthlyMovieRanking | null): MonthlyMovieRanking | null => {
      if (!r) return null;
      const isValid = (t: string) => {
        if (!t || typeof t !== 'string' || !t.trim()) return false;
        const norm = normalizeTitle(t);
        if (isTestMovieTitle(norm)) return false;
        if (rejectedTitles.has(norm)) return false;
        return true;
      };
      return {
        ...r,
        rankedTitles: (r.rankedTitles || []).filter(isValid),
        initialRankedTitles: (r.initialRankedTitles || []).filter(isValid),
        newlyAddedTitles: (r.newlyAddedTitles || []).filter(isValid),
      };
    };

    // Helper: pick the ranking with the most ranked titles (most complete)
    const pickBest = (candidates: (MonthlyMovieRanking | null | undefined)[]): MonthlyMovieRanking | null => {
      const valid = candidates
        .map(r => sanitize(r ?? null))
        .filter((r): r is MonthlyMovieRanking => !!(r && typeof r === 'object' && (r.rankedTitles?.length ?? 0) > 0));
      if (valid.length === 0) return null;
      // Prefer the one with the most ranked titles; break ties by most recent
      return valid.reduce((best, curr) => {
        const bestCount = best.rankedTitles?.length ?? 0;
        const currCount = curr.rankedTitles?.length ?? 0;
        if (currCount > bestCount) return curr;
        if (currCount === bestCount) {
          const bestTime = best.updatedAt || best.publishedAt || 0;
          const currTime = curr.updatedAt || curr.publishedAt || 0;
          return currTime >= bestTime ? curr : best;
        }
        return best;
      });
    };

    // Collect ALL rankings across every month from Firestore profile
    const allProfileRankings = isSeries
      ? Object.values(userProfile?.seriesRankings || {})
      : Object.values(userProfile?.movieRankings || {});

    // Collect ALL rankings from localStorage across every month
    const localStorageRankings: MonthlyMovieRanking[] = [];
    if (typeof window !== 'undefined') {
      try {
        const all = localStorage.getItem(isSeries ? 'kolyoum_series_rankings' : 'kolyoum_movie_rankings');
        if (all) {
          const parsed = JSON.parse(all);
          Object.values(parsed).forEach((r: any) => {
            if (r?.rankedTitles?.length) localStorageRankings.push(r as MonthlyMovieRanking);
          });
        }
      } catch { }
    }

    const bestRanking = pickBest([localRanking, ...allProfileRankings, ...localStorageRankings]);
    return bestRanking;
  }, [userProfile?.movieRankings, userProfile?.seriesRankings, localRanking, userProfile, isSeries, removedTitles]);

  const duelSeenMovies: DuelMovieItem[] = useMemo(() => {
    if (listType !== 'seenMovieTitles' && listType !== 'seenSeriesTitles') return [];

    const normalizeTitle = (t?: string) => (t || '').toLowerCase().trim().replace(/['’`]/g, "'");

    if (isSeries) {
      const rejectedTitles = new Set([
        ...(userProfile?.rejectedSeriesTitles || []),
        ...Array.from(removedTitles || []),
      ].map(t => normalizeTitle(t)));
      const isExcluded = (t: string) => {
        if (!t || typeof t !== 'string' || !t.trim()) return true;
        const norm = normalizeTitle(t);
        if (isTestMovieTitle(norm)) return true;
        if (rejectedTitles.has(norm)) return true;
        return false;
      };

      const seenTitles = (userProfile?.seenSeriesTitles || []).filter(t => !isExcluded(t));
      const seenDataList = (userProfile?.seenSeriesData || []).filter(s => !isExcluded(s?.title));

      const metadataMap = new Map<string, Partial<DuelMovieItem>>();

      seenDataList.forEach(s => {
        if (s?.title) {
          const norm = normalizeTitle(s.title);
          metadataMap.set(norm, {
            posterUrl: s.posterUrl || movieDetails[s.title]?.posterUrl,
            year: s.year || movieDetails[s.title]?.year,
            rating: s.rating || movieDetails[s.title]?.rating,
            viewedAt: s.viewedAt,  // Ne pas fallback sur addedAt (= Date.now() → fausse date "aujourd'hui")
            genres: s.genres,
            category: s.category || (userProfile?.seriesCategories || {})[norm],
          });
        }
      });

      const allUniqueTitles = Array.from(new Set([
        ...seenTitles,
        ...seenDataList.map(s => s.title),
        ...(movieTitles || []),
      ])).filter(t => !isExcluded(t));

      return allUniqueTitles.map(title => {
        const norm = normalizeTitle(title);
        const meta = metadataMap.get(norm) || {};
        const cat = meta.category || (userProfile?.seriesCategories || {})[norm] || guessMovieCategory(title, meta.genres);
        return {
          title,
          posterUrl: meta.posterUrl || movieDetails[title]?.posterUrl,
          year: meta.year || movieDetails[title]?.year,
          rating: meta.rating || movieDetails[title]?.rating,
          viewedAt: meta.viewedAt,
          genres: meta.genres,
          category: cat,
        };
      });
    }

    // Films
    const rejectedTitles = new Set([
      ...(userProfile?.rejectedMovieTitles || []),
      ...Array.from(removedTitles || []),
    ].map(t => normalizeTitle(t)));
    const isExcluded = (t: string) => {
      if (!t || typeof t !== 'string' || !t.trim()) return true;
      const norm = normalizeTitle(t);
      if (isTestMovieTitle(norm)) return true;
      if (rejectedTitles.has(norm)) return true;
      return false;
    };

    const seenTitles = (userProfile?.seenMovieTitles || []).filter(t => !isExcluded(t));
    const seenDataList = (userProfile?.seenMoviesData || []).filter(m => !isExcluded(m?.title));
    const seenHistory = ((userProfile as any)?.seenMovieHistory || []).filter((h: any) => !isExcluded(h?.title));

    const metadataMap = new Map<string, Partial<DuelMovieItem>>();

    seenDataList.forEach(m => {
      if (m?.title) {
        const norm = normalizeTitle(m.title);
        metadataMap.set(norm, {
          posterUrl: m.posterUrl || movieDetails[m.title]?.posterUrl,
          year: m.year || movieDetails[m.title]?.year,
          rating: m.rating || movieDetails[m.title]?.rating,
          watchedInCinema: m.watchedInCinema,
          cinemaPlace: m.cinemaPlace,
          viewedAt: m.viewedAt,  // Ne pas fallback sur addedAt (= Date.now() → fausse date "aujourd'hui")
          genres: m.genres,
          category: localCategories[norm] || m.category || (userProfile?.movieCategories || {})[norm],
        });
      }
    });

    seenHistory.forEach((h: any) => {
      if (h?.title) {
        const key = normalizeTitle(h.title);
        const existing = metadataMap.get(key) || {};
        if (!existing.posterUrl && (h.posterPath || h.posterUrl)) {
          existing.posterUrl = h.posterPath || h.posterUrl;
        }
        if (!existing.viewedAt && h.addedAt) {
          existing.viewedAt = h.addedAt;
        }
        if (!existing.category && h.category) {
          existing.category = h.category;
        }
        metadataMap.set(key, existing);
      }
    });

    const cinemaVisits = (userProfile?.visits || []).filter(v => v.category === 'Cinéma' && v.orderedItem && !rejectedTitles.has(normalizeTitle(v.orderedItem)));
    cinemaVisits.forEach(v => {
      if (v.orderedItem) {
        const key = normalizeTitle(v.orderedItem);
        const existing = metadataMap.get(key) || {};
        existing.watchedInCinema = true;
        if (!existing.cinemaPlace) existing.cinemaPlace = v.placeName;
        metadataMap.set(key, existing);
      }
    });

    const rankedFromExisting = (existingRanking?.rankedTitles || []).filter(t => !isExcluded(t));
    const allUniqueTitles = Array.from(new Set([
      ...seenTitles,
      ...seenDataList.map(m => m.title),
      ...cinemaVisits.map(v => v.orderedItem as string),
      ...(movieTitles || []),
      ...rankedFromExisting,
    ])).filter(t => !isExcluded(t));

    return allUniqueTitles.map(title => {
      const norm = title.toLowerCase().trim();
      const meta = metadataMap.get(norm) || {};
      const cat = localCategories[norm] || meta.category || (userProfile?.movieCategories || {})[norm] || guessMovieCategory(title, meta.genres);
      return {
        title,
        posterUrl: meta.posterUrl || movieDetails[title]?.posterUrl,
        year: meta.year || movieDetails[title]?.year,
        rating: meta.rating || movieDetails[title]?.rating,
        watchedInCinema: meta.watchedInCinema,
        cinemaPlace: meta.cinemaPlace,
        viewedAt: meta.viewedAt,
        genres: meta.genres,
        category: cat,
      };
    });
  }, [listType, isSeries, userProfile?.seenMovieTitles, userProfile?.seenMoviesData, (userProfile as any)?.seenMovieHistory, userProfile?.visits, userProfile?.moviesToWatch, userProfile?.rejectedMovieTitles, userProfile?.seenSeriesTitles, userProfile?.seenSeriesData, userProfile?.seriesToWatch, userProfile?.movieCategories, userProfile?.seriesCategories, localCategories, movieTitles, movieDetails, existingRanking]);

  const unrankedCount = useMemo(() => {
    if (!existingRanking) return duelSeenMovies.length;
    const rankedSet = new Set((existingRanking.rankedTitles || []).map(t => t.toLowerCase().trim()));
    return duelSeenMovies.filter(m => !rankedSet.has(m.title.toLowerCase().trim())).length;
  }, [duelSeenMovies, existingRanking]);

  const hasUnrankedMovies = unrankedCount > 0 && duelSeenMovies.length >= 2;

  // Helper to extract the most accurate viewing timestamp for a movie or series
  const getMovieViewTimestamp = useCallback((movieTitle: string): number => {
    return resolveMovieViewTimestamp(movieTitle, {
      localViewedDates,
      seenMoviesData,
      movieDetails,
      userProfile,
      isSeries,
    });
  }, [localViewedDates, seenMoviesData, movieDetails, userProfile, isSeries]);

  // Sort movies: for seen movies/series, sort strictly by viewing date descending (most recently viewed always on top)
  const sortedMovieTitles = useMemo(() => {
    if (!movieTitles) return [];
    const isSeenList = listType === 'seenMovieTitles' || listType === 'seenSeriesTitles';

    if (isSeenList) {
      const indexMap = new Map<string, number>();
      movieTitles.forEach((t, i) => indexMap.set(t, i));

      return [...movieTitles].sort((a, b) => {
        const dateA = getMovieViewTimestamp(a);
        const dateB = getMovieViewTimestamp(b);

        if (dateA !== dateB) {
          return dateB - dateA; // Newest / most recently viewed first
        }

        const idxA = indexMap.get(a) ?? 0;
        const idxB = indexMap.get(b) ?? 0;
        if (idxA !== idxB) {
          return idxA - idxB;
        }
        return a.localeCompare(b, 'fr', { sensitivity: 'base' });
      });
    }

    return [...movieTitles];
  }, [movieTitles, listType, getMovieViewTimestamp]);

  // Helper function to check if a movie is older than 2 years
  const isOlderThanTwoYears = useCallback((movieTitle: string) => {
    const ts = getMovieViewTimestamp(movieTitle);
    if (!ts) return false;
    return Date.now() - ts > TWO_YEARS_MS;
  }, [getMovieViewTimestamp, TWO_YEARS_MS]);

  // Extract available years for filtering
  const availableYears = useMemo(() => {
    const years = new Set<number>();
    (Object.values(movieDetails) as MovieDetails[]).forEach((detail: MovieDetails) => {
      if (detail.year) years.add(detail.year);
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [movieDetails]);

  // Helper to resolve category for any movie/series title
  const getTitleCategory = useCallback((movieTitle: string): MovieCategory => {
    const norm = movieTitle.toLowerCase().trim();
    const details = movieDetails[movieTitle] || Object.entries(movieDetails).find(([k]) => k.toLowerCase().trim() === norm)?.[1];
    const userCats = isSeries ? userProfile?.seriesCategories : userProfile?.movieCategories;
    return (
      localCategories[norm] ||
      (userCats || {})[norm] ||
      guessMovieCategory(movieTitle, details?.genres, details?.synopsis)
    );
  }, [localCategories, userProfile, isSeries, movieDetails]);

  // Extract categories dynamically present in the watchlist, plus common categories so they are always visible
  const availableCategories = useMemo(() => {
    const isWatchlist = listType === 'moviesToWatch' || listType === 'seriesToWatch';
    if (!isWatchlist) return [];

    const presentCats = new Set<MovieCategory>();
    (sortedMovieTitles || []).forEach((t: string) => {
      const cat = getTitleCategory(t);
      if (cat) presentCats.add(cat);
    });

    const standardOrder: MovieCategory[] = [
      'Drame',
      'Comédie',
      'Action',
      'Sci-Fi',
      'Horreur/Thriller psy',
      'Crime/Policier',
      'Animation',
      'Romance',
      'Histoire/Guerre',
      'Autobiographie/Histoire réelle',
      'Fantaisie',
      'Documentaire',
    ];

    const ordered: MovieCategory[] = [];
    // 1. Categories present in user's watchlist first
    standardOrder.forEach(cat => {
      if (presentCats.has(cat)) ordered.push(cat);
    });
    // 2. Then other categories
    standardOrder.forEach(cat => {
      if (!presentCats.has(cat)) ordered.push(cat);
    });

    return ordered;
  }, [listType, sortedMovieTitles, getTitleCategory]);

  // Filtered movies based on search, category and year
  const filteredMovies = useMemo(() => {
    let filtered = sortedMovieTitles;

    // Filter by search query (local filter on loaded movies)
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter(title => {
        const titleMatch = title.toLowerCase().includes(query);
        const country = movieDetails[title]?.country;
        const code = country ? formatCountryCode(country).toLowerCase() : '';
        const fullName = country ? getCountryFullName(country).toLowerCase() : '';
        const countryMatch = country ? country.toLowerCase().includes(query) : false;
        return titleMatch || countryMatch || code.includes(query) || fullName.includes(query);
      });
    }

    // Filter by category / mood
    if (selectedCategoryFilter !== 'all') {
      filtered = filtered.filter(title => getTitleCategory(title) === selectedCategoryFilter);
    }

    // Filter by year
    if (yearFilter !== 'all') {
      const targetYear = parseInt(yearFilter, 10);
      filtered = filtered.filter(title =>
        movieDetails[title]?.year === targetYear
      );
    }

    return filtered.filter(t => !isTestMovieTitle(t));
  }, [sortedMovieTitles, searchQuery, selectedCategoryFilter, yearFilter, movieDetails, getTitleCategory]);

  // Random roulette handler (Qu'est-ce qu'on regarde ce soir ?)
  const handleSpinRoulette = useCallback(() => {
    const pool = filteredMovies.length > 0 ? filteredMovies : sortedMovieTitles;
    if (!pool || pool.length === 0) {
      toast({
        title: "Liste vide",
        description: `Ajoutez des ${type === 'movie' ? 'films' : 'séries'} à votre liste pour lancer le tirage !`,
      });
      return;
    }

    setIsRolling(true);
    setIsRouletteOpen(true);

    let candidates = pool;
    if (pool.length > 1 && rouletteMovie) {
      candidates = pool.filter(t => t !== rouletteMovie);
    }
    const chosen = candidates[Math.floor(Math.random() * candidates.length)] || pool[0];

    setTimeout(() => {
      setRouletteMovie(chosen);
      setIsRolling(false);
    }, 300);
  }, [filteredMovies, sortedMovieTitles, rouletteMovie, type, toast]);

  // For seen movies: group by viewing year (desc), each year is a collapsible section
  const moviesByYear = useMemo(() => {
    const isSeenList = listType === 'seenMovieTitles' || listType === 'seenSeriesTitles';
    if (!isSeenList) return null;
    const groups: Record<number, string[]> = {};
    filteredMovies.forEach((title: string) => {
      const ts = getMovieViewTimestamp(title);
      const year = ts ? new Date(ts).getFullYear() : 0;
      if (!groups[year]) groups[year] = [];
      groups[year].push(title);
    });
    return Object.entries(groups)
      .map(([y, titles]) => ({ year: Number(y), titles }))
      .sort((a, b) => {
        if (a.year === 0) return 1;
        if (b.year === 0) return -1;
        return b.year - a.year;
      });
  }, [filteredMovies, listType, getMovieViewTimestamp]);

  const [collapsedYears, setCollapsedYears] = useState<Record<number, boolean>>({});
  const toggleYear = (year: number) => setCollapsedYears(prev => ({ ...prev, [year]: !prev[year] }));
  // Compat stubs for non-seen lists
  const recentMovies = moviesByYear ? [] : filteredMovies;
  const oldMovies: string[] = [];

  // Debounced search for TMDb API
  const searchTMDb = useCallback(async (query: string) => {
    if (!query.trim() || query.length < 2) {
      setSearchResults([]);
      return;
    }

    setIsSearching(true);
    try {
      const yearParam = yearFilter !== 'all' ? `&year=${yearFilter}` : '';
      const response = await fetch(`/api/tmdb-search?q=${encodeURIComponent(query)}${yearParam}&type=${type}`);
      if (response.ok) {
        const data = await response.json();
        setSearchResults(data.results || []);
      }
    } catch (error) {
      console.error('Erreur recherche TMDb:', error);
    } finally {
      setIsSearching(false);
    }
  }, [yearFilter, type]);

  // Debounce search - only for moviesToWatch list (not for seenMovieTitles)
  useEffect(() => {
    // For seen movies/series, we only do local filtering, no TMDb search
    if (listType === 'seenMovieTitles' || listType === 'seenSeriesTitles') {
      setSearchResults([]);
      return;
    }

    const timer = setTimeout(() => {
      if (searchQuery.length >= 2) {
        searchTMDb(searchQuery);
      } else {
        setSearchResults([]);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, searchTMDb, listType]);

  // No longer needed here as it's lifted to parent

  // Format date for display
  const formatViewedDate = (timestamp?: number) => {
    if (!timestamp) return null;
    const date = new Date(timestamp);
    return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  // Render Poster Helper
  const renderPoster = (posterUrl: string | undefined | null, title: string, isOld: boolean = false) => {
    if (posterUrl && posterUrl.startsWith('default:')) {
      const variantId = posterUrl.split(':')[1];
      const variant = DEFAULT_POSTERS.find(p => p.id === variantId) || DEFAULT_POSTERS[0];
      const Icon = variant.icon;

      return (
        <div className={`w-full h-full ${variant.className} flex flex-col items-center justify-center p-1 text-center`}>
          <Icon className="h-8 w-8 text-white/90 mb-1" />
          <p className="text-[9px] text-white font-medium line-clamp-2 leading-tight drop-shadow-sm">{title}</p>
        </div>
      );
    }

    if (posterUrl) {
      return (
        <Image
          src={posterUrl}
          alt={title}
          fill
          className="object-cover"
          sizes="32px"
          unoptimized={posterUrl.startsWith('http')}
        />
      );
    }

    return (
      <div className="flex-shrink-0 rounded bg-muted flex items-center justify-center w-full h-full">
        {type === 'movie' ? (
          <Film className="h-4 w-4 text-muted-foreground" />
        ) : (
          <Tv className="h-4 w-4 text-muted-foreground" />
        )}
      </div>
    );
  };

  // Render a movie item in list view
  const renderListItem = (movieTitle: string, index: number) => {
    const norm = movieTitle.toLowerCase().trim();
    const details = movieDetails[movieTitle] || Object.entries(movieDetails).find(([k]) => k.toLowerCase().trim() === norm)?.[1];
    const seenData = seenMoviesData?.find(m => m?.title?.toLowerCase()?.trim() === norm);
    const localDate = localViewedDates[norm];
    const fallbackTs = getMovieViewTimestamp(movieTitle);
    const viewedAt = localDate !== undefined ? (localDate || undefined) : (details?.viewedAt || seenData?.viewedAt || (fallbackTs > 0 ? fallbackTs : undefined));
    const posterUrl = details?.posterUrl || seenData?.posterUrl;
    const movieCountry = details?.country || (seenData as any)?.country;

    const isOld = (listType === 'seenMovieTitles' || listType === 'seenSeriesTitles') && isOlderThanTwoYears(movieTitle);
    const isActionsOpen = activeMovieActions === movieTitle;

    return (
      <div
        key={`${movieTitle}-${index}`}
        onClick={() => setActiveMovieActions(prev => prev === movieTitle ? null : movieTitle)}
        className={cn(
          "relative flex flex-col p-2.5 sm:p-3 rounded-xl group transition-all cursor-pointer",
          isActionsOpen ? "bg-muted/70 ring-1 ring-primary/25 shadow-xs" : "hover:bg-muted/40"
        )}
      >
        <div className="flex items-start gap-3 w-full">
          {/* Affiche : dimensions garanties avec classes Tailwind natives (w-10 h-14) */}
          <div className="shrink-0 w-10 h-14 sm:w-11 sm:h-16 relative rounded-md overflow-hidden bg-muted border border-border/50 shadow-xs">
            {renderPoster(posterUrl, movieTitle, isOld)}
          </div>

          {/* Contenu principal */}
          <div className="flex-1 min-w-0">
            {/* Ligne 1 : Titre + Code Pays + Wikipedia + Bouton d'options ou icônes révélées sur clic */}
            <div className="flex items-center gap-1.5 min-w-0 w-full">
              <h4 className="text-xs sm:text-sm font-semibold truncate tracking-tight text-foreground shrink min-w-0" title={movieTitle}>
                {movieTitle}
              </h4>
              {movieCountry && formatCountryCode(movieCountry) && (
                <span
                  className="inline-flex items-center justify-center rounded-full border px-1.5 py-0 text-[10px] h-4 font-bold border-border/80 bg-muted/60 text-foreground shrink-0 uppercase tracking-wide"
                  title={getCountryFullName(movieCountry)}
                >
                  {formatCountryCode(movieCountry)}
                </span>
              )}
              {/* Lien vers la fiche TMDB du film (conserve l'icône ExternalLink) */}
              {(() => {
                const tmdbLink = details?.tmdbUrl || (details?.tmdbId
                  ? `https://www.themoviedb.org/${type === 'tv' ? 'tv' : 'movie'}/${details.tmdbId}`
                  : `https://www.themoviedb.org/search?query=${encodeURIComponent(movieTitle)}`);
                return (
                  <a
                    href={tmdbLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center h-5 w-5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors shrink-0"
                    onClick={(e) => e.stopPropagation()}
                    title="Voir la fiche TMDB"
                  >
                    <ExternalLink className="h-3 w-3" />
                    <span className="sr-only">Fiche TMDB</span>
                  </a>
                );
              })()}

              {/* Actions panel : Saga (films vus seulement) + Supprimer + Fermer — apparaît uniquement au clic sur ⋯ */}
              {isActionsOpen && (
                <div className="inline-flex items-center gap-1 ml-1 shrink-0 animate-in fade-in zoom-in-95 duration-150">
                  {type === 'movie' && (listType === 'seenMovieTitles' || listType === 'seenSeriesTitles') && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setManageSagaMovie({ title: movieTitle, posterUrl: details?.posterUrl || posterUrl });
                      }}
                      className="h-6 px-1.5 rounded-md inline-flex items-center gap-1 text-[10.5px] font-semibold text-indigo-400 bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 transition-all cursor-pointer shadow-xs"
                      title="Lier à une saga / trilogie"
                    >
                      <Layers className="h-3.5 w-3.5" />
                      <span>Saga</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMovieToDelete(movieTitle);
                    }}
                    className="h-6 px-1.5 rounded-md inline-flex items-center gap-1 text-[10.5px] font-semibold text-red-500 hover:text-red-600 dark:text-red-400 bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 transition-all cursor-pointer shadow-xs"
                    title="Supprimer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Supprimer</span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveMovieActions(null);
                    }}
                    className="h-6 w-6 rounded-md inline-flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-all cursor-pointer"
                    title="Fermer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
              {/* Boutons permanents : Vu (watchlist) + ⋯ (actions) — TOUJOURS visibles */}
              <div className="flex items-center gap-1 shrink-0 ml-auto">
                {!isActionsOpen && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveMovieActions(movieTitle);
                    }}
                    className="h-6 w-6 rounded-md inline-flex items-center justify-center text-muted-foreground/60 hover:text-foreground hover:bg-muted/80 transition-all cursor-pointer"
                    title="Afficher les actions (Saga, Supprimer)"
                  >
                    <MoreHorizontal className="h-3.5 w-3.5" />
                    <span className="sr-only">Actions</span>
                  </button>
                )}
              </div>
            </div>


            {/* Ligne 2 : Catégorie EN PREMIER (jamais décalée hors écran), Note, Année, Pays, Saga */}
            <div className="flex flex-wrap items-center gap-1.5 mt-1 text-xs text-muted-foreground">
              {/* Category Badge EN PREMIER : immédiatement visible sur tous les écrans */}
              {((type === 'movie' && listType === 'seenMovieTitles') || (type === 'tv' && listType === 'seenSeriesTitles')) && (() => {
                const currentCat = localCategories[norm] || seenData?.category || (type === 'movie' ? (userProfile?.movieCategories || {})[norm] : (userProfile?.seriesCategories || {})[norm]) || guessMovieCategory(movieTitle, details?.genres);
                return (
                  <CategoryBadge
                    category={currentCat}
                    size="xs"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingCategoryMovie({ title: movieTitle, category: currentCat });
                    }}
                  />
                );
              })()}

              {/* Note */}
              {!isOld && details?.rating && (
                <div className="flex items-center gap-0.5 shrink-0">
                  <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                  <span className="font-medium text-[11px]">{details.rating}/10</span>
                </div>
              )}

              {/* Année + bouton Vu (watchlist uniquement) */}
              {!isOld && details?.year && (
                <span className="inline-flex items-center rounded-full border px-1.5 py-0 text-[10px] h-4 font-semibold border-transparent bg-secondary text-secondary-foreground shrink-0">
                  {details.year}
                </span>
              )}
              {(listType === 'moviesToWatch' || listType === 'seriesToWatch') && (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onMarkAsWatched(movieTitle);
                    }}
                    disabled={isUpdating}
                    className="h-5 px-1.5 rounded-md inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 transition-all cursor-pointer shadow-xs active:scale-95"
                    title="Marquer comme vu"
                  >
                    <Eye className="h-3 w-3" />
                    <span>Vu</span>
                  </button>
                  {userProfile?.watchlistSources?.[normalizeWatchlistSourceKey(movieTitle)] === '5amem' && (
                    <span
                      className="inline-flex items-center px-1.5 py-0 h-4 rounded-full border border-blue-500/25 bg-blue-500/10 text-blue-600 dark:text-blue-300 text-[9px] font-semibold shrink-0"
                      title="Suggéré via 5amem"
                    >
                      Via 5amem
                    </span>
                  )}
                </>
              )}
            </div>

            {/* Ligne 3 : Date de visionnage, badge cinéma & badge saga */}
            {(listType === 'seenMovieTitles' || listType === 'seenSeriesTitles') && (
              <div className="flex flex-col gap-1 mt-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openDateModal(movieTitle, viewedAt, seenData?.watchedInCinema);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md hover:bg-muted/80 text-muted-foreground hover:text-foreground border border-transparent hover:border-border transition-colors cursor-pointer text-[10.5px] w-fit"
                  title="Cliquer pour modifier la date de visionnage"
                >
                  <Calendar className="h-3 w-3 text-emerald-400" />
                  <span>{viewedAt ? `Vu le ${formatViewedDate(viewedAt)}` : 'Ajouter date'}</span>
                  <Edit2 className="h-2.5 w-2.5 opacity-60 ml-0.5" />
                </button>
                {(() => {
                  const cinemaVisit = userProfile?.visits?.find(v => v.category === 'Cinéma' && v.orderedItem?.toLowerCase() === movieTitle.toLowerCase());
                  const isCinema = seenData?.watchedInCinema || !!cinemaVisit;
                  const place = seenData?.cinemaPlace || cinemaVisit?.placeName;
                  if (!isCinema) return null;
                  return (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-violet-100 dark:bg-violet-950/80 border border-violet-200 dark:border-violet-800 text-[9px] font-bold text-violet-700 dark:text-violet-300 w-fit">
                      <Clapperboard className="h-2.5 w-2.5" />
                      Vu au Cinéma{place ? ` · ${place}` : ''}
                    </span>
                  );
                })()}
                {/* Badge Saga sous la date */}
                {type === 'movie' && (() => {
                  const saga = getMovieSaga(movieTitle, details, seenData);
                  if (!saga) return null;
                  return (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedSaga({
                          id: String(saga.id),
                          name: saga.name,
                          isCustom: saga.isCustom,
                          posterUrl: saga.posterUrl || details?.posterUrl,
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold bg-indigo-500/15 text-indigo-300 border border-indigo-500/35 hover:bg-indigo-500/25 hover:border-indigo-400 transition-all cursor-pointer truncate max-w-[160px] w-fit"
                      title={`Voir la saga : ${saga.name}`}
                    >
                      <span>🎬</span>
                      <span className="truncate">{saga.name}</span>
                    </button>
                  );
                })()}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  // Render a movie item in grid view
  const renderGridItem = (movieTitle: string, index: number) => {
    const norm = movieTitle.toLowerCase().trim();
    const details = movieDetails[movieTitle] || Object.entries(movieDetails).find(([k]) => k.toLowerCase().trim() === norm)?.[1];
    const seenData = seenMoviesData?.find(m => m?.title?.toLowerCase()?.trim() === norm);
    const localDate = localViewedDates[norm];
    const fallbackTs = getMovieViewTimestamp(movieTitle);
    const viewedAt = localDate !== undefined ? (localDate || undefined) : (details?.viewedAt || seenData?.viewedAt || (fallbackTs > 0 ? fallbackTs : undefined));
    const posterUrl = details?.posterUrl || seenData?.posterUrl;
    const movieCountry = details?.country || (seenData as any)?.country;

    const isOld = (listType === 'seenMovieTitles' || listType === 'seenSeriesTitles') && isOlderThanTwoYears(movieTitle);
    const isGridActive = activeMovieActions === movieTitle;

    return (
      <div
        key={`${movieTitle}-${index}`}
        onClick={() => setActiveMovieActions(prev => prev === movieTitle ? null : movieTitle)}
        className={cn(
          "group relative aspect-[2/3] rounded-lg overflow-hidden bg-muted cursor-pointer transition-all",
          isGridActive ? "ring-2 ring-primary shadow-md" : "hover:ring-2 hover:ring-primary/60"
        )}
        title={`${movieTitle}${viewedAt ? ` - Vu le ${formatViewedDate(viewedAt)}` : ''}`}
      >
        {/* Cinema badge in grid view */}
        {(() => {
          const cinemaVisit = userProfile?.visits?.find(v => v.category === 'Cinéma' && v.orderedItem?.toLowerCase() === movieTitle.toLowerCase());
          const isCinema = seenData?.watchedInCinema || !!cinemaVisit;
          if (!isCinema) return null;

          return (
            <div className="absolute top-1.5 left-1.5 z-20">
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-violet-950/90 border border-violet-700/60 text-violet-200 text-[8px] font-bold shadow-sm backdrop-blur-xs">
                <Clapperboard className="h-2.5 w-2.5 text-violet-300" />
                Cinéma
              </span>
            </div>
          );
        })()}
        {/* Category badge in grid view */}
        {((type === 'movie' && listType === 'seenMovieTitles') || (type === 'tv' && listType === 'seenSeriesTitles')) && (() => {
          const currentCat = localCategories[norm] || seenData?.category || (type === 'movie' ? (userProfile?.movieCategories || {})[norm] : (userProfile?.seriesCategories || {})[norm]) || guessMovieCategory(movieTitle, details?.genres);
          return (
            <div className="absolute top-1.5 right-1.5 z-20">
              <CategoryBadge
                category={currentCat}
                size="xs"
                onClick={(e) => {
                  e.stopPropagation();
                  setEditingCategoryMovie({ title: movieTitle, category: currentCat });
                }}
              />
            </div>
          );
        })()}
        {/* Watchlist direct "Vu" Eye button in grid view */}
        {(listType === 'moviesToWatch' || listType === 'seriesToWatch') && (
          <div className="absolute top-1.5 right-1.5 z-20">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onMarkAsWatched(movieTitle);
              }}
              disabled={isUpdating}
              className="h-6 px-1.5 rounded-md inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300 bg-black/80 hover:bg-emerald-600 hover:text-white border border-emerald-500/50 shadow-md backdrop-blur-xs cursor-pointer active:scale-95 transition-all"
              title="Marquer comme vu"
            >
              <Eye className="h-3 w-3 text-emerald-400" />
              <span>Vu</span>
            </button>
          </div>
        )}
        {(listType === 'moviesToWatch' || listType === 'seriesToWatch') &&
          userProfile?.watchlistSources?.[normalizeWatchlistSourceKey(movieTitle)] === '5amem' && (
            <div className="absolute bottom-1 left-1 z-20 pointer-events-none">
              <span className="inline-flex items-center px-1 py-0 rounded bg-blue-950/85 border border-blue-400/40 text-blue-200 text-[7.5px] font-semibold leading-tight backdrop-blur-xs shadow-xs">
                Via 5amem
              </span>
            </div>
          )}
        {/* Saga badge in grid view */}
        {type === 'movie' && (() => {
          const saga = getMovieSaga(movieTitle, details, seenData);
          if (!saga) return null;
          return (
            <div className="absolute top-1.5 left-1.5 z-20 max-w-[80%]">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedSaga({
                    id: String(saga.id),
                    name: saga.name,
                    isCustom: saga.isCustom,
                    posterUrl: saga.posterUrl || details?.posterUrl,
                  });
                }}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-indigo-950/90 border border-indigo-500/60 text-indigo-200 text-[8px] font-bold shadow-md backdrop-blur-xs truncate max-w-full hover:bg-indigo-900 cursor-pointer"
                title={`Voir la saga : ${saga.name}`}
              >
                <span>🎬</span>
                <span className="truncate">{saga.name}</span>
              </button>
            </div>
          );
        })()}
        {/* Custom rendering for missing posters in grid view to ensure contrast */}
        {(!posterUrl || (posterUrl && !posterUrl.startsWith('default:') && !posterUrl.startsWith('http'))) ? (
          <div className="w-full h-full bg-slate-800 flex flex-col items-center justify-center p-2 text-center relative">
            {type === 'movie' ? (
              <Film className="h-8 w-8 text-slate-600 mb-2 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-20 transform scale-[3]" />
            ) : (
              <Tv className="h-8 w-8 text-slate-600 mb-2 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-20 transform scale-[3]" />
            )}
            <p className="text-xs font-semibold text-slate-100 line-clamp-3 leading-tight z-10">
              {movieTitle}
              {movieCountry && formatCountryCode(movieCountry) && (
                <span className="ml-1 text-[10px] font-bold text-amber-300">
                  ({formatCountryCode(movieCountry)})
                </span>
              )}
            </p>
          </div>
        ) : (
          renderPoster(posterUrl, movieTitle, false) // Force isOld to false for grid view to ensure full size
        )}

        {/* Overlay with title - Only for non-text tiles (images) and NOT defaults who already have text */}
        {(!posterUrl || !posterUrl.startsWith('default:')) && (
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
            <div className="absolute bottom-0 left-0 right-0 p-2">
              <p className="text-[10px] text-white font-medium line-clamp-2 leading-tight">
                {movieTitle}
                {movieCountry && formatCountryCode(movieCountry) && (
                  <span className="ml-1 text-[9px] font-bold text-amber-300">
                    ({formatCountryCode(movieCountry)})
                  </span>
                )}
              </p>
              {details?.year && (
                <p className="text-[9px] text-white/70">{details.year}</p>
              )}
              {viewedAt && (
                <p className="text-[8px] text-white/60 flex items-center gap-0.5 mt-0.5">
                  <Calendar className="h-2 w-2" />
                  {formatViewedDate(viewedAt)}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Action buttons on click (mobile) or hover (desktop) */}
        <div className={cn(
          "absolute top-1 right-1 flex gap-1 transition-opacity z-20",
          isGridActive ? "opacity-100" : "opacity-0 sm:group-hover:opacity-100 pointer-events-none sm:pointer-events-auto",
          isGridActive && "pointer-events-auto"
        )}>
          {(listType === 'moviesToWatch' || listType === 'seriesToWatch') && (
            <Button
              variant="secondary"
              size="icon"
              className="h-6 w-6 bg-white/20 hover:bg-white/30 backdrop-blur-sm shadow-xs"
              onClick={(e) => { e.stopPropagation(); onMarkAsWatched(movieTitle); }}
              disabled={isUpdating}
              title="Marquer comme vu"
            >
              <Eye className="h-3.5 w-3.5" />
            </Button>
          )}
          {type === 'movie' && (
            <Button
              variant="secondary"
              size="icon"
              className="h-6 w-6 bg-black/60 hover:bg-black/80 text-white backdrop-blur-sm cursor-pointer shadow-xs"
              onClick={(e) => {
                e.stopPropagation();
                setManageSagaMovie({ title: movieTitle, posterUrl: details?.posterUrl || posterUrl });
              }}
              disabled={isUpdating}
              title="Lier à une saga / trilogie"
            >
              <Layers className="h-3 w-3" />
            </Button>
          )}
          <Button
            variant="destructive"
            size="icon"
            className="h-6 w-6 bg-red-500/85 hover:bg-red-600 backdrop-blur-sm cursor-pointer shadow-xs"
            onClick={(e) => {
              e.stopPropagation();
              setMovieToDelete(movieTitle);
            }}
            disabled={isUpdating}
            title="Supprimer"
          >
            <Trash2 className="h-3 w-3" />
          </Button>
        </div>
      </div>
    );
  };


  return (
    <div className="relative flex-1 flex flex-col gap-3 overflow-hidden h-full">
      {isUpdating && (
        <div className="absolute top-2 right-2 z-20 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-background/90 border border-border shadow-sm text-xs text-muted-foreground animate-in fade-in">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
          <span>Mise à jour...</span>
        </div>
      )}

      {/* Search and Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Rechercher (FR/EN)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 pr-8"
          />
          {searchQuery && (
            <Button
              variant="ghost"
              size="icon"
              className="absolute right-1 top-1/2 -translate-y-1/2 h-6 w-6"
              onClick={() => { setSearchQuery(''); setSearchResults([]); }}
            >
              <X className="h-3 w-3" />
            </Button>
          )}
        </div>

        <div className="flex gap-2">
          {/* Roulette Button (Watchlist only) */}
          {(listType === 'moviesToWatch' || listType === 'seriesToWatch') && (
            <Button
              variant="outline"
              size="icon"
              onClick={handleSpinRoulette}
              className="h-8 w-8 rounded-xl font-bold border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-300 shadow-xs active:scale-95 transition-all cursor-pointer"
              title="🎲 Qu'est-ce qu'on regarde ce soir ? (Tirage au sort)"
            >
              <Dices className="h-4 w-4 text-amber-500 dark:text-amber-400" />
              <span className="sr-only">Tirage au sort roulette</span>
            </Button>
          )}

          {/* Add Button (Available for all lists now) */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => onAddManual()}
            className="gap-1 rounded-xl font-semibold border-border/70 bg-card/60 hover:bg-accent/80 hover:border-primary/40 shadow-sm active:scale-95 transition-all"
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">Ajouter</span>
          </Button>

          {/* Year Filter */}
          <Select value={yearFilter} onValueChange={setYearFilter}>
            <SelectTrigger className="w-[100px] rounded-xl border-border/70 bg-card/60 hover:bg-accent/80 shadow-sm transition-all">
              <Calendar className="h-3 w-3 mr-1" />
              <SelectValue placeholder="Année" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toutes</SelectItem>
              {availableYears.map(year => (
                <SelectItem key={year} value={String(year)}>{year}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* View Toggle */}
          <div className="flex border border-border/60 rounded-xl overflow-hidden p-0.5 bg-muted/40 backdrop-blur-sm">
            <Button
              variant={viewMode === 'list' ? 'secondary' : 'ghost'}
              size="icon"
              className={`h-8 w-8 rounded-lg transition-all ${viewMode === 'list'
                  ? 'bg-background shadow-sm font-bold text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
                }`}
              onClick={() => setViewMode('list')}
            >
              <List className="h-4 w-4" />
            </Button>
            <Button
              variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
              size="icon"
              className={`h-8 w-8 rounded-lg transition-all ${viewMode === 'grid'
                  ? 'bg-background shadow-sm font-bold text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
                }`}
              onClick={() => setViewMode('grid')}
            >
              <Grid3X3 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Filtres rapides discrets par catégorie/humeur pour la liste À Voir */}
      {(listType === 'moviesToWatch' || listType === 'seriesToWatch') && availableCategories.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1 -mt-0.5 text-xs">
          <button
            type="button"
            onClick={() => setSelectedCategoryFilter('all')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition-all cursor-pointer shrink-0 ${
              selectedCategoryFilter === 'all'
                ? 'bg-foreground text-background font-bold shadow-xs'
                : 'bg-muted/60 hover:bg-muted text-muted-foreground hover:text-foreground border border-border/50'
            }`}
          >
            Tous ({sortedMovieTitles.length})
          </button>
          {availableCategories.map(cat => {
            const config = MOVIE_CATEGORY_CONFIG[cat];
            const count = sortedMovieTitles.filter(t => getTitleCategory(t) === cat).length;
            const isSelected = selectedCategoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategoryFilter(isSelected ? 'all' : cat)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition-all flex items-center gap-1 cursor-pointer shrink-0 ${
                  isSelected
                    ? 'bg-primary/20 text-primary border border-primary/50 font-bold shadow-xs ring-1 ring-primary/30'
                    : count > 0
                      ? 'bg-muted/60 hover:bg-muted text-foreground/90 hover:text-foreground border border-border/60'
                      : 'bg-muted/30 hover:bg-muted/50 text-muted-foreground/60 hover:text-muted-foreground border border-border/30 opacity-70'
                }`}
              >
                {config?.emoji && <span className="text-xs">{config.emoji}</span>}
                <span>{config?.shortLabel || cat}</span>
                {count > 0 && <span className="text-[10px] font-bold opacity-80">({count})</span>}
              </button>
            );
          })}
        </div>
      )}

      {/* Duel Ranking Trigger for Seen Movies and Series */}
      {(listType === 'seenMovieTitles' || listType === 'seenSeriesTitles') && (
        <Button
          onClick={() => setIsDuelModalOpen(true)}
          className={`w-full font-black text-xs sm:text-sm h-10 rounded-2xl flex items-center justify-center gap-2 transition-all duration-200 active:scale-[0.98] ${hasUnrankedMovies
              ? 'bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white shadow-[0_4px_16px_rgba(99,102,241,0.35)] hover:shadow-[0_6px_22px_rgba(99,102,241,0.5)] border border-white/20 animate-pulse'
              : 'border border-amber-500/40 bg-gradient-to-r from-amber-500/15 via-amber-500/10 to-yellow-500/10 hover:from-amber-500/25 hover:to-yellow-500/20 text-amber-600 dark:text-amber-300 shadow-sm hover:shadow hover:border-amber-500/60'
            }`}
        >
          <Swords className="w-4 h-4 text-amber-400 drop-shadow" />
          <span>
            {isSeries
              ? (existingRanking ? (hasUnrankedMovies ? `⚔️ Classer les nouvelles séries` : "⚔️ Voir / Ajuster le Classement Séries") : "⚔️ Lancer le Duel des Séries Vues")
              : (existingRanking ? (hasUnrankedMovies ? `⚔️ Classer les nouveaux films` : "⚔️ Voir / Ajuster mon Classement") : "⚔️ Lancer le Duel des Films Vus")}
          </span>
          {hasUnrankedMovies && (
            <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-amber-400 text-black text-[10px] font-black leading-none shadow-sm">
              +{unrankedCount}
            </span>
          )}
        </Button>
      )}

      {/* Search Results from TMDb */}
      {searchQuery.length >= 2 && searchResults.length > 0 && (
        <div className="bg-muted/50 rounded-lg p-2 border">
          <p className="text-xs text-muted-foreground mb-2">Résultats TMDb ({searchResults.length})</p>
          <div className="flex gap-2 overflow-x-auto pb-2">
            {searchResults.slice(0, 8).map(result => (
              <div
                key={result.id}
                className="flex-shrink-0 w-16 text-center cursor-pointer hover:opacity-80"
                title={`${result.title} (${result.year || '?'})`}
              >
                <div
                  className="w-16 h-24 rounded overflow-hidden bg-muted mb-1 relative"
                  onClick={() => onAddManual(result)} // Open dialog with pre-selected movie
                >
                  {result.posterUrl ? (
                    <Image src={result.posterUrl} alt={result.title} fill className="object-cover" sizes="64px" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      {type === 'movie' ? <Film className="h-6 w-6 text-muted-foreground" /> : <Tv className="h-6 w-6 text-muted-foreground" />}
                    </div>
                  )}
                </div>
                <p className="text-[10px] line-clamp-2 leading-tight">{result.title}</p>
                {result.year && <p className="text-[9px] text-muted-foreground">{result.year}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Loading indicator for search */}
      {isSearching && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Recherche en cours...</span>
        </div>
      )}

      <TooltipProvider>
        <ScrollArea className="flex-1 pr-4">
          {viewMode === 'list' ? (
            <div className="py-2 space-y-1">


              {/* Year-grouped sections for seen movies */}
              {(listType === 'seenMovieTitles' || listType === 'seenSeriesTitles') && moviesByYear && moviesByYear.map(({ year, titles }) => {
                const label = year === 0 ? 'Date inconnue' : String(year);
                const isCurrentYear = year === currentYear;
                const isCollapsed = collapsedYears[year] !== undefined ? collapsedYears[year] : !isCurrentYear;
                return (
                  <div key={year} className="mt-3 first:mt-0">
                    <button
                      type="button"
                      onClick={() => toggleYear(year)}
                      className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg bg-muted/40 hover:bg-muted/70 transition-colors group mb-1"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-foreground tracking-wide">{label}</span>
                        <span className="text-[10px] font-medium text-muted-foreground bg-muted rounded-full px-1.5 py-0.5">{titles.length}</span>
                      </div>
                      <ChevronDown className={`h-3.5 w-3.5 text-muted-foreground transition-transform duration-200 ${isCollapsed ? '' : 'rotate-180'}`} />
                    </button>
                    {!isCollapsed && (
                      <div className="animate-in fade-in slide-in-from-top-1 duration-200">
                        {titles.map((movieTitle: string, index: number) => renderListItem(movieTitle, index))}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Standard List (Watchlist or Search Results) */}
              {!(listType === 'seenMovieTitles' || listType === 'seenSeriesTitles') && filteredMovies.length > 0 && (
                <>
                  <div className="flex items-center justify-between px-1.5 py-1 text-[11px] text-muted-foreground font-medium">
                    <span>
                      {searchQuery
                        ? `${filteredMovies.length} sur ${movieTitles.length} ${isSeries ? (movieTitles.length > 1 ? 'séries' : 'série') : (movieTitles.length > 1 ? 'films' : 'film')} à voir`
                        : `${filteredMovies.length} ${isSeries ? (filteredMovies.length > 1 ? 'séries' : 'série') : (filteredMovies.length > 1 ? 'films' : 'film')} à voir`}
                    </span>
                  </div>
                  {filteredMovies.map((movieTitle: string, index: number) => renderListItem(movieTitle, index))}
                </>
              )}

              {/* Fallback Empty State */}
              {filteredMovies.length === 0 && (
                <div className="flex flex-col items-center justify-center text-center text-muted-foreground h-[40vh]">
                  <Film className="h-10 w-10 mb-4" />
                  {searchQuery || yearFilter !== 'all' ? (
                    <p>Aucun film ne correspond à vos critères.</p>
                  ) : (
                    <>
                      <p>Votre liste est vide pour le moment.</p>
                      {listType === 'moviesToWatch' && <p className="text-xs">"Likez" des films pour la remplir !</p>}
                      {(listType === 'seenMovieTitles' || listType === 'seenSeriesTitles') && (
                        <Button variant="outline" size="sm" onClick={onAddManual} className="mt-4 gap-1">
                          <Plus className="h-4 w-4" />
                          Ajouter {type === 'movie' ? 'un film' : 'une série'}
                        </Button>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="py-2">
              {/* Grid View Logic */}
              {(listType === 'seenMovieTitles' || listType === 'seenSeriesTitles') ? (
                <>

                  {/* Year-grouped grid sections */}
                  {moviesByYear && moviesByYear.map(({ year, titles }) => {
                    const label = year === 0 ? 'Date inconnue' : String(year);
                    const isCurrentYear = year === currentYear;
                    const isCollapsed = collapsedYears[year] !== undefined ? collapsedYears[year] : !isCurrentYear;
                    return (
                      <div key={year} className="mt-3 first:mt-0">
                        <button
                          type="button"
                          onClick={() => toggleYear(year)}
                          className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg bg-muted/40 hover:bg-muted/70 transition-colors mb-1"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-foreground tracking-wide">{label}</span>
                            <span className="text-[10px] font-medium text-muted-foreground bg-muted rounded-full px-1.5 py-0.5">{titles.length}</span>
                          </div>
                          <ChevronDown className={`h-3.5 w-3.5 text-muted-foreground transition-transform duration-200 ${isCollapsed ? '' : 'rotate-180'}`} />
                        </button>
                        {!isCollapsed && (
                          <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 gap-2 animate-in fade-in duration-200">
                            {titles.map((movieTitle: string, index: number) => renderGridItem(movieTitle, index))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </>
              ) : (
                <>
                  {filteredMovies.length > 0 && (
                    <div className="flex items-center justify-between px-1.5 pb-2 text-[11px] text-muted-foreground font-medium">
                      <span>
                        {searchQuery
                          ? `${filteredMovies.length} sur ${movieTitles.length} ${isSeries ? (movieTitles.length > 1 ? 'séries' : 'série') : (movieTitles.length > 1 ? 'films' : 'film')} à voir`
                          : `${filteredMovies.length} ${isSeries ? (filteredMovies.length > 1 ? 'séries' : 'série') : (filteredMovies.length > 1 ? 'films' : 'film')} à voir`}
                      </span>
                    </div>
                  )}
                  <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 gap-2">
                    {filteredMovies.length > 0 ? (
                      filteredMovies.map((movieTitle, index) => renderGridItem(movieTitle, index))
                    ) : (
                      <div className="col-span-full flex flex-col items-center justify-center text-center text-muted-foreground h-[40vh]">
                        {/* Empty state repeated for grid view safety */}
                        {type === 'movie' ? <Film className="h-10 w-10 mb-4" /> : <Tv className="h-10 w-10 mb-4" />}
                        {searchQuery || yearFilter !== 'all' ? (
                          <p>Aucun {type === 'movie' ? 'film' : 'titre'} ne correspond à vos critères.</p>
                        ) : (
                          <p>Votre liste est vide.</p>
                        )}
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* Empty state for seen list specifically if both empty */}
              {(listType === 'seenMovieTitles' || listType === 'seenSeriesTitles') && recentMovies.length === 0 && oldMovies.length === 0 && (
                <div className="flex flex-col items-center justify-center text-center text-muted-foreground h-[40vh]">
                  {type === 'movie' ? <Film className="h-10 w-10 mb-4" /> : <Tv className="h-10 w-10 mb-4" />}
                  {searchQuery || yearFilter !== 'all' ? (
                    <p>Aucun {type === 'movie' ? 'film' : 'titre'} ne correspond à vos critères.</p>
                  ) : (
                    <>
                      <p>Votre liste est vide pour le moment.</p>
                      <Button variant="outline" size="sm" onClick={onAddManual} className="mt-4 gap-1">
                        <Plus className="h-4 w-4" />
                        Ajouter {type === 'movie' ? 'un film' : 'une série'}
                      </Button>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </ScrollArea>
      </TooltipProvider>

      {/* Stats */}
      {filteredMovies.length > 0 && (
        <div className="text-xs text-muted-foreground text-center pt-2 border-t">
          {filteredMovies.length} {type === 'movie' ? 'film' : 'série'}{filteredMovies.length > 1 ? 's' : ''}
          {(searchQuery || yearFilter !== 'all') && ` (filtré${filteredMovies.length > 1 ? 's' : ''})`}
        </div>
      )}

      {(listType === 'seenMovieTitles' || listType === 'seenSeriesTitles') && (
        <>
          <MovieDuelModal
            isOpen={isDuelModalOpen}
            onOpenChange={setIsDuelModalOpen}
            monthKey={currentMonthKey}
            seenMovies={duelSeenMovies}
            existingRanking={existingRanking}
            onRankingSaved={(saved) => setLocalRanking(saved)}
            onOpenDnaModal={() => setIsDnaModalOpen(true)}
            mediaType={type}
          />
          <CinematicDnaModal
            isOpen={isDnaModalOpen}
            onOpenChange={setIsDnaModalOpen}
            currentMonthKey={currentMonthKey}
            onOpenDuel={() => setIsDuelModalOpen(true)}
            initialMediaType={type}
          />
        </>
      )}

      {/* Dialog Roulette / Tirage au sort */}
      <Dialog open={isRouletteOpen} onOpenChange={setIsRouletteOpen}>
        <DialogContent className="sm:max-w-md max-w-[92vw] rounded-2xl p-4 sm:p-5">
          <DialogHeader className="text-left space-y-1">
            <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
              <span className="text-xl">🎲</span>
              <span>Qu'est-ce qu'on regarde ce soir ?</span>
            </DialogTitle>
            <DialogDescription className="text-xs">
              Tirage au sort parmi vos {filteredMovies.length} {isSeries ? (filteredMovies.length > 1 ? 'séries' : 'série') : (filteredMovies.length > 1 ? 'films' : 'film')} à voir
              {selectedCategoryFilter !== 'all' ? ` (${selectedCategoryFilter})` : ''}.
            </DialogDescription>
          </DialogHeader>

          {isRolling ? (
            <div className="py-10 flex flex-col items-center justify-center gap-3">
              <Dices className="h-10 w-10 text-amber-500 animate-spin" />
              <p className="text-xs text-muted-foreground animate-pulse font-medium">Tirage au sort en cours...</p>
            </div>
          ) : rouletteMovie ? (() => {
            const norm = rouletteMovie.toLowerCase().trim();
            const details = movieDetails[rouletteMovie] || Object.entries(movieDetails).find(([k]) => k.toLowerCase().trim() === norm)?.[1];
            const cat = getTitleCategory(rouletteMovie);
            const posterUrl = details?.posterUrl;
            return (
              <div className="space-y-4 py-2">
                <div className="flex gap-3.5 items-start p-3 rounded-xl bg-muted/40 border border-border/60">
                  <div className="w-20 h-28 relative rounded-lg overflow-hidden shrink-0 shadow-md bg-muted">
                    {renderPoster(posterUrl, rouletteMovie, false)}
                  </div>
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <h3 className="font-bold text-sm sm:text-base text-foreground line-clamp-2 leading-tight">
                      {rouletteMovie}
                    </h3>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      {cat && <CategoryBadge category={cat} size="xs" />}
                      {details?.rating && (
                        <span className="inline-flex items-center gap-0.5 text-amber-500 font-bold text-[11px]">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                          {details.rating}/10
                        </span>
                      )}
                      {details?.year && (
                        <span className="text-[11px] text-muted-foreground bg-muted px-1.5 py-0.2 rounded font-medium">
                          {details.year}
                        </span>
                      )}
                      {details?.country && formatCountryCode(details.country) && (
                        <span className="text-[10px] text-muted-foreground">
                          {formatCountryCode(details.country)}
                        </span>
                      )}
                    </div>
                    <p className="text-[11.5px] text-muted-foreground line-clamp-3 leading-relaxed pt-1">
                      Bonne séance ! {type === 'movie' ? 'Ce film' : 'Cette série'} a été tiré{type === 'tv' ? 'e' : ''} au sort pour vous.
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/40">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleSpinRoulette}
                    className="h-8 rounded-xl text-xs font-semibold gap-1.5 border-border/70 hover:bg-muted active:scale-95 transition-all cursor-pointer"
                  >
                    <Dices className="h-3.5 w-3.5 text-amber-500" />
                    <span>Relancer un autre</span>
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      onMarkAsWatched(rouletteMovie);
                      setIsRouletteOpen(false);
                    }}
                    className="h-8 rounded-xl text-xs font-bold gap-1 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/10 active:scale-95 transition-all cursor-pointer"
                    title="Marquer comme vu"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Marquer vu</span>
                  </Button>
                </div>
              </div>
            );
          })() : null}
        </DialogContent>
      </Dialog>

      {editingCategoryMovie && (
        <CategorySelectModal
          isOpen={Boolean(editingCategoryMovie)}
          onOpenChange={(open) => { if (!open) setEditingCategoryMovie(null); }}
          movieTitle={editingCategoryMovie.title}
          currentCategory={editingCategoryMovie.category}
          onSelect={async (newCategory) => {
            const effectiveUid = user?.uid || userProfile?.uid || 'guest';
            const norm = editingCategoryMovie.title.toLowerCase().trim();

            // 1. Mise à jour instantanée du composant local
            setLocalCategories(prev => ({
              ...prev,
              [norm]: newCategory,
            }));

            // 2. Dispatch de l'événement global pour use-auth et autres composants
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('kolyoum_category_updated', {
                detail: {
                  title: editingCategoryMovie.title,
                  category: newCategory,
                  mediaType: type,
                }
              }));
            }

            // 3. Sauvegarde dans IndexedDB et Firestore
            updateMovieCategory(effectiveUid, editingCategoryMovie.title, newCategory, type).catch(e => {
              console.warn('Erreur updateMovieCategory:', e);
            });

            toast({
              title: "Catégorie mise à jour !",
              description: `"${editingCategoryMovie.title}" est classé${type === 'tv' ? 'e' : ''} en « ${newCategory} ».`,
            });
            setEditingCategoryMovie(null);
          }}
        />
      )}

      {selectedSaga && (
        <SagaDetailModal
          isOpen={!!selectedSaga}
          onOpenChange={(open) => { if (!open) setSelectedSaga(null); }}
          sagaId={selectedSaga.id}
          sagaName={selectedSaga.name}
          isCustom={selectedSaga.isCustom}
          fallbackPosterUrl={selectedSaga.posterUrl}
        />
      )}

      {manageSagaMovie && (
        <ManageSagaDialog
          isOpen={!!manageSagaMovie}
          onOpenChange={(open) => { if (!open) setManageSagaMovie(null); }}
          targetMovieTitle={manageSagaMovie.title}
          targetMoviePosterUrl={manageSagaMovie.posterUrl}
        />
      )}

      {movieToDelete && (
        <AlertDialog open={Boolean(movieToDelete)} onOpenChange={(open) => { if (!open) setMovieToDelete(null); }}>
          <AlertDialogContent className="sm:max-w-md rounded-2xl bg-card border border-border text-card-foreground shadow-2xl p-5">
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2 text-base font-bold text-destructive">
                <Trash2 className="h-5 w-5 text-red-500" />
                Supprimer {type === 'movie' ? 'ce film' : 'cette série'} ?
              </AlertDialogTitle>
              <AlertDialogDescription className="text-sm text-muted-foreground leading-relaxed pt-1.5 space-y-2">
                <div>
                  Êtes-vous sûr de vouloir supprimer <strong className="text-foreground">« {movieToDelete} »</strong> {listType === 'seenMovieTitles' || listType === 'seenSeriesTitles' ? 'de vos visionnages' : 'de votre liste'} ?
                </div>
                {(listType === 'seenMovieTitles' || listType === 'seenSeriesTitles') && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-600 dark:text-red-400 font-medium leading-relaxed">
                    ⚠️ Cette œuvre sera définitivement retirée de vos visionnages et <strong>n&apos;apparaîtra plus dans vos duels de classement</strong>.
                  </div>
                )}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="gap-2 sm:gap-2 pt-3 flex flex-row items-center justify-end">
              <AlertDialogCancel
                onClick={() => setMovieToDelete(null)}
                disabled={isUpdating}
                className="h-9 px-4 border-border bg-background hover:bg-muted text-foreground font-semibold cursor-pointer"
              >
                Annuler
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={async () => {
                  if (movieToDelete) {
                    const title = movieToDelete;
                    setMovieToDelete(null);
                    await onRemove(title);
                  }
                }}
                disabled={isUpdating}
                className="h-9 px-4 bg-red-600 hover:bg-red-700 text-white font-bold cursor-pointer shadow-md"
              >
                Supprimer
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}

      {editingDateMovie && (() => {
        const editingNorm = editingDateMovie.title.toLowerCase().trim();
        const editingDetails = movieDetails[editingDateMovie.title] || Object.entries(movieDetails).find(([k]) => k.toLowerCase().trim() === editingNorm)?.[1];
        const editingSeen = seenMoviesData?.find((m: any) => m?.title?.toLowerCase()?.trim() === editingNorm);
        const editingPoster = editingDetails?.posterUrl || editingSeen?.posterUrl;
        const editingYear = editingDetails?.year || editingSeen?.year;

        return (
          <Dialog open={Boolean(editingDateMovie)} onOpenChange={(open) => { if (!open) setEditingDateMovie(null); }}>
            <DialogContent className="sm:max-w-[440px] max-h-[90vh] overflow-hidden flex flex-col rounded-2xl bg-card border border-border shadow-2xl text-card-foreground p-5">
              <DialogHeader className="pb-1">
                <DialogTitle className="flex items-center gap-2 text-base font-bold text-foreground">
                  <Calendar className="h-5 w-5 text-emerald-500" />
                  Date de visionnage
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  Ajuster ou ajouter la date de visionnage pour cette œuvre.
                </DialogDescription>
              </DialogHeader>

              {/* Aperçu miniature de l'œuvre */}
              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-muted/40 border border-border/60 my-1">
                {editingPoster ? (
                  <div className="relative w-10 h-14 rounded-md overflow-hidden shrink-0 border border-border/60 bg-muted">
                    <Image
                      src={editingPoster}
                      alt={editingDateMovie.title}
                      fill
                      sizes="40px"
                      className="object-cover"
                      unoptimized={editingPoster.startsWith('http')}
                    />
                  </div>
                ) : (
                  <div className="w-10 h-14 rounded-md bg-muted flex items-center justify-center shrink-0 text-muted-foreground border border-border/60">
                    {type === 'movie' ? <Film className="h-5 w-5" /> : <Tv className="h-5 w-5" />}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <h4 className="font-bold text-sm text-foreground line-clamp-1 leading-snug">{editingDateMovie.title}</h4>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {editingYear ? `${editingYear} • ` : ''}{type === 'movie' ? 'Film' : 'Série'}
                  </p>
                </div>
              </div>

              <div className="space-y-4 py-2">
                {/* Option Mode Selector */}
                <div className="grid grid-cols-3 gap-1.5 p-1.5 bg-muted/60 dark:bg-muted/40 rounded-xl border border-border text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setEditDateMode('none')}
                    className={`py-2 px-2 rounded-lg transition-all text-center cursor-pointer font-bold ${editDateMode === 'none'
                        ? 'bg-emerald-600 text-white shadow-md'
                        : 'text-muted-foreground hover:text-foreground hover:bg-background/80'
                      }`}
                  >
                    Sans date
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditDateMode('year')}
                    className={`py-2 px-2 rounded-lg transition-all text-center cursor-pointer font-bold ${editDateMode === 'year'
                        ? 'bg-emerald-600 text-white shadow-md'
                        : 'text-muted-foreground hover:text-foreground hover:bg-background/80'
                      }`}
                  >
                    Année approx.
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditDateMode('exact')}
                    className={`py-2 px-2 rounded-lg transition-all text-center cursor-pointer font-bold ${editDateMode === 'exact'
                        ? 'bg-emerald-600 text-white shadow-md'
                        : 'text-muted-foreground hover:text-foreground hover:bg-background/80'
                      }`}
                  >
                    Date précise
                  </button>
                </div>

                {/* Form Input based on mode */}
                {editDateMode === 'none' && (
                  <div className="p-3 rounded-xl bg-muted/30 border border-border/60 text-xs text-muted-foreground leading-relaxed">
                    💡 {type === 'movie' ? 'Le film' : 'La série'} sera conservé{type === 'tv' ? 'e' : ''} dans vos visionnages sans date précise.
                  </div>
                )}

                {editDateMode === 'year' && (
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-foreground">
                      Année approximative :
                    </Label>
                    <Input
                      type="number"
                      placeholder="Ex: 2018, 2022..."
                      value={editApproxYear}
                      onChange={(e) => setEditApproxYear(e.target.value)}
                      className="text-sm bg-background border-input text-foreground focus-visible:ring-emerald-500 h-10"
                      min={1900}
                      max={2100}
                    />
                  </div>
                )}

                {editDateMode === 'exact' && (
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-foreground">
                      Date exacte de visionnage :
                    </Label>
                    <Input
                      type="date"
                      value={editExactDate}
                      onChange={(e) => setEditExactDate(e.target.value)}
                      className="text-sm bg-background border-input text-foreground focus-visible:ring-emerald-500 h-10 cursor-pointer"
                    />
                  </div>
                )}

                {/* Vu au cinéma option */}
                {type === 'movie' && (
                  <div className="pt-1">
                    <label className="flex items-center gap-2.5 p-3 rounded-xl bg-muted/30 border border-border/60 cursor-pointer hover:bg-muted/50 transition-colors">
                      <Checkbox
                        id="edit-cinema-checkbox"
                        checked={editWatchedInCinema}
                        onCheckedChange={(c) => setEditWatchedInCinema(Boolean(c))}
                        className="border-input data-[state=checked]:bg-emerald-600 data-[state=checked]:border-emerald-600 cursor-pointer"
                      />
                      <Clapperboard className="h-4 w-4 text-violet-500 dark:text-violet-400 shrink-0" />
                      <span className="text-xs font-semibold text-foreground">Vu au Cinéma 🍿</span>
                    </label>
                  </div>
                )}
              </div>

              <DialogFooter className="pt-4 border-t border-border/60 gap-2 flex flex-row items-center justify-end">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEditingDateMovie(null)}
                  disabled={isSavingDate}
                  className="h-9 px-4 border-border bg-background hover:bg-muted text-foreground font-semibold cursor-pointer"
                >
                  Annuler
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="h-9 px-5 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-bold shadow-md cursor-pointer transition-all"
                  onClick={handleSaveViewingDate}
                  disabled={isSavingDate}
                >
                  {isSavingDate ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                      Enregistrement...
                    </>
                  ) : (
                    'Enregistrer'
                  )}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        );
      })()}
    </div>
  );
}

export function MovieListSheet({ trigger, title, description, listType, type = 'movie', open, onOpenChange }: MovieListSheetProps) {
  const { user, userProfile } = useAuth();
  const { toast } = useToast();
  const [isClearing, setIsClearing] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [preSelectedMovie, setPreSelectedMovie] = useState<SearchResult | null>(null);
  const [currentDialogMode, setCurrentDialogMode] = useState<'seen' | 'watchlist'>('seen');
  const [movieDetails, setMovieDetails] = useState<Record<string, MovieDetails>>({});
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [removedTitles, setRemovedTitles] = useState<Set<string>>(new Set());

  const isSeenList = listType === 'seenMovieTitles' || listType === 'seenSeriesTitles';
  const addMode: 'seen' | 'watchlist' = isSeenList ? 'seen' : 'watchlist';

  // Fetch movie details logic lifted from MovieListContent
  const seenMoviesData = type === 'movie' ? userProfile?.seenMoviesData : userProfile?.seenSeriesData;
  const movieTitles = useMemo(() => {
    const cleanStr = (s?: any) => String(s || '').toLowerCase().trim().replace(/['’`]/g, "'");
    const raw = userProfile?.[listType];
    const rawTitles = (Array.isArray(raw) ? raw : []).filter((t: any) => typeof t === 'string' && !isTestMovieTitle(t));
    const rejectedSet = new Set([
      ...(listType === 'seenSeriesTitles' || listType === 'seriesToWatch'
        ? (userProfile?.rejectedSeriesTitles || [])
        : (userProfile?.rejectedMovieTitles || [])),
      ...Array.from(removedTitles),
    ].map((t: string) => cleanStr(t)));

    if (listType === 'seenMovieTitles') {
      const fromData = (Array.isArray(userProfile?.seenMoviesData) ? userProfile.seenMoviesData : [])
        .map(m => m?.title)
        .filter((t): t is string => typeof t === 'string' && !isTestMovieTitle(t) && !rejectedSet.has(cleanStr(t)));
      const cinemaVisits = (Array.isArray(userProfile?.visits) ? userProfile.visits : [])
        .filter(v => v && v.category === 'Cinéma' && v.orderedItem && typeof v.orderedItem === 'string' && !isTestMovieTitle(v.orderedItem) && !rejectedSet.has(cleanStr(v.orderedItem)))
        .map(v => v.orderedItem as string);

      const fromRankings: string[] = [];
      if (userProfile?.movieRankings && typeof userProfile.movieRankings === 'object') {
        Object.values(userProfile.movieRankings).forEach((r: any) => {
          if (Array.isArray(r?.rankedTitles)) {
            r.rankedTitles.forEach((t: any) => {
              if (typeof t === 'string' && t.trim() && !isTestMovieTitle(t) && !rejectedSet.has(cleanStr(t))) {
                fromRankings.push(t.trim());
              }
            });
          }
        });
      }
      if (typeof window !== 'undefined') {
        try {
          const allLS = localStorage.getItem('kolyoum_movie_rankings');
          if (allLS) {
            Object.values(JSON.parse(allLS)).forEach((r: any) => {
              if (Array.isArray(r?.rankedTitles)) {
                r.rankedTitles.forEach((t: any) => {
                  if (typeof t === 'string' && t.trim() && !isTestMovieTitle(t) && !rejectedSet.has(cleanStr(t))) {
                    fromRankings.push(t.trim());
                  }
                });
              }
            });
          }
        } catch { }
      }

      return Array.from(new Set([...rawTitles, ...fromData, ...cinemaVisits, ...fromRankings]))
        .filter(t => !rejectedSet.has(cleanStr(t)));
    }
    if (listType === 'seenSeriesTitles') {
      const fromData = (Array.isArray(userProfile?.seenSeriesData) ? userProfile.seenSeriesData : [])
        .map(s => s?.title)
        .filter((t): t is string => typeof t === 'string' && !isTestMovieTitle(t) && !rejectedSet.has(cleanStr(t)));

      const fromRankings: string[] = [];
      if (userProfile?.seriesRankings && typeof userProfile.seriesRankings === 'object') {
        Object.values(userProfile.seriesRankings).forEach((r: any) => {
          if (Array.isArray(r?.rankedTitles)) {
            r.rankedTitles.forEach((t: any) => {
              if (typeof t === 'string' && t.trim() && !isTestMovieTitle(t) && !rejectedSet.has(cleanStr(t))) {
                fromRankings.push(t.trim());
              }
            });
          }
        });
      }
      if (typeof window !== 'undefined') {
        try {
          const allLS = localStorage.getItem('kolyoum_series_rankings');
          if (allLS) {
            Object.values(JSON.parse(allLS)).forEach((r: any) => {
              if (Array.isArray(r?.rankedTitles)) {
                r.rankedTitles.forEach((t: any) => {
                  if (typeof t === 'string' && t.trim() && !isTestMovieTitle(t) && !rejectedSet.has(cleanStr(t))) {
                    fromRankings.push(t.trim());
                  }
                });
              }
            });
          }
        } catch { }
      }

      return Array.from(new Set([...rawTitles, ...fromData, ...fromRankings]))
        .filter(t => !rejectedSet.has(cleanStr(t)));
    }
    if (listType === 'moviesToWatch') {
      const seenSet = new Set([
        ...(userProfile?.seenMovieTitles || []),
        ...((Array.isArray(userProfile?.seenMoviesData) ? userProfile.seenMoviesData : []).map(m => m?.title)),
        ...((Array.isArray(userProfile?.visits) ? userProfile.visits : []).filter(v => v?.category === 'Cinéma' && v?.orderedItem).map(v => v.orderedItem)),
      ].filter((t): t is string => typeof t === 'string' && !!t.trim()).map(t => cleanStr(t)));

      const seenInList = new Set<string>();
      return rawTitles.filter(t => {
        const norm = cleanStr(t);
        if (!norm || rejectedSet.has(norm) || seenSet.has(norm) || seenInList.has(norm)) {
          return false;
        }
        seenInList.add(norm);
        return true;
      });
    }
    if (listType === 'seriesToWatch') {
      const seenSet = new Set([
        ...(userProfile?.seenSeriesTitles || []),
        ...((Array.isArray(userProfile?.seenSeriesData) ? userProfile.seenSeriesData : []).map(s => s?.title)),
      ].filter((t): t is string => typeof t === 'string' && !!t.trim()).map(t => cleanStr(t)));

      const seenInList = new Set<string>();
      return rawTitles.filter(t => {
        const norm = cleanStr(t);
        if (!norm || rejectedSet.has(norm) || seenSet.has(norm) || seenInList.has(norm)) {
          return false;
        }
        seenInList.add(norm);
        return true;
      });
    }
    return rawTitles.filter(t => !rejectedSet.has(cleanStr(t)));
  }, [userProfile, listType, removedTitles]);

  const allTitlesToFetch = useMemo(() => {
    return movieTitles;
  }, [movieTitles]);

  const getMovieViewTimestamp = useCallback((movieTitle: string): number => {
    return resolveMovieViewTimestamp(movieTitle, {
      seenMoviesData,
      movieDetails,
      userProfile,
      isSeries: type === 'tv',
    });
  }, [seenMoviesData, movieDetails, userProfile, type]);

  const fetchMovieDetails = useCallback(async (movieTitle: string) => {
    if (movieDetails[movieTitle]) return;

    setIsLoadingDetails(true);
    try {
      const norm = movieTitle.toLowerCase().trim();
      const seenData = (seenMoviesData as any[] | undefined)?.find((m: any) => m?.title?.toLowerCase()?.trim() === norm);
      let posterUrl = seenData?.posterUrl || undefined;
      let rating = seenData?.rating || undefined;
      let year = seenData?.year || undefined;
      let country: string | undefined = (seenData as any)?.country || undefined;
      let wikipediaUrl: string | undefined;
      let tmdbId: number | undefined;
      let tmdbUrl: string | undefined;
      let collection: MovieCollectionInfo | undefined = seenData?.collection;
      let genres: string[] | undefined = seenData?.genres || (seenData?.category ? [seenData.category] : undefined);
      let synopsis: string | undefined = undefined;

      const response = await fetch('/api/tmdb-movie-details', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: movieTitle, type }),
      });

      if (response.ok) {
        const data = await response.json();
        if (data.movie) {
          rating = rating || data.movie.rating;
          year = year || data.movie.year;
          country = data.movie.countryCode || data.movie.country || country;
          wikipediaUrl = data.movie.wikipediaUrl;
          if (Array.isArray(data.movie.genres) && data.movie.genres.length > 0) {
            genres = data.movie.genres;
          }
          if (data.movie.synopsis) {
            synopsis = data.movie.synopsis;
          }
          if (data.movie.id) {
            tmdbId = data.movie.id;
            tmdbUrl = data.movie.tmdbUrl || `https://www.themoviedb.org/${type === 'tv' ? 'tv' : 'movie'}/${data.movie.id}`;
          }
          if (!posterUrl && data.movie.posterUrl) {
            posterUrl = data.movie.posterUrl;
          }
          if (!collection && data.movie.collection) {
            collection = data.movie.collection;
          }
        }
      }

      // Si toujours pas d'affiche, id TMDB ou genres, recherche TMDb de repli
      if (!posterUrl || !tmdbId || !genres || genres.length === 0) {
        const searchRes = await fetch(`/api/tmdb-search?q=${encodeURIComponent(movieTitle)}&type=${type}`);
        if (searchRes.ok) {
          const searchData = await searchRes.json();
          const match = searchData.results?.[0];
          if (match) {
            if (!tmdbId && match.id) {
              tmdbId = match.id;
              tmdbUrl = `https://www.themoviedb.org/${type === 'tv' ? 'tv' : 'movie'}/${match.id}`;
            }
            if (!posterUrl && match.posterUrl) {
              posterUrl = match.posterUrl;
            }
            if ((!genres || genres.length === 0) && Array.isArray(match.genres)) {
              genres = match.genres;
            }
            if (!synopsis && match.synopsis) {
              synopsis = match.synopsis;
            }
            year = year || match.year;
            rating = rating || match.rating;
            if (match.country) {
              country = country || match.country;
            }
          }
        }
      }

      if (!tmdbUrl && tmdbId) {
        tmdbUrl = `https://www.themoviedb.org/${type === 'tv' ? 'tv' : 'movie'}/${tmdbId}`;
      } else if (!tmdbUrl) {
        tmdbUrl = `https://www.themoviedb.org/search?query=${encodeURIComponent(movieTitle)}`;
      }

      setMovieDetails(prev => ({
        ...prev,
        [movieTitle]: {
          title: movieTitle,
          rating,
          wikipediaUrl,
          tmdbId,
          tmdbUrl,
          year,
          country,
          posterUrl,
          collection,
          genres,
          synopsis,
          viewedAt: seenData?.viewedAt || getMovieViewTimestamp(movieTitle) || undefined,
        }
      }));

      // Rétro-remplissage persistant dans Firestore UNIQUEMENT pour les listes de films/séries déjà vus
      if ((posterUrl || country) && (user?.uid || userProfile?.uid) && (listType === 'seenMovieTitles' || listType === 'seenSeriesTitles')) {
        backfillMoviePosters(user?.uid || userProfile?.uid || 'guest', {
          [movieTitle]: { posterUrl, year, rating, country }
        }, type);
      }
    } catch (error) {
      console.error('Erreur détails:', error);
    } finally {
      setIsLoadingDetails(false);
    }
  }, [movieDetails, seenMoviesData, type, user?.uid, userProfile?.uid, listType]);

  useEffect(() => {
    if (allTitlesToFetch.length > 0) {
      allTitlesToFetch.forEach(title => fetchMovieDetails(title));
    }
  }, [allTitlesToFetch, fetchMovieDetails]);
  const handleMarkAsWatched = async (movieTitle: string) => {
    const details = movieDetails[movieTitle];
    const pseudoMovie: SearchResult = {
      id: -Date.now(),
      title: movieTitle,
      originalTitle: movieTitle,
      year: details?.year || null,
      rating: details?.rating || 0,
      posterUrl: details?.posterUrl || null
    };
    openAddDialog(pseudoMovie, 'seen');
  };

  const handleRemove = async (movieTitle: string) => {
    if (!user) return;
    const cleanStr = (s?: any) => String(s || '').toLowerCase().trim().replace(/['’`]/g, "'");
    const norm = cleanStr(movieTitle);
    const origLower = movieTitle.toLowerCase().trim();
    // 1. Suppression optimiste immédiate : disparition instantanée de la vue (0ms)
    setRemovedTitles(prev => new Set(prev).add(norm).add(origLower));
    toast({ title: `"${movieTitle}" supprimé de la liste.` });

    try {
      await removeMovieFromList(user.uid, listType, movieTitle);
    } catch (error) {
      console.error('Erreur suppression film:', error);
      setRemovedTitles(prev => {
        const next = new Set(prev);
        next.delete(norm);
        next.delete(origLower);
        return next;
      });
      toast({ variant: 'destructive', title: 'Erreur', description: 'Impossible de supprimer cet élément.' });
    }
  };

  const handleClearList = async () => {
    if (!user) return;
    setIsClearing(true);
    try {
      await clearUserMovieList(user.uid, listType);
      toast({ title: "Liste vidée avec succès." });
    } catch (error) {
      console.error(error);
      toast({ variant: 'destructive', title: "Erreur", description: "Impossible de vider la liste." });
    } finally {
      setIsClearing(false);
    }
  };

  const handleAddMovieManually = async (movie: SearchResult, viewedAt: Date, category?: MovieCategory) => {
    if (!user) {
      toast({ variant: 'destructive', title: "Erreur", description: "Vous devez être connecté." });
      return;
    }

    try {
      const wasInWatchlist = (type === 'movie' ? userProfile?.moviesToWatch : userProfile?.seriesToWatch)?.some(
        (t: string) => t.toLowerCase() === movie.title.toLowerCase()
      );

      if (type === 'movie') {
        await addSeenMovieWithDate(user.uid, {
          title: movie.title,
          viewedAt: viewedAt.getTime(),
          posterUrl: movie.posterUrl || undefined,
          year: movie.year || undefined,
          rating: movie.rating || undefined,
          category: category || guessMovieCategory(movie.title, movie.genres, movie.synopsis),
          country: movie.country || undefined,
        });
      } else {
        await addSeenSeriesWithDate(user.uid, {
          title: movie.title,
          viewedAt: viewedAt.getTime(),
          posterUrl: movie.posterUrl || undefined,
          year: movie.year || undefined,
          rating: movie.rating || undefined,
          country: movie.country || undefined,
        });
      }

      if (wasInWatchlist) {
        toast({
          title: `🎬 Transféré depuis 'À voir' !`,
          description: `"${movie.title}" figurait dans votre liste 'À voir'. Il a été automatiquement retiré de 'À voir' et ajouté à vos ${type === 'movie' ? 'films' : 'séries'} vus !`,
          className: "bg-emerald-600 text-white font-bold border-none shadow-lg",
        });
      } else {
        toast({ title: `"${movie.title}" ajouté aux vus.` });
      }

      // Retrouvailles ciné en lecture seule (ne modifie ni les films vus ni leurs dates)
      checkMovieReunionsAfterSeen({
        title: movie.title,
        type: type === 'tv' ? 'tv' : 'movie',
        tmdbId: movie.id,
        year: movie.year,
        country: movie.country,
        viewedAt: viewedAt.getTime(),
        seenItems: (type === 'tv' ? userProfile?.seenSeriesData : userProfile?.seenMoviesData) || [],
      }).catch(() => {});

      // If we are moving from a watchlist, remove any matching case/apostrophe variant
      const normTitle = (s?: string) => (s || '').toLowerCase().trim().replace(/['’`]/g, "'");
      const targetNorm = normTitle(movie.title);
      const matchingMovieWatchlist = (userProfile?.moviesToWatch || []).filter(
        (t: string) => normTitle(t) === targetNorm
      );
      const matchingSeriesWatchlist = (userProfile?.seriesToWatch || []).filter(
        (t: string) => normTitle(t) === targetNorm
      );
      for (const variant of matchingMovieWatchlist) {
        await removeMovieFromList(user.uid, 'moviesToWatch', variant);
      }
      for (const variant of matchingSeriesWatchlist) {
        await removeMovieFromList(user.uid, 'seriesToWatch', variant);
      }
    } catch (error) {
      console.error('Error in handleAddMovieManually:', error);
      toast({ variant: 'destructive', title: "Erreur", description: `Impossible d'ajouter ${type === 'movie' ? 'le film' : 'la série'}.` });
    }
  };

  const handleAddToWatchlist = async (movie: SearchResult) => {
    if (!user) {
      toast({ variant: 'destructive', title: "Erreur", description: "Vous devez être connecté." });
      return;
    }

    try {
      await addItemToWatchlist(user.uid, movie.title, type);
      toast({ title: `"${movie.title}" ajouté à la liste 'À Voir'.` });
    } catch (error) {
      console.error('Error in handleAddToWatchlist:', error);
      toast({ variant: 'destructive', title: "Erreur", description: `Impossible d'ajouter ${type === 'movie' ? 'le film' : 'la série'}.` });
    }
  };

  const openAddDialog = (movie?: SearchResult, overrideMode?: 'seen' | 'watchlist') => {
    if (movie) setPreSelectedMovie(movie);
    else setPreSelectedMovie(null);
    setCurrentDialogMode(overrideMode || addMode);
    setIsAddDialogOpen(true);
  };

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetTrigger asChild>{trigger}</SheetTrigger>
        <SheetContent size="full" className="flex flex-col p-3 sm:p-4 [&>button]:!w-8 [&>button]:!h-8 [&>button>svg]:!w-5 [&>button>svg]:!h-5">
          <SheetHeader>
            <div className="flex justify-between items-start">
              <div>
                <SheetTitle className="flex items-center gap-2 flex-wrap">
                  {type === 'movie' ? <Film className="h-5 w-5" /> : <Tv className="h-5 w-5" />}
                  <span>{title}</span>
                  {movieTitles.length > 0 && (
                    <span className="text-[11px] font-normal text-muted-foreground bg-muted/80 px-2 py-0.5 rounded-full border border-border/50">
                      {movieTitles.length} {type === 'movie' ? (movieTitles.length > 1 ? 'films' : 'film') : (movieTitles.length > 1 ? 'séries' : 'série')}
                    </span>
                  )}
                </SheetTitle>
                <SheetDescription>{description}</SheetDescription>
              </div>
            </div>
          </SheetHeader>
          <MovieListContent
            listType={listType}
            onMarkAsWatched={handleMarkAsWatched}
            onRemove={handleRemove}
            isUpdating={isUpdating}
            onAddManual={openAddDialog}
            type={type}
            movieDetails={movieDetails}
            isLoadingDetails={isLoadingDetails}
            removedTitles={removedTitles}
          />

        </SheetContent>
      </Sheet>

      <AddMovieDialog
        isOpen={isAddDialogOpen}
        onOpenChange={(open) => {
          setIsAddDialogOpen(open);
          if (!open) setPreSelectedMovie(null);
        }}
        onAdd={currentDialogMode === 'seen' ? handleAddMovieManually : handleAddToWatchlist}
        type={type}
        mode={currentDialogMode}
        initialMovie={preSelectedMovie}
      />
    </>
  );
}
