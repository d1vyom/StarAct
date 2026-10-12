"use client";
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {ArrowRight,Package,Search} from 'lucide-react';
import {api,type MarketplacePost,type Order,type WorkspaceOverview} from '@/lib/api';
import {Badge,Card,ErrorNote,LoadingBlock} from '@/components/ui';
import {OrderTimeline} from '../orders/order-timeline';
import {DeliveryTimeline} from '../logistics/delivery-timeline';
export function Overview(){
  const [data,setData]=useState<WorkspaceOverview|null>(null),[error,setError]=useState('');
  const [orders,setOrders]=useState<Order[]>([]),[posts,setPosts]=useState<MarketplacePost[]>([]);
  const [ordersError,setOrdersError]=useState(''),[postsError,setPostsError]=useState(''),[loading,setLoading]=useState(true);
  useEffect(()=>{
    let active=true;
    async function load(){
      try{
        const overview=await api.overview();if(!active)return;setData(overview);
        await Promise.all([
          overview.buy_orders+overview.sell_orders>0?api.ownOrders('role=all&page_size=3').then(d=>{if(active)setOrders(d.items);}).catch(e=>{if(active)setOrdersError(e.message);}):Promise.resolve(),
          overview.posts>0?api.ownPosts('page_size=3').then(d=>{if(active)setPosts(d.items);}).catch(e=>{if(active)setPostsError(e.message);}):Promise.resolve(),
        ]);
      }catch(e){if(active)setError(e instanceof Error?e.message:'Workspace unavailable.');}
      finally{if(active)setLoading(false);}
    }
    void load();return()=>{active=false;};
  },[]);
  if(error)return <ErrorNote>{error} Use Refresh workspace to retry.</ErrorNote>;
  if(!data||loading)return <LoadingBlock/>;
  const current=orders.find(o=>!['delivered','cancelled','declined'].includes(o.status))||orders[0];
  const counts=[['Businesses',data.businesses,'businesses'],['Listings',data.posts,'posts'],['Messages',data.inquiries,'inquiries'],['Orders',data.buy_orders+data.sell_orders,'orders']] as const;
  return <div className="space-y-4">
    {(data.pending_businesses>0||data.pending_vehicles>0)&&<div className="rounded-xl border border-amber-900/60 bg-amber-950/40 p-5 text-sm text-amber-300"><p className="font-medium">Profile review in progress</p>{data.pending_businesses>0&&<p className="mt-2">{data.pending_businesses} {data.pending_businesses===1?'business':'businesses'} awaiting review</p>}{data.pending_vehicles>0&&<p className="mt-2">{data.pending_vehicles} vehicle profiles awaiting review</p>}<p className="mt-2">You can prepare your profiles and private drafts. New trades require team verification.</p></div>}
    <Card className="p-4 sm:p-5"><div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2"><h2 className="text-lg font-semibold">{current&&['delivered','cancelled','declined'].includes(current.status)?'Latest order':'Current order'}</h2><Link href={current?`/orders/${current.id}`:'/workspace?tab=orders'} className="inline-flex min-h-11 items-center gap-2 text-sm text-muted hover:text-white">{current?'View order':'All orders'}<ArrowRight size={16} aria-hidden/></Link></div>
      {ordersError?<ErrorNote className="mt-5">{ordersError} Use Refresh workspace to retry orders.</ErrorNote>:current?<div className="pt-4"><div className="mb-4 flex flex-wrap items-start justify-between gap-4"><div className="min-w-0 flex-1"><p className="text-xs text-muted">Order #{current.id}</p><h3 className="mt-1 break-words text-lg font-medium">{current.rfq_summary}</h3><p className="mt-2 break-words text-sm text-muted">{current.supplier_name} → {current.buyer_name}</p></div><Badge tone={current.status==='delivered'?'success':'neutral'}>{current.status.replaceAll('_',' ')}</Badge></div>{current.booking?<DeliveryTimeline booking={current.booking}/>:<OrderTimeline order={current}/>}<p className="mt-4 border-t border-border pt-3 text-xs leading-6 text-muted">Transport fee only. Goods pricing stays between businesses.</p></div>:<div className="py-7"><p className="font-medium">Your next trade starts with a conversation.</p><p className="mt-2 text-sm leading-7 text-muted">Find supply or demand, agree the details privately, then confirm an order.</p><Link href="/marketplace" className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm text-primary-500">Explore marketplace<ArrowRight size={16} aria-hidden/></Link></div>}
    </Card>
    <Card className="p-4 sm:p-5"><div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2"><h2 className="text-lg font-semibold">Your listings</h2><Link href="/workspace?tab=posts" className="inline-flex min-h-11 items-center gap-2 text-sm text-muted hover:text-white">All listings<ArrowRight size={16} aria-hidden/></Link></div>{postsError?<ErrorNote className="mt-5">{postsError} Use Refresh workspace to retry listings.</ErrorNote>:posts.length?<ul className="divide-y divide-border">{posts.map(p=><li key={p.id} className="flex flex-wrap items-center gap-3 py-4"><Package size={19} className="shrink-0 text-muted" aria-hidden/><Link aria-label={p.title} className="flex min-h-11 min-w-0 flex-1 flex-col justify-center gap-1 break-words text-sm font-medium hover:text-primary-500" href={`/marketplace/${p.id}`}><span>{p.title}</span><span className="text-xs capitalize text-muted">{p.kind} · {p.visibility}</span></Link><Badge tone={p.post_state==='open'&&p.visibility==='public'?'success':'neutral'}>{p.visibility==='private'?'Private':p.post_state==='open'?'Open':'Closed'}</Badge></li>)}</ul>:<p className="py-6 text-sm leading-7 text-muted">No listings yet. Create a private draft while your business awaits review.</p>}</Card>
    {!data.businesses&&<Card className="p-6"><h2 className="text-lg font-semibold">Set up your business</h2><p className="my-3 text-sm leading-7 text-muted">Add your details to join the local network. Public discovery and new trades require team verification.</p><Link href="/register" className="action-link">Add your first business</Link></Card>}
    <Link href="/marketplace" className="flex min-h-16 items-center gap-4 rounded-xl border border-border bg-surface p-4"><Search size={22} className="shrink-0 text-primary-500" aria-hidden/><span className="flex-1 text-sm">Need a supplier?<span className="block text-muted">Explore the marketplace.</span></span><ArrowRight size={18} aria-hidden/></Link>
    <dl className="grid grid-cols-2 gap-4 border-t border-border pt-5 sm:grid-cols-4">{counts.map(([label,count,tab])=><div key={label}><dt className="text-xs text-muted">{label}</dt><dd><Link href={`/workspace?tab=${tab}`} className="inline-flex min-h-11 items-center text-lg font-medium tabular-nums hover:text-primary-500">{count}</Link></dd></div>)}</dl>
  </div>;
}
