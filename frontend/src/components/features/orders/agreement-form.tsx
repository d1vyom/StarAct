"use client";
import { useEffect,useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api,type Inquiry,type Order } from '@/lib/api';
import { Button,ErrorNote,Field,Input,Textarea } from '@/components/ui';
export function AgreementForm({thread}:{thread:Inquiry}) {
  const router=useRouter();const [orders,setOrders]=useState<Order[]>([]);const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  useEffect(()=>{let active=true;api.inquiryOrders(thread.id).then(o=>{if(active)setOrders(o);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[thread.id]);
  const buyer=thread.post_kind==='supply'?thread.responding_business_id:thread.post_business_id;
  async function confirm(e:React.FormEvent<HTMLFormElement>){e.preventDefault();const data=new FormData(e.currentTarget);setBusy(true);setError('');try{const order=await api.confirmTrade(thread.id,{agreed_quantity:String(data.get('quantity')),agreed_details:String(data.get('details') || ''),...(data.get('amount')?{agreed_amount:String(data.get('amount'))}:{})});router.push(`/orders/${order.id}`);}catch(e){setError(e instanceof Error?e.message:'Could not confirm. Refresh and retry.');}finally{setBusy(false);}}
  return <section className="space-y-4 border-t border-border pt-6"><h2 className="text-xl font-medium">Agreed on the trade?</h2><ErrorNote>{error}</ErrorNote>{orders.map(o=><Link key={o.id} className="action-link mr-3" href={`/orders/${o.id}`}>Order #{o.id} · {o.status}</Link>)}{thread.your_business_id===buyer && !orders.some(o=>!['cancelled','declined','delivered'].includes(o.status))?<form onSubmit={confirm} className="space-y-4"><p className="text-sm leading-7 text-muted">Confirm the quantity and terms you discussed. The supplier reviews your order next. No payment is collected here.</p><div className="grid gap-4 sm:grid-cols-2"><Field htmlFor="agreed-quantity" label="Agreed quantity" required><Input id="agreed-quantity" name="quantity" required maxLength={120} /></Field><Field htmlFor="agreed-amount" label="Agreed goods total (₹)"><Input id="agreed-amount" name="amount" type="number" min="0" max="999999999999.99" step="0.01" /></Field></div><Field htmlFor="agreed-details" label="Agreed details"><Textarea id="agreed-details" name="details" rows={3} maxLength={2000} /></Field><Button type="submit" disabled={busy}>{busy?'Confirming…':'Confirm trade'}</Button></form>:<p className="text-sm text-muted">The buying business confirms the agreed trade.</p>}</section>;
}
