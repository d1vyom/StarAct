import Link from 'next/link';
import { ArrowUpRight, Building2, MapPin } from 'lucide-react';
import { type PublicBusiness } from '@/lib/api';
import { categoryLabel } from '@/lib/utils';
import { Card, VerificationBadge } from '@/components/ui';
export function BusinessCard({ business: b }: { business: PublicBusiness }) {
  return <Card className="flex h-full min-w-0 flex-col p-6"><div className="flex items-start justify-between gap-3"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-950 text-primary-400  "><Building2 size={20} aria-hidden /></span><VerificationBadge state={b.verification_state} /></div><p className="mt-6 text-xs text-muted">{categoryLabel(b.category)} · {b.type === 'both' ? 'Buy & sell' : b.type === 'buyer' ? 'Buyer' : 'Supplier'}</p><h2 className="mt-2 break-words text-xl font-medium tracking-tight"><Link href={`/businesses/${b.id}`} className="hover:underline">{b.name}</Link></h2><p className="mt-3 flex-1 break-words text-sm leading-7 text-muted">{b.description || 'Explore this local business profile.'}</p><div className="mt-6 flex items-center justify-between gap-3 border-t border-border pt-4"><span className="flex min-w-0 items-start gap-1.5 break-words text-xs text-muted"><MapPin size={14} className="shrink-0" aria-hidden />{b.locality ? `${b.locality}, ` : ''}{b.city || 'Meerut'}</span><Link href={`/businesses/${b.id}`} aria-label={`View ${b.name}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border"><ArrowUpRight size={17} aria-hidden /></Link></div></Card>;
}
