/* Reproducible local-only managed Auth rehearsal; never links a hosted project. */
const {spawnSync,spawn}=require('node:child_process');
const {mkdtempSync,readFileSync,writeFileSync}=require('node:fs');
const path=require('node:path');
const {tmpdir}=require('node:os');
const {randomUUID}=require('node:crypto');
const frontend=path.resolve(__dirname,'..');
const reuse=process.env.STARACT_AUTH_PROJECT;
const project=reuse?path.resolve(reuse):mkdtempSync(path.join(tmpdir(),'staract-local-auth-'));
const npmCli=process.env.npm_execpath;
function cli(args){
 if(!npmCli)throw new Error('Run this rehearsal through npm run test:auth:local');
 const result=spawnSync(process.execPath,[npmCli,'exec','--yes','--package=supabase@2.120.0','--','supabase',...args,'--workdir',project],{encoding:'utf8',windowsHide:true,maxBuffer:20*1024*1024});
 if(result.status!==0)throw new Error(`Local Auth ${args[0]} failed; no hosted fallback attempted`);
 return result.stdout;
}
let child,owned=false,stopping;
function stop(){return stopping||=(async()=>{
 if(child?.pid&&child.exitCode===null){
  child.send({stop:true});
  await new Promise(resolve=>child.once('close',resolve));
 }
 if(owned)cli(['stop','--project-id',projectId]);
})();}
let projectId;
for(const [signal,code]of [['SIGINT',130],['SIGTERM',143]])process.once(signal,()=>{void stop().finally(()=>process.exit(code));});
async function main(){
 if(!process.env.E2E_POSTGRES_URL)throw new Error('Set E2E_POSTGRES_URL to the disposable local staract_test control database');
 try{
  if(!reuse){
   cli(['init']);const file=path.join(project,'supabase','config.toml');let config=readFileSync(file,'utf8');
   projectId='staract-local-auth-'+randomUUID().replaceAll('-','').slice(0,20);
   config=config.replace(/^project_id = .*$/m,`project_id = "${projectId}"`).replace(/^site_url = .*$/m,'site_url = "http://127.0.0.1:13000"')
    .replace(/^additional_redirect_urls = .*$/m,'additional_redirect_urls = ["http://127.0.0.1:13000/auth/callback**"]')
    .replace(/^jwt_expiry = .*$/m,'jwt_expiry = 60').replace(/^# signing_keys_path = .*$/m,'signing_keys_path = "./signing_keys.json"')
    .replace(/(\[auth.email\][\s\S]*?enable_confirmations = )false/,'$1true')
    .replace(/(\[auth.email\][\s\S]*?max_frequency = )"[^"]*"/,'$1"1s"')
    .replace(/^email_sent = .*$/m,'email_sent = 1000').replace(/^token_refresh = .*$/m,'token_refresh = 10000').replace(/^sign_in_sign_ups = .*$/m,'sign_in_sign_ups = 1000');
   writeFileSync(file,config);writeFileSync(path.join(project,'supabase','signing_keys.json'),'[]',{mode:0o600});cli(['gen','signing-key','--algorithm','ES256','--append','--yes']);
   owned=true;cli(['start','-x','realtime,storage-api,imgproxy,postgrest,postgres-meta,studio,edge-runtime,logflare,vector,supavisor']);
  }else{
   projectId=readFileSync(path.join(project,'supabase','config.toml'),'utf8').match(/^project_id = "([^"]+)"/m)?.[1];
   if(!/^staract-local-auth-[a-z0-9]+$/.test(projectId||''))throw new Error('Rehearsal requires a dedicated StarAct local Auth project');
  }
  const status=JSON.parse(cli(['status','--output','json']));
  if(new URL(status.API_URL).origin!=='http://127.0.0.1:54321')throw new Error('Auth rehearsal requires the isolated loopback API');
  const env={...process.env,E2E_AUTH_URL:status.API_URL,E2E_AUTH_KEY:status.PUBLISHABLE_KEY,E2E_AUTH_ADMIN_KEY:status.SECRET_KEY,E2E_AUTH_CONTAINER:`supabase_auth_${projectId}`};
  child=spawn(process.execPath,['scripts/e2e-local.cjs','-c','playwright.auth.config.ts',...process.argv.slice(2)],{cwd:frontend,env,stdio:['inherit','inherit','inherit','ipc'],windowsHide:true});
  process.exitCode=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',code=>resolve(code??1));});
 }finally{await stop();}
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
