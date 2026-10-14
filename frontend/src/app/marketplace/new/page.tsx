import { AccountGate } from '@/components/features/auth/account-gate';
import { PostForm } from '@/components/features/marketplace/post-form';
import { PageHeading } from '@/components/ui';
export default async function NewPost({searchParams}: {searchParams: Promise<{kind?: string | string[]}>}) {
  const query = await searchParams;
  const kind = query.kind === 'supply' ? 'supply' : 'demand';
  return <div className="container-page py-12"><div className="mx-auto max-w-3xl"><PageHeading eyebrow="Make a local connection" title="What’s your next opportunity?" description="Share what you offer or what you need." /><div className="mt-8"><AccountGate returnTo={'/marketplace/new?kind='+kind}><PostForm defaultKind={kind} /></AccountGate></div></div></div>;
}
