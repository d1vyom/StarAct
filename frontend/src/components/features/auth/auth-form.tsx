"use client";
import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Building2, MessagesSquare, Truck } from 'lucide-react';
import { api } from '@/lib/api';
import { Button, ErrorNote, Field, Input, SuccessNote } from '@/components/ui';
import { PasswordInput } from './password-input';

export function AuthForm({ mode = 'sign-in', next }: { mode?: 'sign-in' | 'sign-up' | 'reset'; next?: string }) {
  const [current,setCurrent]=useState(mode),[email,setEmail]=useState(''),[password,setPassword]=useState('');
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
  function changeMode(value:typeof current){setCurrent(value);setPassword('');setError('');setMessage('');}
  async function submit(event:React.FormEvent){
    event.preventDefault();setBusy(true);setError('');setMessage('');
    try{
      const destination=next||new URLSearchParams(location.search).get('next')||'/workspace';
      const result=await api.auth(current==='reset'?'reset-request':current,{email,password,next:destination});
      if(current==='sign-in')location.assign(result.next||'/workspace');
      else{setPassword('');setMessage(current==='sign-up'?'Confirm your email using the link in your inbox, then log in to complete your business profile.':'If an account exists, check your inbox for a recovery link. Open it in this browser to reset your password.');}
    }catch(e){setError(e instanceof Error?e.message:'Account service unavailable. Retry.');}
    finally{setBusy(false);}
  }
  return <div className="account-screen mx-auto grid max-w-5xl items-center gap-12 lg:grid-cols-2 lg:gap-24"><aside className="hidden lg:block"><p className="eyebrow">Meerut’s local business network</p><h2 className="mt-5 text-4xl font-semibold leading-tight tracking-[-.035em]">Your next business connection starts here.</h2><p className="mt-5 text-base leading-7 text-muted">One account for your businesses, conversations and local deliveries.</p><ul className="mt-10 space-y-6">{[{icon:Building2,text:'Find verified local businesses'},{icon:MessagesSquare,text:'Agree trade details privately'},{icon:Truck,text:'Connect with local transporters'}].map(({icon:Icon,text})=><li key={text} className="flex items-center gap-4 text-sm text-muted"><Icon size={20} strokeWidth={1.5} className="text-primary-500" aria-hidden/>{text}</li>)}</ul></aside><section className="mx-auto w-full max-w-md lg:rounded-2xl lg:border lg:border-border lg:bg-surface lg:p-8"><Link href="/" className="mb-8 inline-flex min-h-11 items-center gap-2 text-sm text-muted hover:text-white"><ArrowLeft size={17} aria-hidden/>Home</Link><p className="eyebrow">Your business account</p><h1 className="mt-3 text-4xl font-semibold leading-tight tracking-[-.035em]">{current==='sign-in'?'Welcome back.':current==='sign-up'?'Join your local network.':'Reset your password.'}</h1><p className="mb-8 mt-3 text-base leading-7 text-muted">{current==='sign-in'?'Log in to manage your business, orders and deliveries.':current==='sign-up'?'Create an email account, then set up your business or transport profile.':'We’ll email a recovery link to your account address.'}</p><ErrorNote>{error}</ErrorNote><SuccessNote>{message}</SuccessNote><form onSubmit={submit} className="mt-5 space-y-5"><Field htmlFor="email" label="Email address" required><Input id="email" type="email" autoComplete="email" placeholder="you@business.com" maxLength={254} required value={email} onChange={e=>setEmail(e.target.value)}/></Field>{current!=='reset'&&<Field htmlFor="password" label="Password" required hint={current==='sign-up'?'8–128 characters':undefined}><PasswordInput id="password" autoComplete={current==='sign-up'?'new-password':'current-password'} minLength={8} maxLength={128} required value={password} onChange={e=>setPassword(e.target.value)}/></Field>}{current==='sign-in'&&<div className="flex justify-end"><Button variant="ghost" size="sm" disabled={busy} onClick={()=>changeMode('reset')}>Forgot password?</Button></div>}<Button type="submit" disabled={busy} className="w-full">{busy?'Please wait…':current==='sign-in'?'Log in':current==='sign-up'?'Create account':'Send recovery link'}</Button></form><div className="mt-8 border-t border-border pt-5 text-center"><p className="text-sm text-muted">{current==='sign-in'?'New to StarAct?':'Already have an account?'}</p><Button variant="ghost" size="sm" disabled={busy} className="text-primary-500" onClick={()=>changeMode(current==='sign-in'?'sign-up':'sign-in')}>{current==='sign-in'?'Create an account':'Back to log in'}</Button><p className="mt-3 text-xs leading-6 text-muted">Business verification is a separate team review.</p></div></section></div>;
}
