"use client";
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Building2, Home, Menu, Store, Truck, UserRound, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

export const NAV_LINKS = [
  { href: '/directory', label: 'Businesses' }, { href: '/marketplace', label: 'Marketplace' },
  { href: '/logistics', label: 'Logistics' }, { href: '/#how-it-works', label: 'How it works' },
];
export function Wordmark() {
  return <Link href="/" className="inline-flex min-h-11 shrink-0 items-center font-wordmark text-[22px] tracking-[-.04em] text-white sm:text-2xl" aria-label="StarAct home">STARACT</Link>;
}
function activeRoute(path: string, href: string) {
  if (href === '/') return path === '/';
  if (href === '/directory') return path.startsWith('/directory') || path.startsWith('/businesses/');
  if (href === '/marketplace') return path.startsWith('/marketplace') || path.startsWith('/rfq');
  if (href === '/logistics') return path.startsWith('/logistics') || path.startsWith('/transport');
  if (href === '/workspace') return ['/workspace','/supplier','/inquiries','/orders'].some(p=>path.startsWith(p));
  return path === href || path.startsWith(`${href}/`);
}
export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false), [accountOpen, setAccountOpen] = useState(false), [signedIn, setSignedIn] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null), drawer = useRef<HTMLElement>(null), account = useRef<HTMLDivElement>(null), accountTrigger=useRef<HTMLButtonElement>(null);
  useEffect(() => {
    let active=true; setOpen(false); setAccountOpen(false);
    api.browserSession().then(s=>{if(active)setSignedIn(!!s.user);}).catch(()=>{if(active)setSignedIn(false);});
    return ()=>{active=false;};
  }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const desktop=window.matchMedia('(min-width: 1024px)');
    if(desktop.matches){setOpen(false);return;}
    const closeOnDesktop=()=>{if(desktop.matches)setOpen(false);};
    desktop.addEventListener('change',closeOnDesktop);
    drawer.current?.querySelector<HTMLElement>('a')?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setOpen(false); trigger.current?.focus(); }
      if (event.key === 'Tab') {
        const targets = [trigger.current, ...Array.from(drawer.current?.querySelectorAll<HTMLElement>('a,button') || [])].filter(Boolean) as HTMLElement[];
        const index = targets.indexOf(document.activeElement as HTMLElement);
        if (event.shiftKey && index <= 0) { event.preventDefault(); targets.at(-1)?.focus(); }
        else if (!event.shiftKey && index === targets.length - 1) { event.preventDefault(); targets[0]?.focus(); }
      }
    };
    document.addEventListener('keydown', onKey); return () => {document.removeEventListener('keydown', onKey);desktop.removeEventListener('change',closeOnDesktop);};
  }, [open]);
  useEffect(()=>{
    if(!accountOpen)return;
    const dismiss=(e:PointerEvent)=>{if(!account.current?.contains(e.target as Node))setAccountOpen(false);};
    const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){setAccountOpen(false);accountTrigger.current?.focus();}};
    document.addEventListener('pointerdown',dismiss);document.addEventListener('keydown',escape);
    return ()=>{document.removeEventListener('pointerdown',dismiss);document.removeEventListener('keydown',escape);};
  },[accountOpen]);
  const links=NAV_LINKS.map(link=><Link key={link.href} href={link.href} onClick={()=>setOpen(false)} aria-current={activeRoute(pathname,link.href)?'page':undefined} className={cn('flex min-h-11 items-center rounded-xl px-3 text-sm font-medium transition-colors hover:bg-stone-800',activeRoute(pathname,link.href)?'text-primary-500':'text-muted')}>{link.label}</Link>);
  const accountLinks=signedIn?<Link href="/workspace" aria-current={activeRoute(pathname,'/workspace')?'page':undefined} className="inline-flex min-h-12 items-center justify-center px-4 text-sm font-medium text-primary-500 hover:underline">Your workspace</Link>:<><Link href="/sign-in" className="inline-flex min-h-12 items-center justify-center rounded-xl px-4 text-sm font-medium hover:bg-stone-800">Log in</Link><Link href="/register" className="action-link px-5">Register</Link></>;
  const quick=[{href:'/',label:'Home',icon:Home},{href:'/marketplace',label:'Market',icon:Store},{href:'/directory',label:'Businesses',icon:Building2},{href:'/logistics',label:'Logistics',icon:Truck},{href:signedIn?'/workspace':'/sign-in',label:'Account',icon:UserRound}];
  const reduced=['/sign-in','/register','/reset-password','/admin'].some(p=>pathname===p||pathname.startsWith(`${p}/`));
  return <><header className="glass-header sticky top-0 z-40 border-b border-border"><div className="container-page flex h-16 items-center justify-between gap-3"><Wordmark/><nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">{links}</nav><div className="hidden items-center gap-2 lg:flex">{accountLinks}{signedIn&&<div ref={account} className="relative" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setAccountOpen(false);}}><button ref={accountTrigger} onClick={()=>setAccountOpen(v=>!v)} aria-label="Account menu" aria-expanded={accountOpen} aria-controls="account-navigation" className="flex h-12 w-12 items-center justify-center rounded-xl border border-border hover:bg-stone-800"><UserRound size={19} aria-hidden/></button>{accountOpen&&<nav id="account-navigation" aria-label="Account" className="absolute right-0 top-14 min-w-48 rounded-xl border border-border bg-surface p-2 shadow-xl">{[['/workspace?tab=businesses','Your businesses'],['/workspace?tab=inquiries','Messages'],['/workspace?tab=orders','Orders']].map(([href,label])=><Link className="flex min-h-11 items-center rounded-lg px-3 text-sm hover:bg-stone-800" key={href} href={href}>{label}</Link>)}</nav>}</div>}</div><button ref={trigger} type="button" onClick={()=>setOpen(v=>!v)} aria-expanded={open} aria-controls="mobile-nav" aria-label={open?'Close menu':'Open menu'} className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-stone-800 lg:hidden">{open?<X aria-hidden size={22}/>:<Menu aria-hidden size={22}/>}</button></div>{open&&<><button type="button" aria-hidden tabIndex={-1} onClick={()=>{setOpen(false);trigger.current?.focus();}} className="fixed inset-0 top-16 z-30 bg-black/60 lg:hidden"/><nav id="mobile-nav" ref={drawer} aria-label="Mobile" className="relative z-40 max-h-[calc(100dvh-9rem)] overflow-y-auto border-b border-border bg-surface p-4 lg:hidden"><div className="container-page flex flex-col gap-2">{links}<div className="mt-2 flex flex-wrap gap-2 border-t border-border pt-4">{accountLinks}</div></div></nav></>}</header>{!reduced&&<nav aria-label="Quick navigation" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-surface px-1 pb-[env(safe-area-inset-bottom)] lg:hidden">{quick.map(({href,label,icon:Icon})=><Link key={label} href={href} aria-current={activeRoute(pathname,href)?'page':undefined} className={cn('flex min-h-16 flex-col items-center justify-center gap-1 rounded-lg px-1 text-[11px] font-medium',activeRoute(pathname,href)?'text-primary-500':'text-muted')}><Icon size={20} strokeWidth={1.7} aria-hidden/>{label}</Link>)}</nav>}</>;
}
