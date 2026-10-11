import { AccountGate } from '@/components/features/auth/account-gate';
import { ThreadList } from '@/components/features/inquiries/thread-list';
import { PageHeading } from '@/components/ui';
export default function Page(){return <div className="container-page py-12"><PageHeading title="Your private inquiries" description="Keep trade discussions and agreed proposals together." /><div className="mt-8"><AccountGate><ThreadList /></AccountGate></div></div>;}
