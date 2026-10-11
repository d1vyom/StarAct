"use client";
import { useState } from 'react';
import { api } from '@/lib/api';
import { Button,ErrorNote,Field,Input,Textarea } from '@/components/ui';
export function MessageForm({id,onSent}:{id:number;onSent:()=>void}) {
  const [busy,setBusy]=useState(false);const [error,setError]=useState('');
  async function send(e:React.FormEvent<HTMLFormElement>){e.preventDefault();const form=e.currentTarget;const data=new FormData(form);setBusy(true);setError('');try{await api.sendMessage(id,{body:String(data.get('body')).trim(),...(data.get('amount')?{proposed_amount:String(data.get('amount'))}:{}),proposed_quantity:String(data.get('quantity') || '')});form.reset();onSent();}catch(e){setError(e instanceof Error?e.message:'Message failed. Retry.');}finally{setBusy(false);}}
  return <form onSubmit={send} className="space-y-4 border-t border-border pt-6"><ErrorNote>{error}</ErrorNote><Field label="Your message" htmlFor="message" required><Textarea id="message" name="body" required maxLength={4000} rows={4} placeholder="Discuss availability, quantity and delivery details." /></Field><div className="grid gap-4 sm:grid-cols-2"><Field label="Proposed total amount (₹)" htmlFor="amount" hint="Optional. Recorded for negotiation; no payment is collected."><Input id="amount" name="amount" type="number" min="0" max="999999999999.99" step="0.01" /></Field><Field label="Proposed quantity" htmlFor="quantity"><Input id="quantity" name="quantity" maxLength={120} /></Field></div><Button type="submit" disabled={busy}>{busy?'Sending…':'Send message'}</Button><p role="status" className="text-xs text-muted">Private to the two participating businesses. Text only.</p></form>;
}
