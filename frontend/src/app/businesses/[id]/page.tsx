import { BusinessProfile } from '@/components/features/business/business-profile';
export default async function Page({ params }: { params: Promise<{id: string}> }) { const { id } = await params; return <BusinessProfile id={Number(id)} />; }
