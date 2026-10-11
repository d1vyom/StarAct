"use client";
import {useEffect,useState} from 'react';
import {useRouter,useSearchParams} from 'next/navigation';
import Link from 'next/link';
import {api,type Order,type Page} from '@/lib/api';
import {Button,Card,EmptyState,ErrorNote,Field,LoadingBlock,Select} from '@/components/ui';
export function OrdersPanel(){
 const search=useSearchParams(),router=useRouter();const role=['buy','sell'].includes(search.get('role')||'')?search.get('role')!:'all';const page=Math.max(1,Number(search.get('page'))||1);
 const [data,setData]=useState<Page<Order>|null>(null),[error,setError]=useState('');
 useEffect(()=>{let active=true;setData(null);setError('');api.ownOrders(`role=${role}&page=${page}`).then(d=>{if(active)setData(d);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[role,page]);
 function change(r:string,p=1){router.push(`/workspace?tab=orders&role=${r}&page=${p}`);}
 return <><div className="mb-6 max-w-xs"><Field htmlFor="order-role" label="Order role"><Select id="order-role" value={role} onChange={e=>change(e.target.value)}><option value="all">Buying & selling</option><option value="buy">Buying</option><option value="sell">Selling</option></Select></Field></div>{error?<ErrorNote>{error} Use Refresh workspace to retry.</ErrorNote>:!data?<LoadingBlock/>:!data.items.length?<EmptyState title="No orders in this view." description="Agree a trade through a private marketplace inquiry." action={<Link href="/marketplace" className="action-link">Find opportunities</Link>}/>:<><ul className="grid gap-4 sm:grid-cols-2">{data.items.map(o=><li key={o.id} className="min-w-0"><Card className="p-6"><p className="eyebrow">Order #{o.id} · {o.status.replaceAll('_',' ')}</p><Link href={`/orders/${o.id}`} className="my-3 flex min-h-11 break-words text-xl font-medium">{o.buyer_name} ↔ {o.supplier_name}</Link><p className="break-words text-sm text-muted">{o.rfq_summary}</p></Card></li>)}</ul><nav aria-label="Order pages" className="mt-6 flex justify-between"><Button variant="outline" disabled={page<=1} onClick={()=>change(role,page-1)}>Previous</Button><Button variant="outline" disabled={page*data.page_size>=data.total} onClick={()=>change(role,page+1)}>Next</Button></nav></>}</>;
}
