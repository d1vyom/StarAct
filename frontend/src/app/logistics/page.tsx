import Link from 'next/link';
import { PageHeading } from '@/components/ui';
import { FleetList } from '@/components/features/logistics/fleet-list';
export default function Page(){return <div className="container-page py-10 sm:py-16"><PageHeading eyebrow="Meerut local logistics" title="The last mile. Connected." description="From your supplier to your doorstep. Find verified local transport partners, request delivery from an accepted order, and follow pickup through completion." actions={<Link className="action-link" href="/transport">Your transport workspace</Link>} /><FleetList /></div>;}
