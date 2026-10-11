"use client";
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {api,type WorkspaceOverview} from '@/lib/api';
import {Card,ErrorNote,LoadingBlock} from '@/components/ui';
export function Overview(){
 const [data,setData]=useState<WorkspaceOverview|null>(null),[error,setError]=useState('');
 useEffect(()=>{let active=true;api.overview().then(d=>{if(active)setData(d);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[]);
 if(error)return <ErrorNote>{error} Use Refresh workspace to retry.</ErrorNote>;
 if(!data)return <LoadingBlock/>;
 const cards=[['Businesses',data.businesses,'/workspace?tab=businesses'],['Supply & demand',data.posts,'/workspace?tab=posts'],['Private inquiries',data.inquiries,'/workspace?tab=inquiries'],['Buying orders',data.buy_orders,'/workspace?tab=orders&role=buy'],['Selling orders',data.sell_orders,'/workspace?tab=orders&role=sell'],['Delivery jobs',data.jobs,'/transport']] as const;
 return <><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{cards.map(([label,count,href])=><Card key={label} className="p-6"><p className="eyebrow">{label}</p><p className="my-4 text-5xl font-medium tracking-tight">{count}</p><Link href={href} className="inline-flex min-h-11 items-center text-sm font-semibold">Open {label.toLowerCase()} →</Link></Card>)}</div><div className="my-8 rounded-2xl border border-border bg-surface p-6"><h2 className="text-xl font-medium">Your next move</h2>{data.pending_businesses>0&&<p className="mt-3 text-sm text-muted">{data.pending_businesses} {data.pending_businesses===1?'business':'businesses'} awaiting review</p>}{data.pending_vehicles>0&&<p className="mt-3 text-sm text-muted">{data.pending_vehicles} vehicle profiles awaiting review</p>}<p className="my-4 text-sm leading-7 text-muted">Keep your details current. Public discovery and new trades require team verification; private setup stays available.</p><div className="flex flex-wrap gap-3"><Link href="/register" className="action-link">{data.businesses?'Add another business':'Add your first business'}</Link><Link href="/marketplace/new" className="inline-flex min-h-12 items-center px-4 text-sm font-medium">Post supply or demand →</Link><Link href="/register?role=transporter" className="inline-flex min-h-12 items-center px-4 text-sm font-medium">Register a vehicle →</Link></div></div></>;
}
