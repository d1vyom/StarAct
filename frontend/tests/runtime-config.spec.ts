import { test,expect } from '@playwright/test';
import * as config from '../next.config.mjs';
test('isolated browser runs use their own generated Next directory',()=>{
  const buildDirectory=(config as unknown as {buildDirectory:(id?:string)=>string}).buildDirectory;
  expect(buildDirectory()).toBe('.next');
  expect(buildDirectory('11111111-1111-4111-8111-111111111111')).toBe('.next/e2e-11111111-1111-4111-8111-111111111111');
  expect(()=>buildDirectory('../outside')).toThrow();
});

test('application frontend never inherits Storage or Auth administrator authority',async()=>{
  const authRuntime=await import('../scripts/auth-runtime.cjs');
  const env={SUPABASE_STORAGE_KEY:'private-storage',E2E_STORAGE_KEY:'private-storage',E2E_AUTH_ADMIN_KEY:'private-auth',SUPABASE_PUBLISHABLE_KEY:'public-key',E2E_RUN_ID:'isolated'};
  const web=authRuntime.serviceEnvironment(env,'frontend');
  expect(web.SUPABASE_STORAGE_KEY).toBeUndefined();expect(web.E2E_STORAGE_KEY).toBeUndefined();expect(web.E2E_AUTH_ADMIN_KEY).toBeUndefined();
  expect(web.SUPABASE_PUBLISHABLE_KEY).toBe('public-key');
  expect(authRuntime.serviceEnvironment(env,'api').SUPABASE_STORAGE_KEY).toBe('private-storage');
  expect(env.SUPABASE_STORAGE_KEY).toBe('private-storage');
});

test('isolated provider config changes only owned test settings and uses separate ports',async()=>{
  const authRuntime=await import('../scripts/auth-runtime.cjs');
  const input='project_id = "original"\n[api]\nport = 54321\n[db]\nport = 54322\nshadow_port = 54320\n[local_smtp]\nport = 54324\n# smtp_port = 54325\n# pop3_port = 54326\n[auth]\nsite_url = "http://localhost:3000"\nadditional_redirect_urls = []\njwt_expiry = 3600\n# signing_keys_path = "./signing_keys.json"\n[auth.email]\nenable_confirmations = false\nmax_frequency = "1m"\n[auth.rate_limit]\nemail_sent = 2\ntoken_refresh = 150\nsign_in_sign_ups = 30\n[storage]\nenabled = true\n';
  const value=authRuntime.isolatedAuthConfig(input,'staract-local-auth-disposabletest');
  expect(value).toContain('port = 15421');expect(value).toContain('port = 15422');expect(value).toContain('port = 15424');
  expect(value).toContain('enable_confirmations = true');expect(value).toContain('jwt_expiry = 60');
  expect(value).toContain('[storage]\nenabled = true');
  expect(()=>authRuntime.isolatedAuthConfig(input,'foreign-project')).toThrow();
  expect(()=>authRuntime.isolatedAuthConfig(input.replace('[storage]\nenabled = true','[storage]\n[storage.s3_protocol]\nenabled = true'),'staract-local-auth-disposabletest')).toThrow('storage.enabled');
});
