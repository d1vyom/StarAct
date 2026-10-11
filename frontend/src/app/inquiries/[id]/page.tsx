import { AccountGate } from '@/components/features/auth/account-gate';
import { ThreadView } from '@/components/features/inquiries/thread-view';
export default async function Page({params}:{params:Promise<{id:string}>}) {const {id}=await params;return <AccountGate><ThreadView id={Number(id)} /></AccountGate>;}
