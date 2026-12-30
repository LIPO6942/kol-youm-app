'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import Image from 'next/image';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/use-auth';
import { addWardrobeItem, type WardrobeItem } from '@/lib/firebase/firestore';
import {
  Camera,
  CameraOff,
  Footprints,
  Gem,
  Loader2,
  Milestone,
  Plus,
  Shirt,
  Upload,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const ITEM_TYPE_OPTIONS: Array<{
  value: WardrobeItem['type'];
  label: string;
  icon: typeof Shirt;
}> = [
  { value: 'haut', label: 'Haut', icon: Shirt },
  { value: 'bas', label: 'Bas', icon: Milestone },
  { value: 'chaussures', label: 'Chaussures', icon: Footprints },
  { value: 'accessoires', label: 'Accessoires', icon: Gem },
];

const STYLE_OPTIONS = ['Décontracté', 'Professionnel', 'Chic', 'Sportif'] as const;

interface AddWardrobeItemDialogProps {
  onAdded?: () => void | Promise<void>;
  triggerLabel?: string;
  className?: string;
}

export function AddWardrobeItemDialog({
  onAdded,
  triggerLabel = 'Ajouter un vêtement',
  className,
}: AddWardrobeItemDialogProps) {
  const { user, userProfile, forceProfileRefresh } = useAuth();
  const { toast } = useToast();

  const [isOpen, setIsOpen] = useState(false);
  const [view, setView] = useState<'idle' | 'camera'>('idle');
  const [hasCameraPermission, setHasCameraPermission] = useState<boolean | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [itemType, setItemType] = useState<WardrobeItem['type']>('haut');
  const [itemStyle, setItemStyle] = useState<string>('Décontracté');
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  const resetAll = useCallback(() => {
    setPreviewUrl(null);
    setItemType('haut');
    setItemStyle('Décontracté');
    setView('idle');
    setHasCameraPermission(null);
    setIsUploading(false);
    setIsSaving(false);
    stopCamera();
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [stopCamera]);

  useEffect(() => {
    if (!isOpen) {
      resetAll();
    }
  }, [isOpen, resetAll]);

  const setupCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setHasCameraPermission(true);
    } catch {
      setHasCameraPermission(false);
      toast({
        variant: 'destructive',
        title: 'Accès caméra refusé',
        description: 'Veuillez autoriser la caméra dans les paramètres du navigateur.',
      });
      setView('idle');
    }
  };

  const uploadToCloudinary = async (file: File | Blob) => {
    const preset = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET;
    const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
    if (!preset || !cloudName) {
      toast({
        variant: 'destructive',
        title: 'Configuration manquante',
        description: 'Identifiants Cloudinary publics introuvables.',
      });
      return;
    }

    setIsUploading(true);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', preset);

    try {
      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
        { method: 'POST', body: formData }
      );
      if (!response.ok) {
        const errData = await response.json().catch(() => null);
        throw new Error(errData?.error?.message || 'Échec du téléversement.');
      }
      const { secure_url } = await response.json();
      setPreviewUrl(secure_url);
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Erreur de téléversement',
        description: err?.message || 'Impossible d’envoyer cette image.',
      });
      setPreviewUrl(null);
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast({
        variant: 'destructive',
        title: 'Fichier trop volumineux',
        description: 'Choisissez une image inférieure à 10 Mo.',
      });
      return;
    }
    await uploadToCloudinary(file);
  };

  const handleCapturePhoto = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);
    canvas.toBlob(
      async (blob) => {
        if (blob) await uploadToCloudinary(blob);
      },
      'image/jpeg',
      0.95
    );
    stopCamera();
    setView('idle');
  };

  const handleSave = async () => {
    if (!user?.uid || !previewUrl || isSaving || isUploading) return;
    setIsSaving(true);

    let matchingColors: Array<{ name: string; hex: string }> = [];
    try {
      const analyzeRes = await fetch('/api/analyze-color', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageUrl: previewUrl,
          gender: userProfile?.gender,
        }),
      });
      if (analyzeRes.ok) {
        const data = await analyzeRes.json().catch(() => null);
        if (data?.success && Array.isArray(data?.analysis?.matches)) {
          matchingColors = data.analysis.matches;
        }
      }
    } catch {
      // Sauvegarder la pièce même si l'analyse couleur échoue
    }

    try {
      await addWardrobeItem(user.uid, {
        type: itemType,
        style: itemStyle,
        photoDataUri: previewUrl,
        matchingColors,
      });
      await forceProfileRefresh();
      await onAdded?.();
      toast({
        title: 'Vêtement ajouté !',
        description: 'Votre pièce est prête dans Ma Garde-Robe Virtuelle.',
      });
      setIsOpen(false);
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Erreur d’enregistrement',
        description: err?.message || 'Impossible d’ajouter cet article.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!isSaving) setIsOpen(open); }}>
      <DialogTrigger asChild>
        <Button type="button" className={cn('gap-1.5 rounded-full font-semibold cursor-pointer', className)}>
          <Plus className="h-4 w-4" />
          <span>{triggerLabel}</span>
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-[440px] max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Ajouter un vêtement</DialogTitle>
          <DialogDescription>
            Importez ou photographiez une pièce pour l’ajouter directement à votre garde-robe virtuelle (et pouvoir la transformer avec l’IA).
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="flex-1 pr-2 -mr-2">
          <div className="space-y-5 py-2">
            {view === 'camera' ? (
              <div className="space-y-3">
                <div className="relative aspect-square w-full rounded-xl border bg-muted overflow-hidden">
                  <video ref={videoRef} className="w-full h-full object-cover" autoPlay playsInline muted />
                  {hasCameraPermission === false && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 text-white p-4 text-center">
                      <CameraOff className="h-9 w-9 mb-2" />
                      <p className="font-bold text-sm">Accès caméra requis</p>
                    </div>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button type="button" onClick={handleCapturePhoto} className="flex-1" disabled={!hasCameraPermission || isUploading}>
                    Capturer
                  </Button>
                  <Button type="button" variant="outline" onClick={() => { stopCamera(); setView('idle'); }}>
                    Annuler
                  </Button>
                </div>
              </div>
            ) : !previewUrl ? (
              <div className="space-y-3">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full h-20 rounded-xl gap-2 text-sm font-semibold cursor-pointer"
                  disabled={isUploading}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {isUploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
                  <span>{isUploading ? 'Téléversement...' : 'Importer une photo'}</span>
                </Button>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  className="hidden"
                  accept="image/png, image/jpeg, image/webp"
                />
                <Button
                  type="button"
                  variant="outline"
                  className="w-full h-20 rounded-xl gap-2 text-sm font-semibold cursor-pointer"
                  disabled={isUploading}
                  onClick={() => {
                    setView('camera');
                    setupCamera();
                  }}
                >
                  <Camera className="h-5 w-5" />
                  <span>Prendre une photo</span>
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="relative aspect-square w-full max-h-[260px] mx-auto rounded-xl border bg-muted overflow-hidden">
                  {(isUploading || isSaving) && (
                    <div className="absolute inset-0 bg-background/80 flex flex-col items-center justify-center gap-2 z-20">
                      <Loader2 className="h-7 w-7 animate-spin text-primary" />
                      <span className="text-xs font-medium">
                        {isUploading ? 'Téléversement...' : 'Analyse des couleurs & sauvegarde...'}
                      </span>
                    </div>
                  )}
                  <Image src={previewUrl} alt="Aperçu du vêtement" fill className="object-contain" />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={isSaving}
                    className="absolute top-2 right-2 h-7 w-7 rounded-full bg-background/80 hover:bg-background"
                    onClick={() => {
                      setPreviewUrl(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Catégorie
                  </Label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {ITEM_TYPE_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      const active = itemType === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setItemType(opt.value)}
                          className={cn(
                            'flex flex-col items-center justify-center rounded-xl border-2 p-2.5 h-16 text-xs font-semibold transition-all cursor-pointer',
                            active
                              ? 'border-primary bg-primary/10 text-primary'
                              : 'border-muted bg-popover hover:bg-muted/60 text-foreground'
                          )}
                        >
                          <Icon className="h-4 w-4 mb-1" />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Style
                  </Label>
                  <div className="flex flex-wrap gap-2">
                    {STYLE_OPTIONS.map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setItemStyle(st)}
                        className={cn(
                          'px-3 py-1.5 rounded-full border text-xs font-semibold transition-all cursor-pointer',
                          itemStyle === st
                            ? 'bg-primary text-primary-foreground border-primary'
                            : 'bg-muted/50 hover:bg-muted border-border text-foreground'
                        )}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </ScrollArea>

        <DialogFooter className="pt-3 border-t">
          <Button
            type="button"
            disabled={!previewUrl || isUploading || isSaving}
            onClick={handleSave}
            className="w-full font-bold cursor-pointer"
          >
            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Enregistrer dans ma garde-robe
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
