import { Suspense } from 'react';
import { NetworkList } from '@/components/features/business/network-list';
import { LoadingBlock } from '@/components/ui';
export default function Directory() { return <Suspense fallback={<LoadingBlock />}><NetworkList /></Suspense>; }
