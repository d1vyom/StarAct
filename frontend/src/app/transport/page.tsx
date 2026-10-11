import { Suspense } from 'react';
import Link from 'next/link';
import { AccountGate } from '@/components/features/auth/account-gate';
import { JobList } from '@/components/features/logistics/job-list';
import { LoadingBlock,PageHeading } from '@/components/ui';
export default function Page(){return <div className="container-page py-10 sm:py-16"><PageHeading eyebrow="Transport partner" title="Keep local business moving." description="Your verified vehicles, private delivery requests and recorded pickup-to-delivery progress." actions={<Link className="action-link" href="/workspace?tab=businesses">Manage your profiles</Link>} /><AccountGate><Suspense fallback={<LoadingBlock />}><JobList /></Suspense></AccountGate></div>;}
