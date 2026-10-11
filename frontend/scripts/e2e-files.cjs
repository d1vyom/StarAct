const {readFileSync,writeFileSync}=require('node:fs');
const path=require('node:path');
function snapshotFiles(frontend){
 return {config:readFileSync(path.join(frontend,'tsconfig.json'),'utf8'),env:readFileSync(path.join(frontend,'next-env.d.ts'),'utf8')};
}
function restoreGeneratedFiles(frontend,runId,snapshot){
 if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(runId))throw new Error('Invalid isolated run ID');
 const configPath=path.join(frontend,'tsconfig.json');
 const current=JSON.parse(readFileSync(configPath,'utf8'));
 current.include=current.include.filter(value=>!value.startsWith(`.next/e2e-${runId}/`));
 writeFileSync(configPath,JSON.stringify(current)===JSON.stringify(JSON.parse(snapshot.config))?snapshot.config:JSON.stringify(current,null,2)+'\n');
 const envPath=path.join(frontend,'next-env.d.ts');const env=readFileSync(envPath,'utf8');
 const normalize=value=>value.replace(/\.next(?:\/e2e-[a-f0-9-]+)?(?:\/dev)?\/types\//g,'.next/types/');
 if(env.includes(`.next/e2e-${runId}/`)&&normalize(env)===normalize(snapshot.env))writeFileSync(envPath,snapshot.env);
}
module.exports={snapshotFiles,restoreGeneratedFiles};
