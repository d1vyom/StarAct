import { AccountGate } from '@/components/features/auth/account-gate';
import { BusinessForm } from '@/components/features/business/business-form';
export default function Register(){return <div className="container-page py-10 sm:py-16"><AccountGate setup><div className="mx-auto max-w-3xl"><p className="eyebrow">Your business profile</p><h1 className="section-title mb-8 mt-4">Set up your local business.</h1><BusinessForm/></div></AccountGate></div>;}
