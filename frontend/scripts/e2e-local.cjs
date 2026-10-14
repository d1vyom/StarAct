/* Each run owns its service processes, explicit database and private artifacts. */
const { spawn, spawnSync } = require('node:child_process');
const { mkdtempSync, openSync, closeSync, rmSync, existsSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const {snapshotFiles,restoreGeneratedFiles}=require('./e2e-files.cjs');
const {serviceEnvironment}=require('./auth-runtime.cjs');

const frontend = path.resolve(__dirname, '..');
const backend = path.resolve(frontend, '..', 'backend');
const output = mkdtempSync(path.join(tmpdir(), 'staract-e2e-'));
const db = path.join(output, 'isolated.db');
const runId = randomUUID();
const sourceSnapshot=snapshotFiles(frontend);
const localAuth=process.env.E2E_AUTH_URL||'';
if(localAuth&&!['localhost','127.0.0.1','[::1]'].includes(new URL(localAuth).hostname))throw new Error('Auth integration tests require an isolated loopback provider');
const env = { ...process.env,
  DATABASE_URL: `sqlite:///${db.replaceAll('\\', '/')}`, ALLOW_SQLITE: 'true',
  ADMIN_TOKEN: randomUUID(), OPENAI_API_KEY: '', COMMISSION_RATE:'0.10', E2E_RUN_ID: runId,
  SUPABASE_URL:localAuth,SUPABASE_PUBLISHABLE_KEY:process.env.E2E_AUTH_KEY||'',
  SUPABASE_STORAGE_KEY:localAuth?(process.env.E2E_STORAGE_KEY||''):'',
  AUTH_EMAIL_DELIVERY:localAuth?'local':'',
  AUTH_LOCAL_INBOX_URL:localAuth?(process.env.E2E_MAIL_URL||''):'',
  FRONTEND_ORIGIN: 'http://127.0.0.1:13000', NEXT_PUBLIC_API_URL: 'http://127.0.0.1:18000',
  APP_ORIGIN: 'http://127.0.0.1:13000', API_URL: 'http://127.0.0.1:18000',
  E2E_API_URL: 'http://127.0.0.1:18000', E2E_BASE_URL: 'http://127.0.0.1:13000',
  E2E_OUTPUT_DIR: path.join(output, 'results'),
};
env.E2E_ADMIN_TOKEN = env.ADMIN_TOKEN;
const children = [];
const handles = [];
let postgresCreated=false;
function postgres(action){
  const result=spawnSync('python',['scripts/e2e_database.py',action,runId],{cwd:backend,env,encoding:'utf8',windowsHide:true});
  if(result.status!==0)throw new Error('Isolated PostgreSQL operation failed; refusing an alternate target');
  return result.stdout.trim();
}
function service(command, args, cwd, label) {
  const fd = openSync(path.join(output, `${label}.log`), 'w'); handles.push(fd);
  const child = spawn(command, args, { cwd, env:serviceEnvironment(env,label==='api'?'api':'frontend'), stdio: ['ignore', fd, fd], windowsHide: true, detached:process.platform!=='win32' });
  children.push(child);
  child.closed = new Promise(resolve => child.once('close', resolve));
  child.on('error', error => console.error(`${label}: ${error.message}`));
  return child;
}
async function ready(url, child, expectedRun) {
  for (let n = 0; n < 120; n++) {
    if (child.exitCode !== null) throw new Error(`Service exited; logs: ${output}`);
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
      if (response.ok && (!expectedRun || (await response.json()).test_run === expectedRun)) return;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  throw new Error(`Service did not become ready; logs: ${output}`);
}
async function stopOwned() {
  for (const child of children.reverse()) {
    if (!child.pid || child.exitCode !== null) continue;
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
    else {try{process.kill(-child.pid,'SIGTERM');}catch(error){if(error.code!=='ESRCH')throw error;}}
  }
  await Promise.all(children.map(child => child.closed));
  for (const fd of handles) closeSync(fd);
  restoreGeneratedFiles(frontend,runId,sourceSnapshot);
  if(postgresCreated){postgres('drop');postgresCreated=false;}
  for (const suffix of ['', '-wal', '-shm', '-journal']) {
    const target = db + suffix;
    if (path.dirname(target) !== output) throw new Error('Unexpected cleanup path');
    // Windows can release a killed process's SQLite handle after its exit event.
    for (let attempt = 0; existsSync(target); attempt++) {
      try { rmSync(target); }
      catch (error) {
        if (attempt >= 20 || !['EBUSY', 'EPERM'].includes(error.code)) throw error;
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
  }
}
let stopPromise;
function stop(){return stopPromise||=(stopOwned());}
for(const [signal,code] of [['SIGINT',130],['SIGTERM',143]])process.once(signal,()=>{void stop().finally(()=>process.exit(code));});
process.on('message',message=>{if(message?.stop===true)void stop().finally(()=>process.exit(130));});
async function main() {
  console.log(`Isolated test artifacts: ${output}`);
  try {
    if(env.E2E_POSTGRES_URL){env.DATABASE_URL=postgres('create');env.ALLOW_SQLITE='false';postgresCreated=true;}
    const migration = spawnSync('python', ['-m', 'alembic', 'upgrade', 'head'], { cwd: backend, env, encoding: 'utf8', windowsHide: true });
    if (migration.status !== 0) throw new Error(`Isolated migration failed: ${migration.stderr}`);
    const api = service('python', ['-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', '18000'], backend, 'api');
    await ready(`${env.E2E_API_URL}/api/health`, api, runId);
    const web = service(process.execPath, ['node_modules/next/dist/bin/next', 'dev', '--hostname', '127.0.0.1', '-p', '13000'], frontend, 'frontend');
    await ready(`${env.E2E_BASE_URL}/api/health`, web, runId);
    const tests = spawn(process.execPath, ['node_modules/@playwright/test/cli.js', 'test', ...process.argv.slice(2)], { cwd: frontend, env, stdio: 'inherit', windowsHide: true, detached:process.platform!=='win32' });
    children.push(tests);
    tests.closed = new Promise(resolve => tests.once('close', resolve));
    const code = await new Promise((resolve, reject) => { tests.on('error', reject); tests.on('exit', resolve); });
    process.exitCode = code ?? 1;
  } finally { await stop(); if(process.connected)process.disconnect(); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
