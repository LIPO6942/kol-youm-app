'use client';

import React, { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Loader2, PlayCircle, ExternalLink, Film } from 'lucide-react';

interface TrailerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  movie: {
    id?: string | number;
    title: string;
    year?: number;
  } | null;
  type?: 'movie' | 'tv';
}

interface TrailerResult {
  videoKey: string | null;
  videoName?: string;
  language?: string;
  youtubeEmbedUrl?: string;
  youtubeWatchUrl?: string;
  youtubeSearchUrl: string;
}

export function TrailerModal({
  open,
  onOpenChange,
  movie,
  type = 'movie',
}: TrailerModalProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [trailerData, setTrailerData] = useState<TrailerResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !movie?.title) {
      setTrailerData(null);
      setError(null);
      return;
    }

    let isMounted = true;
    const fetchTrailer = async () => {
      setIsLoading(true);
      setError(null);
      setTrailerData(null);

      try {
        const res = await fetch('/api/tmdb-trailer', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: movie.id,
            title: movie.title,
            year: movie.year,
            type,
          }),
        });

        const data = await res.json();
        if (!isMounted) return;

        if (data?.success) {
          setTrailerData(data);
        } else {
          setError(data?.error || 'Impossible de charger la bande-annonce.');
        }
      } catch {
        if (isMounted) {
          setError('Erreur réseau lors du chargement de la bande-annonce.');
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    fetchTrailer();
    return () => {
      isMounted = false;
    };
  }, [open, movie?.id, movie?.title, movie?.year, type]);

  const fallbackSearchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `${movie?.title || ''} ${type === 'tv' ? 'série' : 'film'} bande annonce`
  )}`;

  const externalYoutubeUrl =
    trailerData?.youtubeWatchUrl || trailerData?.youtubeSearchUrl || fallbackSearchUrl;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] sm:max-w-2xl p-0 overflow-hidden rounded-2xl border border-border/70 bg-background/95 backdrop-blur-xl shadow-2xl">
        <DialogHeader className="px-5 pt-5 pb-3 border-b border-border/50 text-left">
          <DialogTitle className="flex items-center gap-2 text-base sm:text-lg font-bold leading-snug pr-6">
            <PlayCircle className="h-5 w-5 text-red-500 shrink-0" />
            <span className="truncate">Bande-annonce : {movie?.title}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {trailerData?.videoName
              ? `${trailerData.videoName} (${trailerData.language === 'fr' ? 'VF/VOSTFR' : 'VO'})`
              : movie?.year
                ? `Sortie : ${movie.year}`
                : 'Aperçu vidéo sans quitter Kol Youm'}
          </DialogDescription>
        </DialogHeader>

        <div className="p-4 sm:p-5">
          {isLoading ? (
            <div className="aspect-video w-full rounded-xl bg-muted/50 border flex flex-col items-center justify-center gap-2.5 text-muted-foreground">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <span className="text-xs sm:text-sm font-medium">Recherche de la bande-annonce...</span>
            </div>
          ) : trailerData?.videoKey && trailerData.youtubeEmbedUrl ? (
            <div className="aspect-video w-full rounded-xl overflow-hidden bg-black border border-border/50 shadow-inner">
              <iframe
                src={trailerData.youtubeEmbedUrl}
                title={`Bande-annonce ${movie?.title}`}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : (
            <div className="aspect-video w-full rounded-xl bg-muted/40 border border-dashed flex flex-col items-center justify-center text-center p-6 gap-3">
              <Film className="h-10 w-10 text-muted-foreground/50" />
              <div className="space-y-1 max-w-sm">
                <p className="text-sm font-semibold text-foreground">
                  {error || 'Aucune bande-annonce intégrée disponible sur TMDb'}
                </p>
                <p className="text-xs text-muted-foreground">
                  Vous pouvez lancer directement la recherche YouTube pour regarder le trailer en 1 clic.
                </p>
              </div>
              <Button asChild variant="default" size="sm" className="rounded-full gap-2 mt-1">
                <a href={externalYoutubeUrl} target="_blank" rel="noopener noreferrer">
                  <PlayCircle className="h-4 w-4" />
                  <span>Voir sur YouTube</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </Button>
            </div>
          )}
        </div>

        <DialogFooter className="px-5 py-3 bg-muted/20 border-t border-border/50 flex-row items-center justify-between gap-2">
          <a
            href={externalYoutubeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Ouvrir sur YouTube</span>
          </a>

          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Fermer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
