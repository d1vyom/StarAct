"use client";
import { useEffect,useState } from 'react';
import Link from 'next/link';
import { api,type Inquiry,type Page } from '@/lib/api';
import { Button,Card,EmptyState,ErrorNote,LoadingBlock } from '@/components/ui';
export function ThreadList() {
  const [data,setData]=useState<Page<Inquiry>|null>(null);const [error,setError]=useState('');const [page,setPage]=useState(1);const [retry,setRetry]=useState(0);
  useEffect(()=>{let active=true;setData(null);setError('');api.inquiries(`page=${page}`).then(d=>{if(active)setData(d);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[page,retry]);
  return <><ErrorNote>{error}</ErrorNote>{error?<Button onClick={()=>setRetry(n=>n+1)}>Retry inquiries</Button>:!data?<LoadingBlock />:!data.items.length?<EmptyState title="Your next connection starts here." description="Open a marketplace post to discuss supply, demand and delivery privately." action={<Link className="action-link" href="/marketplace">Explore the marketplace</Link>} />:<><ul className="grid gap-4 sm:grid-cols-2">{data.items.map(t=><li key={t.id} className="min-w-0"><Card className="p-6"><p className="eyebrow">Private inquiry</p><Link href={`/inquiries/${t.id}`} className="my-3 flex min-h-11 break-words text-xl font-medium">{t.title}</Link><p className="break-words text-sm text-muted">{t.post_business_name} ↔ {t.responding_business_name}</p></Card></li>)}</ul><nav className="mt-6 flex justify-between" aria-label="Inquiry pages"><Button variant="outline" disabled={page<=1} onClick={()=>setPage(p=>p-1)}>Previous</Button><Button variant="outline" disabled={page*data.page_size>=data.total} onClick={()=>setPage(p=>p+1)}>Next</Button></nav></>}</>;
}
