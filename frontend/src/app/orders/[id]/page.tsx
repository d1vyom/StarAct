import { AccountGate } from '@/components/features/auth/account-gate';
import { OrderDetail } from '@/components/features/orders/order-detail';
export default async function Page({params}:{params:Promise<{id:string}>}) {const {id}=await params;return <AccountGate><OrderDetail id={Number(id)} /></AccountGate>;}
