/* Run the real isolated runner, then verify normal and interrupted cleanup. */
const {spawn,spawnSync}=require('node:child_process');
const net=require('node:net');
const path=require('node:path');
const assert=require('node:assert/strict');
const frontend=path.resolve(__dirname,'..');
const backend=path.resolve(frontend,'../backend');
function databases(){
 const code="import os,json; from scripts.e2e_database import target; from sqlalchemy import create_engine,text; from uuid import uuid4; p,_=target(os.environ['E2E_POSTGRES_URL'],str(uuid4())); e=create_engine(p,connect_args={'prepare_threshold':None}); c=e.connect(); print(json.dumps(sorted(c.execute(text(\"SELECT datname FROM pg_database WHERE datname LIKE 'staract_e2e_%'\")).scalars()))); c.close(); e.dispose()";
 const result=spawnSync('python',['-c',code],{cwd:backend,env:process.env,encoding:'utf8',windowsHide:true});
 assert.equal(result.status,0,'Local control database inspection failed');return JSON.parse(result.stdout);
}
function listening(port){return new Promise(resolve=>{const socket=net.connect({host:'127.0.0.1',port});socket.once('connect',()=>{socket.destroy();resolve(true);});socket.once('error',()=>resolve(false));});}
async function run(interrupt){
 const child=spawn(process.execPath,['scripts/e2e-local.cjs','--list'],{cwd:frontend,env:process.env,stdio:['ignore','pipe','pipe','ipc'],windowsHide:true});
 let output='';child.stdout.on('data',data=>{output+=data;});child.stderr.on('data',()=>{});
 const closed=new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',resolve);});
 const timer=setTimeout(()=>{if(child.exitCode===null){child.send({stop:true});}},60000);
 try{
  if(interrupt){
   for(let n=0;n<100;n++){
    if(child.exitCode!==null)throw new Error('Runner exited before interruption point');
    if(await listening(13000)){child.send({stop:true});break;}
    await new Promise(resolve=>setTimeout(resolve,300));
    if(n===99)throw new Error('Runner never reached interruption point');
   }
  }
  const code=await closed;
  assert.equal(code,interrupt?130:0,`Runner ${interrupt?'interruption':'normal IPC'} exit failed`);
  assert.match(output,/Isolated test artifacts:/);
  assert.equal(await listening(13000),false,'Owned frontend port remained open');
  assert.equal(await listening(18000),false,'Owned API port remained open');
 }finally{clearTimeout(timer);if(child.exitCode===null){child.send({stop:true});await closed;}}
}
(async()=>{
 assert(process.env.E2E_POSTGRES_URL,'Set the disposable loopback staract_test control URL');
 assert.equal(await listening(13000),false,'Port13000 already belongs to another process');
 assert.equal(await listening(18000),false,'Port18000 already belongs to another process');
 const before=databases();await run(false);assert.deepEqual(databases(),before);
 await run(true);assert.deepEqual(databases(),before);
 console.log('Runner normal IPC exit and interrupted exit passed; owned ports and databases released.');
})().catch(error=>{console.error(error.message);process.exitCode=1;});
