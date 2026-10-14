"use client";
import {useState} from 'react';
import {PackageOpen} from 'lucide-react';
import type {PhotoDescriptor} from '@/lib/api';
import {cn} from '@/lib/utils';

export function PostPhoto({photo, title, className}: {photo: PhotoDescriptor | null; title: string; className?: string}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const failed = Boolean(photo && failedUrl === photo.url);
  const label = photo ? 'Photo unavailable' : 'No photo added';
  return <div className={cn('relative aspect-[16/9] overflow-hidden bg-canvas', className)}>
    {photo && !failed ? (
      // Access-checked private routes must bypass the shared Next.js image cache.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={photo.url} alt={photo.alt || title} width={photo.width} height={photo.height}
        loading="lazy" decoding="async" className="h-full w-full object-cover" onError={() => setFailedUrl(photo.url)} />
    ) : <div role="img" aria-label={`${title}: ${label}`} className="flex h-full flex-col items-center justify-center gap-3 text-muted">
      <PackageOpen size={30} strokeWidth={1.3} aria-hidden />
      <span className="text-xs">{label}</span>
    </div>}
  </div>;
}
