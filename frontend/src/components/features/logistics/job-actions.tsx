"use client";
import { useState } from 'react';
import { api,type Booking } from '@/lib/api';
import { Button,ErrorNote } from '@/components/ui';
const labels={accept:'Accept job',decline:'Decline job',pickup:'Record pickup',deliver:'Mark delivered',cancel:'Cancel delivery'};
export function JobActions({job,onUpdated}:{job:Booking;onUpdated:(job:Booking)=>void}){
  const [busy,setBusy]=useState(false);const [error,setError]=useState('');
  async function action(name:keyof typeof labels){setBusy(true);setError('');try{onUpdated(await api.jobAction(job.id,name));}catch(e){setError(e instanceof Error?e.message:'Delivery changed. Refresh and retry.');}finally{setBusy(false);}}
  return <div className="mt-5 space-y-3"><ErrorNote>{error}</ErrorNote><div className="flex flex-wrap gap-3">{job.permitted_actions?.map(a=><Button key={a} variant={a==='cancel'||a==='decline'?'outline':'primary'} disabled={busy} onClick={()=>action(a)}>{labels[a]}</Button>)}</div></div>;
}
