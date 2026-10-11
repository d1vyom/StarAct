"use client";
import {useState} from 'react';
import {useRouter,useSearchParams} from 'next/navigation';
import Link from 'next/link';
import {api} from '@/lib/api';
import {Button,ErrorNote,PageHeading} from '@/components/ui';
import {Overview} from './overview';
import {BusinessesPanel} from './businesses-panel';
import {PostsPanel} from './posts-panel';
import {InquiriesPanel} from './inquiries-panel';
import {OrdersPanel} from './orders-panel';
const tabs=['overview','businesses','posts','inquiries','orders'] as const;
export function WorkspaceShell(){
  const search=useSearchParams(),router=useRouter();
  const tab=tabs.find(t=>t===search.get('tab'))||'overview';
  const [revision,setRevision]=useState(0),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  async function signOut(){setBusy(true);setError('');try{await api.auth('sign-out');router.replace('/sign-in');router.refresh();}catch(e){setError(e instanceof Error?e.message:'Could not sign out. Retry.');}finally{setBusy(false);}}
  return <div className="container-page py-10 sm:py-16"><PageHeading eyebrow="Your workspace" title="Your local business, connected." description="Manage your profiles, opportunities and private trades in one place." actions={<div className="flex flex-wrap gap-3"><Button variant="outline" onClick={()=>setRevision(n=>n+1)}>Refresh workspace</Button><Button variant="ghost" disabled={busy} onClick={signOut}>Sign out</Button></div>}/><ErrorNote className="mt-4">{error}</ErrorNote><nav aria-label="Workspace" className="my-8 flex flex-wrap gap-2 border-b border-border pb-4">{tabs.map(t=><Link key={t} href={`/workspace?tab=${t}`} aria-current={t===tab?'page':undefined} className={`inline-flex min-h-11 items-center rounded-full px-5 text-sm font-medium capitalize ${t===tab?'bg-ink text-ice dark:bg-ice dark:text-ink':'bg-surface text-muted'}`}>{t[0].toUpperCase()+t.slice(1)}</Link>)}<Link href="/transport" className="inline-flex min-h-11 items-center px-5 text-sm font-medium">Delivery jobs →</Link></nav><section key={`${tab}-${revision}`} aria-label={`${tab} panel`}>{tab==='overview'?<Overview/>:tab==='businesses'?<BusinessesPanel/>:tab==='posts'?<PostsPanel/>:tab==='inquiries'?<InquiriesPanel/>:<OrdersPanel/>}</section></div>;
}
