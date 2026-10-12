"use client";
import {useState} from 'react';
import {useRouter,useSearchParams} from 'next/navigation';
import Link from 'next/link';
import {Building2,ClipboardList,Home,MessagesSquare,Package,Plus,Truck} from 'lucide-react';
import {api} from '@/lib/api';
import {Button,ErrorNote,PageHeading} from '@/components/ui';
import {Overview} from './overview';
import {BusinessesPanel} from './businesses-panel';
import {PostsPanel} from './posts-panel';
import {InquiriesPanel} from './inquiries-panel';
import {OrdersPanel} from './orders-panel';
const tabs=[{value:'overview',label:'Overview',icon:Home},{value:'businesses',label:'Businesses',icon:Building2},{value:'posts',label:'Listings',icon:ClipboardList},{value:'inquiries',label:'Messages',icon:MessagesSquare},{value:'orders',label:'Orders',icon:Package}] as const;
export function WorkspaceShell(){
  const search=useSearchParams(),router=useRouter();
  const tab=tabs.find(t=>t.value===search.get('tab'))?.value||'overview';
  const [revision,setRevision]=useState(0),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  async function signOut(){setBusy(true);setError('');try{await api.auth('sign-out');router.replace('/sign-in');router.refresh();}catch(e){setError(e instanceof Error?e.message:'Could not sign out. Retry.');}finally{setBusy(false);}}
  return <div className="container-page grid gap-8 py-8 lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-10 lg:py-10">
    <aside className="min-w-0 lg:border-r lg:border-border lg:pr-6"><div className="lg:sticky lg:top-28">
      <nav aria-label="Workspace" className="flex gap-2 overflow-x-auto pb-3 lg:flex-col lg:overflow-visible lg:pb-0">{tabs.map(({value,label,icon:Icon})=><Link key={value} href={`/workspace?tab=${value}`} aria-current={value===tab?'page':undefined} className={`flex min-h-12 shrink-0 items-center gap-3 whitespace-nowrap rounded-xl border px-3 text-sm font-medium ${value===tab?'border-primary-900 bg-primary-950 text-primary-500':'border-transparent text-muted hover:bg-stone-800'}`}><Icon size={19} strokeWidth={1.7} aria-hidden/>{label}</Link>)}<Link href="/transport" className="flex min-h-12 shrink-0 items-center gap-3 whitespace-nowrap rounded-xl px-3 text-sm text-muted hover:bg-stone-800"><Truck size={19} strokeWidth={1.7} aria-hidden/>Vehicles &amp; jobs</Link></nav>
      <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4 lg:mt-10 lg:flex-col lg:items-start"><Button variant="ghost" onClick={()=>setRevision(n=>n+1)}>Refresh workspace</Button><Button variant="ghost" disabled={busy} onClick={signOut}>Sign out</Button></div>
    </div></aside>
    <div className="min-w-0"><PageHeading eyebrow="Your workspace" title="Keep your business moving." description="Manage your listings, conversations and local deliveries." actions={<Link href="/marketplace/new" className="action-link px-4"><Plus size={18} aria-hidden/>Create listing</Link>}/><ErrorNote className="mt-4">{error}</ErrorNote><section key={`${tab}-${revision}`} aria-label={`${tab} panel`} className="mt-8">{tab==='overview'?<Overview/>:tab==='businesses'?<BusinessesPanel/>:tab==='posts'?<PostsPanel/>:tab==='inquiries'?<InquiriesPanel/>:<OrdersPanel/>}</section></div>
  </div>;
}
