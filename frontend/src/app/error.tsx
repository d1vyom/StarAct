"use client";
import { Button } from '@/components/ui';
export default function ErrorPage({ reset }: { reset: () => void }) { return <div className="container-page py-24"><h1 className="section-title">Let’s reconnect.</h1><p role="alert" className="my-5 text-muted">We couldn’t load this page. Your saved information is still there.</p><Button onClick={reset}>Try again</Button></div>; }
