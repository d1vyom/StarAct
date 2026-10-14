import 'server-only';

/** Delivery metadata only; SMTP credentials never leave server configuration. */
export function emailDelivery(): {emailDelivery:'local'|'smtp'|'unknown';localInboxUrl?:string} {
  if(process.env.AUTH_EMAIL_DELIVERY==='smtp')return {emailDelivery:'smtp'};
  try{
    const app=new URL(process.env.APP_ORIGIN||'http://localhost:3000');
    const provider=new URL(process.env.SUPABASE_URL||'');
    const loopback=(url:URL)=>url.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname)&&!url.username&&!url.password;
    if(process.env.AUTH_EMAIL_DELIVERY==='local'&&loopback(app)&&loopback(provider)){
      const selected=process.env.AUTH_LOCAL_INBOX_URL || (provider.port==='54321'?'http://127.0.0.1:54324':'');
      const inbox=new URL(selected);
      if(loopback(inbox)&&inbox.pathname==='/'&&!inbox.search&&!inbox.hash)return {emailDelivery:'local',localInboxUrl:inbox.origin};
    }
  }catch{/* Unknown delivery configuration never advertises a local inbox. */}
  return {emailDelivery:'unknown'};
}
