import { test, expect } from '@playwright/test';
import { forwardApi, routePolicy } from '../src/lib/server/gateway';
import { NextRequest } from 'next/server';
import { POST as authAction } from '../src/app/auth/[action]/route';

const realFetch = global.fetch;
test.afterEach(() => { global.fetch = realFetch; });

test('only explicitly allowed API route and method pairs can be forwarded', () => {
  expect(routePolicy('GET', 'businesses')).toBe('public');
  expect(routePolicy('POST', 'businesses')).toBe('user');
  expect(routePolicy('GET', 'admin/overview')).toBe('admin');
  for (const path of ['https://evil.test', '//evil.test', '../auth/user', 'businesses/../admin/overview', 'businesses%2f1', 'admin/unknown', 'auth/request-otp']) {
    expect(routePolicy('GET', path)).toBeNull();
  }
  expect(routePolicy('DELETE', 'admin/overview')).toBeNull();
});

test('public gateway strips forged authority and preserves binary content privately', async () => {
  process.env.API_URL = 'http://127.0.0.1:18000';
  let headers: Headers | undefined;
  global.fetch = async (url, init) => {
    expect(String(url)).toBe('http://127.0.0.1:18000/api/businesses');
    headers = new Headers(init?.headers);
    return new Response('binary-test', { headers: { 'content-type': 'application/octet-stream', 'set-cookie': 'evil=1', 'access-control-allow-origin': '*' } });
  };
  const response = await forwardApi(new NextRequest('https://staract.test/api/backend/businesses', { headers: { authorization: 'Bearer forged', 'x-admin-token': 'forged', 'x-session-token': 'forged', cookie: 'foreign=secret' } }), ['businesses']);
  expect(response.status).toBe(200);
  for (const header of ['authorization', 'x-admin-token', 'x-session-token', 'cookie']) expect(headers?.has(header)).toBe(false);
  expect(await response.text()).toBe('binary-test');
  expect(response.headers.get('set-cookie')).toBeNull();
  expect(response.headers.get('cache-control')).toBe('private, no-store');
});

test('admin authority can only come from its server cookie', async () => {
  global.fetch = async () => { throw new Error('Forged authority must not reach upstream'); };
  const response = await forwardApi(new NextRequest('https://staract.test/api/backend/admin/overview', { headers: { 'x-admin-token': 'forged' } }), ['admin', 'overview']);
  expect(response.status).toBe(401);
});

test('cross-origin mutation is rejected before authentication or upstream calls', async () => {
  process.env.APP_ORIGIN = 'https://staract.test';
  global.fetch = async () => { throw new Error('Cross-origin request must not reach upstream'); };
  const response = await forwardApi(new NextRequest('https://staract.test/api/backend/businesses', { method: 'POST', headers: { origin: 'https://evil.test' } }), ['businesses']);
  expect(response.status).toBe(403);
});

test('unknown route cannot select an external upstream', async () => {
  global.fetch = async () => { throw new Error('Unknown route must not reach upstream'); };
  const response = await forwardApi(new NextRequest('https://staract.test/api/backend/x'), ['https:', '', 'evil.test']);
  expect(response.status).toBe(404);
});

test('JSON bodies are bounded even without a trustworthy content-length', async () => {
  process.env.APP_ORIGIN = 'https://staract.test';
  const csrf = 'a'.repeat(64);
  global.fetch = async () => { throw new Error('Oversize body must not reach upstream'); };
  const response = await forwardApi(new NextRequest('https://staract.test/api/backend/admin/import', { method: 'POST', headers: { origin: 'https://staract.test', cookie: `staract-admin=isolated; staract-csrf=${csrf}`, 'x-csrf-token': csrf, 'content-type': 'application/json' }, body: JSON.stringify({ text: 'x'.repeat(65536) }) }), ['admin', 'import']);
  expect(response.status).toBe(413);
});

test('empty streamed action posts reach upstream without a JSON content type', async () => {
  process.env.APP_ORIGIN = 'https://staract.test';
  process.env.API_URL = 'http://127.0.0.1:18000';
  const csrf = 'a'.repeat(64);
  global.fetch = async (_url, init) => {
    expect(init?.method).toBe('POST'); expect(init?.body).toBeUndefined();
    return Response.json({job_id: 1});
  };
  const response = await forwardApi(new NextRequest('https://staract.test/api/backend/admin/import/1/retry', {
    method: 'POST', body: '', headers: {origin:'https://staract.test', cookie:`staract-admin=isolated; staract-csrf=${csrf}`, 'x-csrf-token':csrf},
  }), ['admin','import','1','retry']);
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({job_id:1});
});

const photoCsrf='b'.repeat(64);
const photoUser={id:'8b7d635f-ce90-44ed-ae7e-f970ec078d68',email:'isolated@example.test',email_confirmed_at:'2026-10-14T00:00:00Z',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:'2026-10-14T00:00:00Z'};
const photoJwt=`${Buffer.from('{"alg":"HS256"}').toString('base64url')}.${Buffer.from(JSON.stringify({sub:photoUser.id,exp:Math.floor(Date.now()/1000)+3600,iat:Math.floor(Date.now()/1000)})).toString('base64url')}.test-signature`;
async function photoSession() {
  process.env.APP_ORIGIN='https://staract.test';process.env.API_URL='http://127.0.0.1:18000';
  process.env.SUPABASE_URL='https://project.test';process.env.SUPABASE_PUBLISHABLE_KEY='public-test-key';
  global.fetch=async()=>Response.json({user:photoUser,access_token:photoJwt,refresh_token:'isolated-refresh',expires_in:3600,token_type:'bearer'});
  const signedIn=await authAction(new NextRequest('https://staract.test/auth/sign-in',{method:'POST',headers:{origin:'https://staract.test',cookie:`staract-csrf=${photoCsrf}`,'x-csrf-token':photoCsrf,'content-type':'application/json'},body:JSON.stringify({email:photoUser.email,password:'isolated-password'})}),{params:Promise.resolve({action:'sign-in'})});
  expect(signedIn.status).toBe(200);
  return `staract-csrf=${photoCsrf}; `+signedIn.cookies.getAll().map(c=>`${c.name}=${c.value}`).join('; ');
}

test('photo routes have explicit method policies',()=>{
  expect(routePolicy('GET','posts/1/photo')).toBe('optional');
  expect(routePolicy('POST','posts/1/photo')).toBe('user');
  expect(routePolicy('DELETE','posts/1/photo')).toBe('user');
  expect(routePolicy('PATCH','posts/1/photo')).toBeNull();
});

test('photo multipart carries server identity and photo precondition only',async()=>{
  const cookie=await photoSession();let seen=false;
  global.fetch=async(input,init)=>{
    if(String(input).startsWith('https://project.test'))return Response.json(photoUser);
    seen=true;const headers=new Headers(init?.headers);
    expect(headers.get('authorization')).toBe(`Bearer ${photoJwt}`);
    expect(headers.get('if-match')).toBe('"none"');
    expect(headers.get('content-type')).toContain('multipart/form-data;');
    expect(headers.has('cookie')).toBe(false);expect(headers.has('x-admin-token')).toBe(false);
    return Response.json({photo:null});
  };
  const form=new FormData();form.set('file',new File(['isolated'],'owner.png',{type:'image/png'}));
  const response=await forwardApi(new NextRequest('https://staract.test/api/backend/posts/1/photo',{method:'POST',headers:{origin:'https://staract.test',cookie,'x-csrf-token':photoCsrf,'if-match':'"none"',authorization:'Bearer forged','x-admin-token':'forged'},body:form}),['posts','1','photo']);
  expect(response.status).toBe(200);expect(seen).toBe(true);
});

test('streamed photo bodies cannot exceed the multipart envelope',async()=>{
  const cookie=await photoSession();let upstream=false;
  global.fetch=async(input)=>{if(String(input).startsWith('https://project.test'))return Response.json(photoUser);upstream=true;return Response.json({});};
  const stream=new ReadableStream<Uint8Array>({start(controller){controller.enqueue(new Uint8Array(5*1024*1024+65537));controller.close();}});
  const response=await forwardApi(new NextRequest('https://staract.test/api/backend/posts/1/photo',{method:'POST',headers:{origin:'https://staract.test',cookie,'x-csrf-token':photoCsrf,'if-match':'"none"','content-type':'multipart/form-data; boundary=x'},body:stream,duplex:'half'} as ConstructorParameters<typeof NextRequest>[1]),['posts','1','photo']);
  expect(response.status).toBe(413);expect(upstream).toBe(false);
});

test('photo reads stay private and retain only safe binary headers',async()=>{
  process.env.API_URL='http://127.0.0.1:18000';
  global.fetch=async()=>new Response('RIFF1234WEBPisolated',{headers:{'content-type':'image/webp','x-content-type-options':'nosniff','set-cookie':'foreign=secret','x-provider-key':'private'}});
  const response=await forwardApi(new NextRequest('https://staract.test/api/backend/posts/1/photo?v=isolated',{headers:{authorization:'Bearer forged'}}),['posts','1','photo']);
  expect(response.status).toBe(200);expect(await response.text()).toBe('RIFF1234WEBPisolated');
  expect(response.headers.get('cache-control')).toBe('private, no-store');expect(response.headers.get('x-content-type-options')).toBe('nosniff');
  expect(response.headers.has('set-cookie')).toBe(false);expect(response.headers.has('x-provider-key')).toBe(false);
});

test('photo mutations reject foreign origins and incomplete csrf',async()=>{
  process.env.APP_ORIGIN='https://staract.test';global.fetch=async()=>{throw new Error('Invalid mutation reached provider');};
  for(const headers of [{origin:'https://foreign.test'},{origin:'https://staract.test'}]){
    const response=await forwardApi(new NextRequest('https://staract.test/api/backend/posts/1/photo',{method:'DELETE',headers}),['posts','1','photo']);
    expect(response.status).toBe(403);
  }
});

test('photo multipart exception is limited to POST and unrelated routes cannot carry photo versions',async()=>{
  const cookie=await photoSession();
  global.fetch=async(input,init)=>{
    if(String(input).startsWith('https://project.test'))return Response.json(photoUser);
    expect(new Headers(init?.headers).has('if-match')).toBe(false);
    return Response.json({});
  };
  const form=new FormData();form.set('file',new File(['isolated'],'x.png',{type:'image/png'}));
  const rejected=await forwardApi(new NextRequest('https://staract.test/api/backend/posts/1/photo',{method:'DELETE',headers:{origin:'https://staract.test',cookie,'x-csrf-token':photoCsrf,'if-match':'"none"'},body:form}),['posts','1','photo']);
  expect(rejected.status).toBe(415);
  const unrelated=await forwardApi(new NextRequest('https://staract.test/api/backend/businesses',{headers:{'if-match':'"none"'}}),['businesses']);
  expect(unrelated.status).toBe(200);
});

test('photo gateway rejects upstream redirects',async()=>{
  process.env.API_URL='http://127.0.0.1:18000';global.fetch=async()=>new Response(null,{status:302,headers:{location:'https://foreign.test/image'}});
  const response=await forwardApi(new NextRequest('https://staract.test/api/backend/posts/1/photo'),['posts','1','photo']);
  expect(response.status).toBe(502);expect(response.headers.has('location')).toBe(false);
});
