/* Reproducible local-only managed Auth rehearsal; never links a hosted project. */
const {spawnSync,spawn}=require('node:child_process');
const {mkdtempSync,readFileSync,writeFileSync,realpathSync,rmSync}=require('node:fs');
const net=require('node:net');
const path=require('node:path');
const {tmpdir}=require('node:os');
const {randomUUID}=require('node:crypto');
const {isolatedAuthConfig}=require('./auth-runtime.cjs');
const frontend=path.resolve(__dirname,'..');
const reuse=process.env.STARACT_AUTH_PROJECT;
const project=mkdtempSync(path.join(tmpdir(),'staract-local-auth-'));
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
 if(owned)cli(['stop','--project-id',projectId,'--no-backup']);
 const resolved=realpathSync(project);
 if(path.dirname(resolved)!==realpathSync(tmpdir())||!path.basename(resolved).startsWith('staract-local-auth-'))throw new Error('Refusing an unexpected temporary provider cleanup path');
 rmSync(resolved,{recursive:true,force:true});
})();}
let projectId;
for(const [signal,code]of [['SIGINT',130],['SIGTERM',143]])process.once(signal,()=>{void stop().finally(()=>process.exit(code));});
async function main(){
 try{
   if(reuse)throw new Error('Auth/Storage rehearsal requires a fresh disposable project; retained provider reuse is refused');
   if(!process.env.E2E_POSTGRES_URL)throw new Error('Set E2E_POSTGRES_URL to the disposable local staract_test control database');
   for(const port of [15420,15421,15422,15424,15425,15426])await new Promise((resolve,reject)=>{
    const probe=net.createServer();probe.once('error',()=>reject(new Error(`Refusing occupied local provider port ${port}`)));
    probe.listen(port,'127.0.0.1',()=>probe.close(resolve));
   });
   cli(['init']);const file=path.join(project,'supabase','config.toml');let config=readFileSync(file,'utf8');
   projectId='staract-local-auth-'+randomUUID().replaceAll('-','').slice(0,20);
   config=isolatedAuthConfig(config,projectId);
   writeFileSync(file,config);writeFileSync(path.join(project,'supabase','signing_keys.json'),'[]',{mode:0o600});cli(['gen','signing-key','--algorithm','ES256','--append','--yes']);
   owned=true;cli(['start','-x','realtime,imgproxy,postgres-meta,studio,edge-runtime,logflare,vector,supavisor']);
  const status=JSON.parse(cli(['status','--output','json']));
  if(new URL(status.API_URL).origin!=='http://127.0.0.1:15421'||!status.SERVICE_ROLE_KEY)throw new Error('Auth rehearsal requires the selected isolated loopback provider');
  const env={...process.env,E2E_AUTH_URL:status.API_URL,E2E_AUTH_KEY:status.PUBLISHABLE_KEY,E2E_AUTH_ADMIN_KEY:status.SECRET_KEY,E2E_AUTH_CONTAINER:`supabase_auth_${projectId}`,E2E_STORAGE_KEY:status.SERVICE_ROLE_KEY,E2E_STORAGE_CONTAINER:`supabase_storage_${projectId}`,E2E_MAIL_URL:'http://127.0.0.1:15424'};
  const bucket=spawnSync('python',['-m','scripts.local_storage','--setup'],{cwd:path.resolve(frontend,'../backend'),env:{...env,SUPABASE_URL:status.API_URL,SUPABASE_STORAGE_KEY:status.SERVICE_ROLE_KEY},encoding:'utf8',windowsHide:true});
  if(bucket.status!==0){
   const diagnostic=bucket.stderr.split(/\r?\n/).find(line=>/^Local bucket operation failed \(HTTP [1-5][0-9]{2}\)\.$/.test(line))||'Local bucket settings or readiness need review.';
   throw new Error(`Private isolated Storage bucket setup failed; no hosted fallback attempted. ${diagnostic}`);
  }
  console.log('Isolated local Auth/Storage provider ready. Retained preview provider untouched.');
  child=spawn(process.execPath,['scripts/e2e-local.cjs','-c','playwright.auth.config.ts',...process.argv.slice(2)],{cwd:frontend,env,stdio:['inherit','inherit','inherit','ipc'],windowsHide:true});
  process.exitCode=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',code=>resolve(code??1));});
 }finally{await stop();}
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
