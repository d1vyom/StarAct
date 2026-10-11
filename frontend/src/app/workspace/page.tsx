import {Suspense} from 'react';
import {AccountGate} from '@/components/features/auth/account-gate';
import {WorkspaceShell} from '@/components/features/workspace/workspace-shell';
import {LoadingBlock} from '@/components/ui';
export default function Workspace(){return <AccountGate><Suspense fallback={<LoadingBlock/>}><WorkspaceShell/></Suspense></AccountGate>;}
