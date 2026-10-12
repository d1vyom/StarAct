"use client";
import {useState} from 'react';
import {Eye,EyeOff} from 'lucide-react';
import {Input} from '@/components/ui';
import type {InputHTMLAttributes} from 'react';
export function PasswordInput(props:InputHTMLAttributes<HTMLInputElement>){
  const [visible,setVisible]=useState(false);
  return <div className="relative"><Input {...props} type={visible?'text':'password'} className="pr-14"/><button type="button" onClick={()=>setVisible(v=>!v)} aria-label={visible?'Hide password':'Show password'} aria-pressed={visible} className="absolute right-1 top-0.5 flex h-11 w-11 items-center justify-center rounded-lg text-muted hover:text-white">{visible?<EyeOff size={19} aria-hidden/>:<Eye size={19} aria-hidden/>}</button></div>;
}
