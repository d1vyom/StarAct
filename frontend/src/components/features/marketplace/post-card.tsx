import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { type MarketplacePost } from '@/lib/api';
import { categoryLabel, formatINR } from '@/lib/utils';
import { Badge, Card } from '@/components/ui';
export function PostCard({ post: p }: { post: MarketplacePost }) {
  return <Card className="flex h-full min-w-0 flex-col p-6"><div className="flex flex-wrap items-center justify-between gap-2"><Badge tone={p.kind === 'supply' ? 'primary' : 'info'}>{p.kind === 'supply' ? 'Supply' : 'Demand'}</Badge><span className="text-xs text-muted">{categoryLabel(p.category)}</span></div><h2 className="mt-5 break-words text-xl font-medium tracking-tight"><Link href={`/marketplace/${p.id}`} className="hover:underline">{p.title}</Link></h2><p className="mt-3 line-clamp-3 break-words text-sm leading-7 text-muted">{p.description}</p><p className="my-5 text-sm font-medium">{p.quantity} {p.unit}{p.indicative_price !== null && <> · {formatINR(Number(p.indicative_price))} indicative</>}</p><div className="mt-auto flex items-center justify-between gap-3 border-t border-border pt-4"><div className="min-w-0"><p className="break-words text-sm">{p.business?.name || 'Business requirement'}</p><p className="mt-1 break-words text-xs text-muted">{p.locality || 'Meerut'} · {p.visibility === 'private' ? 'Private' : 'Public'} · {p.post_state}</p></div><Link href={`/marketplace/${p.id}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border" aria-label={`View ${p.title}`}><ArrowUpRight size={17} aria-hidden /></Link></div></Card>;
}
