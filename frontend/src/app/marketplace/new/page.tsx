import { AccountGate } from '@/components/features/auth/account-gate';
import { PostForm } from '@/components/features/marketplace/post-form';
import { PageHeading } from '@/components/ui';
export default function NewPost() { return <div className="container-page py-12"><div className="mx-auto max-w-3xl"><PageHeading eyebrow="Make a local connection" title="What’s your next opportunity?" description="Share what you offer or what you need." /><div className="mt-8"><AccountGate><PostForm /></AccountGate></div></div></div>; }
