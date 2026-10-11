import {Suspense} from 'react';
import {AdminConsole} from '@/components/features/admin/console';
import {LoadingBlock} from '@/components/ui';
export default function Admin(){return <Suspense fallback={<LoadingBlock/>}><AdminConsole/></Suspense>;}
