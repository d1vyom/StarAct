"use client";
import { useEffect,useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api,type OwnedBusiness } from '@/lib/api';
import { Button,ErrorNote,Field,Select } from '@/components/ui';
export function InquiryStart({postId,targetBusinessId,ownBusinessId}:{postId:number;targetBusinessId?:number;ownBusinessId?:number}) {
  const router=useRouter();const [businesses,setBusinesses]=useState<OwnedBusiness[]>([]);const [error,setError]=useState('');const [busy,setBusy]=useState(false);const [signedIn,setSignedIn]=useState(false);
  useEffect(()=>{let active=true;api.browserSession().then(async s=>{if(!active)return;setSignedIn(!!s.user);if(s.user){const result=await api.ownBusinesses();if(active)setBusinesses(result.items.filter(b=>b.verification_state==='verified'));}}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[]);
  async function start(e:React.FormEvent<HTMLFormElement>){e.preventDefault();setBusy(true);setError('');try{const business=ownBusinessId || Number(new FormData(e.currentTarget).get('business'));const thread=await api.startInquiry(postId,business,targetBusinessId);router.push(`/inquiries/${thread.id}`);}catch(e){setError(e instanceof Error?e.message:'Could not start inquiry. Retry.');}finally{setBusy(false);}}
  return <div className="mt-5 border-t border-border pt-5"><ErrorNote>{error}</ErrorNote>{!signedIn?<Link href={`/sign-in?next=${encodeURIComponent('/marketplace/'+postId)}`} className="action-link">Sign in to connect</Link>:!businesses.length?<Link href="/register" className="action-link">Set up a verified business to connect</Link>:<form onSubmit={start} className="space-y-4">{!ownBusinessId && <Field label="Connect as" htmlFor={`inquiry-business-${targetBusinessId || postId}`}><Select id={`inquiry-business-${targetBusinessId || postId}`} name="business">{businesses.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>}<Button type="submit" disabled={busy}>{busy?'Opening inquiry…':'Start private inquiry'}</Button></form>}</div>;
}
