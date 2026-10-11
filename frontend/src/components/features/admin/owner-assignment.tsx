"use client";
import {useState} from 'react';
import {api} from '@/lib/api';
import {Button,ErrorNote,Field,Input,Textarea} from '@/components/ui';
export function OwnerAssignment({kind,id,onAssigned}:{kind:'businesses'|'transport-partners';id:number;onAssigned:()=>void}){
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function submit(e:React.FormEvent<HTMLFormElement>){e.preventDefault();setError('');setBusy(true);const f=new FormData(e.currentTarget);try{await api.assignOwner(kind,id,String(f.get('owner_id')),String(f.get('reason')));onAssigned();}catch(e){setError(e instanceof Error?e.message:'Assignment failed.');}finally{setBusy(false);}}
 return <details className="mt-5 border-t border-border pt-4"><summary className="cursor-pointer py-2 text-sm font-semibold">Review account ownership</summary><p className="my-3 text-xs leading-6 text-muted">Confirm the account identity independently. A matching phone number never proves ownership. Assignment changes private record access.</p><form onSubmit={submit} className="space-y-4"><ErrorNote>{error}</ErrorNote><Field htmlFor={`${kind}-${id}-uuid`} label="Account UUID" required><Input id={`${kind}-${id}-uuid`} name="owner_id" required pattern="[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}"/></Field><Field htmlFor={`${kind}-${id}-assignment-reason`} label="Assignment reason" required><Textarea id={`${kind}-${id}-assignment-reason`} name="reason" required minLength={5} maxLength={1000}/></Field><Button type="submit" disabled={busy}>Assign reviewed owner</Button></form></details>;
}
