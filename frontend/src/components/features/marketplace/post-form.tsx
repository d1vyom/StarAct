"use client";
import {useEffect, useRef, useState} from 'react';
import Link from 'next/link';
import {api, ApiError, type MarketplacePost, type OwnedBusiness, type PostInput} from '@/lib/api';
import {Button, Card, EmptyState, ErrorNote, Field, Input, LoadingBlock, Select, SuccessNote, Textarea} from '@/components/ui';
import {PostPhotoField} from './post-photo-field';

export function PostForm({initial, defaultKind = 'demand', onSaved}: {
  initial?: MarketplacePost; defaultKind?: PostInput['kind']; onSaved?: (post: MarketplacePost) => void;
}) {
  const [businesses, setBusinesses] = useState<OwnedBusiness[]>([]);
  const [categories, setCategories] = useState<{key: string; label: string}[]>([]);
  const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [saved, setSaved] = useState<MarketplacePost | null>(initial || null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<'saving' | 'uploading' | 'removing' | null>(null);
  const [photoError, setPhotoError] = useState<{message: string; upload: boolean} | null>(null);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [uncertainSave, setUncertainSave] = useState(false);
  const [notice, setNotice] = useState('');
  const working = useRef(false); const mounted = useRef(true);
  useEffect(() => {mounted.current = true; return () => {mounted.current = false;};}, []);
  useEffect(() => {
    let active = true; setLoading(true); setError('');
    Promise.all([api.ownBusinesses(), api.categories()]).then(([owned, choices]) => {
      if (active) {setBusinesses(owned.items); setCategories(choices);}
    }).catch(e => {if (active) setError(e.message);})
      .finally(() => {if (active) setLoading(false);});
    return () => {active = false;};
  }, [retry]);
  const locked = saved?.kind === 'demand' && saved.status === 'ordered';
  const isBusy = busy !== null;
  function retain(post: MarketplacePost) {
    if (mounted.current) {setSaved(post); onSaved?.(post);}
    return post;
  }
  function reportPhoto(error: unknown, upload: boolean) {
    if (!mounted.current) return;
    setPhotoError({message: error instanceof Error ? error.message : 'Photo update unavailable. Retry shortly.', upload});
    if (error instanceof ApiError && error.status === 409) setNeedsRefresh(true);
  }
  function finish() {working.current = false; if (mounted.current) setBusy(null);}
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working.current || uncertainSave || needsRefresh || locked) return;
    const form = new FormData(event.currentTarget);
    const value = (key: string) => String(form.get(key) || '').trim();
    working.current = true; setBusy('saving'); setError(''); setPhotoError(null); setNotice('');
    let result = saved;
    const expectedPhotoVersion = saved?.photo?.version || null;
    try {
      const details = {title: value('title'), description: value('description'), quantity: value('quantity'),
        unit: value('unit'), category: value('category'), visibility: value('visibility') as PostInput['visibility'],
        locality: value('locality'), indicative_price: value('indicative_price') || null, availability: value('availability')};
      if (saved) {
        const changes = Object.fromEntries(Object.entries(details).filter(([key, value]) =>
          value !== saved[key as keyof typeof details]));
        if (Object.keys(changes).length) result = retain(await api.editPost(saved.id, changes));
      } else result = retain(await api.createPost({
        ...details, business_id: Number(value('business_id')), kind: value('kind') as PostInput['kind']}));
      if (!result) return;
      if (!mounted.current) return;
      if (file) {
        setBusy('uploading');
        try {result = retain(await api.uploadPostPhoto(result.id, file, expectedPhotoVersion));}
        catch (error) {reportPhoto(error, true); return;}
      }
      if (mounted.current) location.assign('/marketplace/' + result.id);
    } catch (error) {
      if (!mounted.current) return;
      const ambiguous = !result && (!(error instanceof ApiError) || error.status === 0 || error.status >= 500);
      if (ambiguous) {
        setUncertainSave(true); setError('We could not confirm whether this listing was saved.');
      } else setError(error instanceof Error ? error.message : 'Could not save this post. Retry.');
    } finally {finish();}
  }
  async function retryPhoto() {
    if (!saved || !file || working.current || needsRefresh || locked) return;
    working.current = true; setBusy('uploading'); setPhotoError(null);
    try {
      const result = retain(await api.uploadPostPhoto(saved.id, file, saved.photo?.version || null));
      if (mounted.current) location.assign('/marketplace/' + result.id);
    } catch (error) {reportPhoto(error, true);} finally {finish();}
  }
  async function removePhoto() {
    if (!saved?.photo || working.current || needsRefresh || locked) return;
    working.current = true; setBusy('removing'); setPhotoError(null); setNotice('');
    try {
      retain(await api.removePostPhoto(saved.id, saved.photo.version));
      if (mounted.current) setNotice('Photo removed.');
    } catch (error) {reportPhoto(error, false);} finally {finish();}
  }
  if (loading) return <LoadingBlock label="Loading your businesses…" />;
  if (error && !businesses.length) return <><ErrorNote>{error}</ErrorNote><Button onClick={() => setRetry(n => n+1)} className="mt-4">Retry setup</Button></>;
  if (!businesses.length) return <EmptyState title="Start with your business." description="Add a business profile. You can save a private draft while waiting for team review." action={<Link href="/register" className="action-link">Add business details</Link>} />;
  return <Card className="p-5 sm:p-8">
    <ErrorNote>{error}</ErrorNote>
    {uncertainSave && <div className="my-4"><p className="text-sm text-muted">Check your workspace before creating another listing.</p><Link href="/workspace/posts" className="action-link mt-3">Check saved listings</Link></div>}
    {saved && <p className="text-sm text-muted">{saved.kind === 'supply' ? 'Supply listing' : 'Demand listing'} · {saved.business?.name || 'Your business'}</p>}
    {locked && <p role="status" className="mt-3 text-sm text-muted">Manage the linked order before changing this demand.</p>}
    <form onSubmit={submit} aria-label="Listing details">
      <fieldset disabled={isBusy || needsRefresh || locked} className="mt-4 grid min-w-0 gap-5 sm:grid-cols-2">
        {!saved && <>
          <Field htmlFor="owner-business" label="Your business"><Select id="owner-business" name="business_id" defaultValue={businesses[0].id}>{businesses.map(b => <option key={b.id} value={b.id}>{b.name}{b.verification_state !== 'verified' ? ' · pending review' : ''}</option>)}</Select></Field>
          <Field htmlFor="new-kind" label="Post kind"><Select id="new-kind" name="kind" defaultValue={defaultKind}><option value="demand">Demand — what you need</option><option value="supply">Supply — what you offer</option></Select></Field>
        </>}
        <Field htmlFor="new-title" label="Title" className="sm:col-span-2"><Input id="new-title" name="title" defaultValue={initial?.title} minLength={5} maxLength={160} required /></Field>
        <Field htmlFor="new-description" label="Description" className="sm:col-span-2"><Textarea id="new-description" name="description" defaultValue={initial?.description} rows={5} minLength={10} maxLength={2000} required /></Field>
        <PostPhotoField file={file} onFileChange={value => {setFile(value); setPhotoError(null); setNotice('');}} photo={saved?.photo || null} busy={isBusy || needsRefresh || Boolean(locked)} onRemove={removePhoto} />
        <Field htmlFor="new-quantity" label="Quantity"><Input id="new-quantity" name="quantity" defaultValue={initial?.quantity} minLength={1} maxLength={120} required /></Field>
        <Field htmlFor="new-unit" label="Unit"><Input id="new-unit" name="unit" defaultValue={initial?.unit} placeholder="kg, pieces, hours…" minLength={1} maxLength={40} required /></Field>
        <Field htmlFor="new-category" label="Category"><Select id="new-category" name="category" defaultValue={initial?.category || 'general'}>{categories.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}</Select></Field>
        <Field htmlFor="new-locality" label="Locality"><Input id="new-locality" name="locality" defaultValue={initial?.locality || businesses[0]?.locality} minLength={2} maxLength={120} required /></Field>
        <Field htmlFor="new-price" label="Indicative amount (₹, optional)" hint="A starting point for negotiation, not a payment."><Input id="new-price" name="indicative_price" type="number" min={0} max="999999999999.99" step=".01" defaultValue={initial?.indicative_price ?? ''} /></Field>
        <Field htmlFor="new-availability" label="Availability (optional)"><Input id="new-availability" name="availability" defaultValue={initial?.availability} maxLength={160} placeholder="Timeline, schedule or stock window" /></Field>
        <Field htmlFor="new-visibility" label="Visibility" hint="Public posts require a team-verified business."><Select id="new-visibility" name="visibility" defaultValue={initial?.visibility || 'private'}><option value="private">Private — only in your workspace</option><option value="public">Public — on the marketplace</option></Select></Field>
        <div className="sm:col-span-2">
          <SuccessNote>{notice}</SuccessNote>
          {photoError && <div className="mb-4">
            <p className="mb-2 text-sm font-medium">{photoError.upload ? 'Your listing was saved, but its photo could not be uploaded.' : 'Could not confirm photo removal. Open the saved listing to check.'}</p>
            <ErrorNote>{photoError.message}</ErrorNote>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              {photoError.upload && file && <Button disabled={isBusy || needsRefresh} onClick={retryPhoto}>Retry photo</Button>}
              {saved && <a href={'/marketplace/'+saved.id} className="inline-flex min-h-11 items-center rounded text-sm text-primary-400 underline">Open saved listing</a>}
            </div>
          </div>}
          <p className="mb-5 text-xs leading-6 text-muted">Demand posts can find relevant verified suppliers. Only you see these matches. Trade pricing stays between businesses.</p>
          <Button type="submit" disabled={isBusy || uncertainSave || needsRefresh || locked}>{busy === 'saving' ? 'Saving…' : busy === 'uploading' ? 'Uploading photo…' : 'Save post'}</Button>
          {busy === 'removing' && <p role="status" className="mt-3 text-sm text-muted">Removing photo…</p>}
        </div>
      </fieldset>
    </form>
  </Card>;
}
