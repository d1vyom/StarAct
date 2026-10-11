import {test,expect,API} from './fixtures';
test('retired phone authentication cannot grant workspace access',async()=>{
 for(const endpoint of ['request-otp','verify-otp']){
  const r=await fetch(`${API}/api/auth/${endpoint}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({phone:'9876543210',code:'123456'})});expect(r.status).toBe(410);expect(await r.text()).not.toContain('demo_code');
 }
 for(const endpoint of ['overview','businesses','orders','jobs']){
  const r=await fetch(`${API}/api/workspace/${endpoint}`,{headers:{'X-Session-Token':'forged'}});expect(r.status).toBe(401);
 }
});
test('real public directory never exposes account or private setup fields',async()=>{
 const r=await fetch(`${API}/api/businesses`);expect(r.ok).toBeTruthy();const data=await r.json();
 for(const business of data.items){for(const field of ['owner_id','address','gst_number','embedding','import_key'])expect(business).not.toHaveProperty(field);}
});
