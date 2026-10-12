import {Check,Circle} from 'lucide-react';
import type {Booking} from '@/lib/api';
export function DeliveryTimeline({booking}:{booking:Booking}){
  const stages=[['Requested',booking.created_at],['Accepted',booking.accepted_at],['Picked up',booking.picked_up_at],['Delivered',booking.delivered_at]];
  const current=['requested','accepted','picked_up','delivered'].indexOf(booking.status);
  const ended=['declined','cancelled'].includes(booking.status);
  return <>{ended&&<p role="status" className="mb-4 text-sm text-muted">Delivery request {booking.status}.</p>}<ol aria-label="Delivery progress" className="grid gap-4 sm:grid-cols-4">{stages.map(([label,value],index)=><li key={label} className="min-w-0"><div className="mb-3 flex items-center gap-3">{value?<span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-500 text-ink"><Check size={16} aria-hidden/></span>:<Circle size={28} className="shrink-0 text-muted" aria-hidden/>}<span className={`h-px flex-1 ${value?'bg-primary-500':'bg-border'}`} aria-hidden/></div><p className="text-sm font-medium">{label}</p><p className="mt-1 text-xs text-muted">{value?<time dateTime={value}>{new Date(value).toLocaleString('en-IN')}</time>:current<0||index<=current?'Not recorded':'Awaiting this step'}</p></li>)}</ol></>;
}
