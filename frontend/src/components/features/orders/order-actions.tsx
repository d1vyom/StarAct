"use client";
import { useState } from 'react';
import { api,type Order } from '@/lib/api';
import { Button,ErrorNote } from '@/components/ui';
export function OrderActions({order,onUpdated}:{order:Order;onUpdated:(order:Order)=>void}) {
  const [busy,setBusy]=useState(false);const [error,setError]=useState('');
  async function action(name:'accept'|'decline'|'cancel'){setBusy(true);setError('');try{const next=await({accept:api.acceptOrder,decline:api.declineOrder,cancel:api.cancelOrder}[name])(order.id);onUpdated(next);}catch(e){setError(e instanceof Error?e.message:'Order changed. Refresh and retry.');}finally{setBusy(false);}}
  return <div className="space-y-4"><ErrorNote>{error}</ErrorNote><div className="flex flex-wrap gap-3">{order.permitted_actions?.map(name=><Button key={name} variant={name==='accept'?'primary':'outline'} disabled={busy} onClick={()=>action(name)}>{name[0].toUpperCase()+name.slice(1)} order</Button>)}</div><p className="text-xs leading-6 text-muted">The supplier confirms the trade. Transport pickup and delivery are recorded by the assigned driver. Trade payments are arranged directly.</p></div>;
}
