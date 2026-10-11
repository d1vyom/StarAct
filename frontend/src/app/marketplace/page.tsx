import { Suspense } from 'react';
import { PostList } from '@/components/features/marketplace/post-list';
import { LoadingBlock } from '@/components/ui';
export default function Marketplace() { return <Suspense fallback={<LoadingBlock />}><PostList /></Suspense>; }
