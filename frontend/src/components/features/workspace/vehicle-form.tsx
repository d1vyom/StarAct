"use client";
import {useState} from 'react';
import {api,type TransportPartner} from '@/lib/api';
import {VEHICLE_OPTIONS} from '@/lib/utils';
import {Button,Card,ErrorNote,Field,Input,Select} from '@/components/ui';
export function VehicleForm({vehicle,onSaved}:{vehicle:TransportPartner;onSaved:()=>void}){
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function submit(e:React.FormEvent<HTMLFormElement>){e.preventDefault();const values=new FormData(e.currentTarget);setBusy(true);setError('');try{await api.editVehicle(vehicle.id,{name:String(values.get('name')||'').trim(),phone:String(values.get('phone')||'').trim(),vehicle_type:String(values.get('vehicle_type')||'')});onSaved();}catch(e){setError(e instanceof Error?e.message:'Could not save. Retry.');}finally{setBusy(false);}}
 return <Card className="max-w-3xl p-6 sm:p-8"><h2 className="text-2xl font-medium">Update your transport profile</h2><p className="my-4 text-sm leading-7 text-muted">Changes to your identity or vehicle need a fresh team review. Existing delivery history stays with this account.</p><ErrorNote>{error}</ErrorNote><form onSubmit={submit} className="grid gap-5"><Field htmlFor="vehicle-name" label="Provider name" required><Input id="vehicle-name" name="name" defaultValue={vehicle.name} minLength={2} maxLength={160} required/></Field><Field htmlFor="vehicle-phone" label="Contact mobile" required><Input id="vehicle-phone" name="phone" type="tel" defaultValue={vehicle.phone} maxLength={20} required/></Field><Field htmlFor="edit-vehicle-type" label="Vehicle type"><Select id="edit-vehicle-type" name="vehicle_type" defaultValue={vehicle.vehicle_type}>{VEHICLE_OPTIONS.map(([key,label])=><option key={key} value={key}>{label}</option>)}</Select></Field><Button type="submit" disabled={busy}>Save vehicle details</Button></form></Card>;
}
