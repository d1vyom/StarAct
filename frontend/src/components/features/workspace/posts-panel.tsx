"use client";
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {api,type MarketplacePost,type Page} from '@/lib/api';
import {Button,Card,EmptyState,ErrorNote,LoadingBlock} from '@/components/ui';
export function PostsPanel(){
 const [data,setData]=useState<Page<MarketplacePost>|null>(null),[error,setError]=useState(''),[page,setPage]=useState(1);
 useEffect(()=>{let active=true;setData(null);setError('');api.ownPosts(`page=${page}`).then(d=>{if(active)setData(d);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[page]);
 return <><Link href="/marketplace/new" className="action-link mb-6">Post supply or demand</Link>{error?<ErrorNote>{error} Use Refresh workspace to retry.</ErrorNote>:!data?<LoadingBlock/>:!data.items.length?<EmptyState title="Your opportunities start here." description="Create a private draft while your business awaits review."/>:<><ul className="grid gap-4 sm:grid-cols-2">{data.items.map(p=><li key={p.id} className="min-w-0"><Card className="p-6"><p className="eyebrow">{p.kind} · {p.visibility} · {p.post_state}</p><Link href={`/marketplace/${p.id}`} className="my-3 flex min-h-11 break-words text-xl font-medium">{p.title||p.description.slice(0,80)}</Link><p className="text-sm text-muted">{p.quantity} {p.unit}</p></Card></li>)}</ul><nav aria-label="Owned post pages" className="mt-6 flex justify-between"><Button variant="outline" disabled={page<=1} onClick={()=>setPage(p=>p-1)}>Previous</Button><Button variant="outline" disabled={page*data.page_size>=data.total} onClick={()=>setPage(p=>p+1)}>Next</Button></nav></>}</>;
}
