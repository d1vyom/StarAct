import { type Order } from '@/lib/api';
export function OrderTimeline({order}:{order:Order}) {
  const stages=[['Confirmed',order.created_at],['Supplier accepted',order.accepted_at],['In transit',order.status==='in_transit'||order.delivered_at?'Recorded by transporter':null],['Delivered',order.delivered_at]];
  return <ol aria-label="Order progress" className="grid gap-3 sm:grid-cols-4">{stages.map(([label,value])=><li key={label} className={`rounded-xl border p-4 ${value?'border-primary-200 bg-primary-50 dark:border-primary-800 dark:bg-primary-900':'border-border bg-canvas'}`}><p className="text-sm font-medium">{label}</p><p className="mt-2 text-xs text-muted">{value?(value==='Recorded by transporter'?value:new Date(value).toLocaleString('en-IN')):'Awaiting this step'}</p></li>)}</ol>;
}
