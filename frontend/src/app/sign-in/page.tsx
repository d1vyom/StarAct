import { AuthForm } from '@/components/features/auth/auth-form';
export default async function SignIn({searchParams}:{searchParams:Promise<{link?:string|string[]}>}) {
  const query=await searchParams;
  return <div className="container-page py-6 sm:py-20"><AuthForm linkError={query.link==='invalid'} /></div>;
}
