"use client";
import {useId,useState,type ReactNode} from 'react';
import {SlidersHorizontal,ChevronDown} from 'lucide-react';
export function FilterPanel({children}:{children:ReactNode}){
  const [open,setOpen]=useState(true),id=useId();
  return <div className="my-8 rounded-2xl border border-border bg-surface p-5"><button type="button" aria-expanded={open} aria-controls={id} onClick={()=>setOpen(v=>!v)} className="flex min-h-11 w-full items-center gap-2 text-sm font-medium lg:hidden"><SlidersHorizontal size={17} aria-hidden/>Search and filters<ChevronDown size={17} aria-hidden className={`ml-auto transition-transform ${open?'rotate-180':''}`}/></button><div id={id} className={`${open?'block':'hidden'} lg:block`}>{children}</div></div>;
}
