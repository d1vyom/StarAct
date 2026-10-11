import {test,expect} from '@playwright/test';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import * as files from '../scripts/e2e-files.cjs';
test('browser harness restores only its generated source changes',()=>{
 const dir=mkdtempSync(path.join(tmpdir(),'staract-config-test-'));const id='11111111-1111-4111-8111-111111111111';
 try{
  const original=JSON.stringify({include:['src/**/*.ts'],compilerOptions:{strict:true}});const env='import "./.next/types/routes.d.ts";\n';
  writeFileSync(path.join(dir,'tsconfig.json'),original);writeFileSync(path.join(dir,'next-env.d.ts'),env);
  expect(typeof files.snapshotFiles).toBe('function');const snapshot=files.snapshotFiles(dir);
  writeFileSync(path.join(dir,'tsconfig.json'),JSON.stringify({include:['src/**/*.ts',`.next/e2e-${id}/types/**/*.ts`],compilerOptions:{strict:true},userChange:true}));
  writeFileSync(path.join(dir,'next-env.d.ts'),env.replace('.next/types',`.next/e2e-${id}/dev/types`));
  files.restoreGeneratedFiles(dir,id,snapshot);
  expect(JSON.parse(readFileSync(path.join(dir,'tsconfig.json'),'utf8'))).toEqual({include:['src/**/*.ts'],compilerOptions:{strict:true},userChange:true});
  expect(readFileSync(path.join(dir,'next-env.d.ts'),'utf8')).toBe(env);
 }finally{expect(path.dirname(dir)).toBe(tmpdir());rmSync(dir,{recursive:true,force:true});}
});
