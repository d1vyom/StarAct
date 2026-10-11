import { AccountGate } from '@/components/features/auth/account-gate';
import { BusinessForm } from '@/components/features/business/business-form';
export default function Register() { return <div className="container-page py-10 sm:py-16"><div className="mx-auto max-w-3xl"><p className="eyebrow">Built for your business</p><h1 className="section-title mb-8 mt-4">Make your next move local.</h1><AccountGate setup><BusinessForm /></AccountGate></div></div>; }
