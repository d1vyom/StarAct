"use client";
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, type PublicBusiness } from '@/lib/api';
import { categoryLabel } from '@/lib/utils';
import { Button, Card, ErrorNote, LoadingBlock, PageHeading, VerificationBadge } from '@/components/ui';
export function BusinessProfile({ id }: { id: number }) {
  const [data, setData] = useState<PublicBusiness | null>(null); const [error, setError] = useState(''); const [retry, setRetry] = useState(0);
  useEffect(() => { let active = true; setError(''); api.getBusiness(id).then(b => { if (active) setData(b); }).catch(e => { if (active) setError(e.status === 404 ? 'This business is unavailable or awaiting team review.' : e.message); }); return () => { active = false; }; }, [id,retry]);
  return <div className="container-page py-12"><Link href="/directory" className="inline-flex min-h-11 items-center text-sm text-muted">← Back to the network</Link>{error ? <><ErrorNote>{error}</ErrorNote><Button className="mt-4" onClick={() => setRetry(n => n+1)}>Retry profile</Button></> : !data ? <LoadingBlock /> : <Card className="mt-5 max-w-3xl p-7 sm:p-10"><VerificationBadge state={data.verification_state} /><PageHeading className="mt-5 break-words" eyebrow={categoryLabel(data.category)} title={data.name} description={`${data.locality ? data.locality+', ' : ''}${data.city}`} /><p className="my-7 whitespace-pre-wrap break-words text-sm leading-7 text-muted">{data.description || 'This business has not added its offerings yet.'}</p>{data.phone ? <a className="action-link" href={`tel:${data.phone}`}>Contact {data.phone}</a> : <p className="text-sm text-muted">Contact details are private. Connect through a marketplace post.</p>}<Link href="/marketplace" className="mt-5 flex min-h-11 items-center text-sm font-semibold">Explore supply &amp; demand →</Link></Card>}</div>;
}
