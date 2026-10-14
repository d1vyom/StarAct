import Link from 'next/link';
import {ArrowRight, IndianRupee, MapPin} from 'lucide-react';
import type {MarketplacePost} from '@/lib/api';
import {categoryLabel, formatINR} from '@/lib/utils';
import {Badge, Card, VerificationBadge} from '@/components/ui';
import {PostPhoto} from './post-photo';

export function PostCard({post}: {post: MarketplacePost}) {
  const amount = post.indicative_price != null && post.indicative_price !== '' && Number.isFinite(Number(post.indicative_price)) ? Number(post.indicative_price) : null;
  return <Card className="flex h-full min-w-0 flex-col overflow-hidden">
    <div className="relative"><PostPhoto photo={post.photo} title={post.title} />
      <div className="absolute left-3 top-3"><Badge tone={post.kind === 'supply' ? 'primary' : 'info'}>{post.kind === 'supply' ? 'Supply' : 'Demand'}</Badge></div>
    </div>
    <div className="flex flex-1 flex-col p-5">
      <h2 className="line-clamp-2 break-words text-lg font-semibold leading-6 tracking-tight"><Link href={'/marketplace/'+post.id} className="rounded hover:underline">{post.title}</Link></h2>
      <p className="mt-1.5 line-clamp-1 break-words text-sm text-muted">{post.business?.name || 'Business requirement'}</p>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted">
        <span className="inline-flex min-w-0 items-center gap-1.5"><MapPin size={16} className="shrink-0" aria-hidden /><span className="break-words">{post.locality || 'Meerut'}</span></span>
        {post.business && <VerificationBadge state={post.business.verification_state} />}
        <span className="line-clamp-2 min-w-0 max-w-full break-words">{post.quantity} {post.unit} · {categoryLabel(post.category)}</span>
      </div>
      <p className="mb-3 mt-3 line-clamp-3 break-words text-sm leading-6 text-muted">{post.description}</p>
      {post.owner_id && <p className="mb-3 text-xs text-muted">{post.visibility === 'private' ? 'Private' : 'Public'} · {post.post_state}</p>}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 border-t border-border pt-2">
        <div className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold">
          {amount == null ? <><IndianRupee size={18} aria-hidden /><span>Price on request</span></> : <span>{formatINR(amount)} <span className="font-normal text-muted">indicative</span></span>}
        </div>
        <Link href={'/marketplace/'+post.id} aria-label={'View listing: '+post.title} className="inline-flex min-h-11 items-center gap-2 rounded text-sm hover:text-primary-400">View listing <ArrowRight size={17} aria-hidden /></Link>
      </div>
    </div>
  </Card>;
}
