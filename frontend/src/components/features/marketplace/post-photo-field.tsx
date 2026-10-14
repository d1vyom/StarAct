"use client";
import {useEffect, useRef, useState} from 'react';
import type {PhotoDescriptor} from '@/lib/api';
import {Button, ErrorNote, Field, Input} from '@/components/ui';
import {PostPhoto} from './post-photo';

export function PostPhotoField({file, onFileChange, photo, busy, onRemove}: {
  file: File | null; onFileChange: (file: File | null) => void;
  photo: PhotoDescriptor | null; busy: boolean; onRemove?: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<{file: File; url: string} | null>(null);
  const [error, setError] = useState('');
  useEffect(() => () => {if (preview) URL.revokeObjectURL(preview.url);}, [preview]);
  function clear() {
    setPreview(null); setError(''); onFileChange(null);
    if (input.current) input.current.value = '';
  }
  function choose(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = event.currentTarget.files?.[0];
    if (!selected) {clear(); return;}
    const problem = !['image/jpeg', 'image/png', 'image/webp'].includes(selected.type)
      ? 'Choose a JPEG, PNG or WebP photo.'
      : selected.size > 5*1024*1024 ? 'Choose a photo no larger than 5 MiB.' : '';
    if (problem) {clear(); setError(problem); return;}
    setError(''); setPreview({file: selected, url: URL.createObjectURL(selected)}); onFileChange(selected);
  }
  const source = preview?.file === file ? preview?.url : null;
  return <Field htmlFor="listing-photo" label="Listing photo (optional)" className="sm:col-span-2">
    <Input ref={input} id="listing-photo" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy}
      aria-describedby="listing-photo-hint" aria-invalid={Boolean(error)} onChange={choose}
      className="!h-auto min-h-12 py-2 file:mr-3 file:rounded-lg file:border-0 file:bg-primary-600 file:px-3 file:py-2 file:text-sm file:font-medium file:text-ink" />
    <p id="listing-photo-hint" className="mt-2 text-xs leading-6 text-muted">JPEG, PNG or WebP, up to 5 MiB. Choose a still photo for this listing.</p>
    <ErrorNote>{error}</ErrorNote>
    {source && <div className="mt-4">
      {/* Local object URLs never go through a server image cache. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={source} alt="Selected listing photo" className="max-h-64 w-full rounded-xl border border-border bg-canvas object-contain" />
      <p className="mt-2 break-all text-xs text-muted">{file?.name}{photo ? ' · Your current photo stays until this replacement is saved.' : ''}</p>
      <Button variant="outline" disabled={busy} onClick={clear} className="mt-3">Clear selected photo</Button>
    </div>}
    {!file && photo && <div className="mt-4"><PostPhoto photo={photo} title="Current listing photo" className="max-w-md rounded-xl" />
      <Button variant="outline" disabled={busy} onClick={onRemove} className="mt-3">Remove photo</Button>
    </div>}
  </Field>;
}
