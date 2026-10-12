import { type Order } from '@/lib/api';
export function OrderTimeline({order}:{order:Order}) {
  const stages=[['Confirmed',order.created_at],['Supplier accepted',order.accepted_at],['In transit',order.booking?.picked_up_at],['Delivered',order.delivered_at]];
  const current=['confirmed','accepted','in_transit','delivered'].indexOf(order.status);
  return <ol aria-label="Order progress" className="grid gap-3 sm:grid-cols-4">{stages.map(([label,value],index)=><li key={label} className={`rounded-xl border p-4 ${value?'border-primary-900 bg-primary-950  ':'border-border bg-canvas'}`}><p className="text-sm font-medium">{label}</p><p className="mt-2 text-xs text-muted">{value?new Date(value).toLocaleString('en-IN'):current<0||index<=current?'Not recorded':'Awaiting this step'}</p></li>)}</ol>;
}
