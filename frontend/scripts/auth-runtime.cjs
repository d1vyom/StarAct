/* Native test configuration and least-authority child environments. */
function sectionValue(config, section, key, value) {
  const escaped=section.replaceAll('.', '\\.');
  const pattern=new RegExp(`(^\\[${escaped}\\][^\\r\\n]*\\r?\\n)([\\s\\S]*?)(?=^\\[|$(?![\\s\\S]))`,'m');
  const entry=new RegExp(`^(?:# )?${key} = [^\\r\\n]*`,'m');
  const match=config.match(pattern);
  if(!match||!entry.test(match[2]))throw new Error(`Missing local provider setting: ${section}.${key}`);
  return config.replace(pattern,(_,header,body)=>header+body.replace(entry,`${key} = ${value}`));
}
function isolatedAuthConfig(config,id) {
  if(!/^staract-local-auth-[a-z0-9]+$/.test(id))throw new Error('Foreign provider identity');
  config=config.replace(/^project_id = .*$/m,`project_id = "${id}"`);
  for(const [section,key,value] of [
    ['api','port','15421'],['db','port','15422'],['db','shadow_port','15420'],
    ['local_smtp','port','15424'],['local_smtp','smtp_port','15425'],['local_smtp','pop3_port','15426'],
    ['auth','site_url','"http://127.0.0.1:13000"'],['auth','additional_redirect_urls','["http://127.0.0.1:13000/auth/callback**"]'],
    ['auth','jwt_expiry','60'],['auth','signing_keys_path','"./signing_keys.json"'],
    ['auth.email','enable_confirmations','true'],['auth.email','max_frequency','"1s"'],
    ['auth.rate_limit','email_sent','1000'],['auth.rate_limit','token_refresh','10000'],['auth.rate_limit','sign_in_sign_ups','1000'],
    ['storage','enabled','true'],
  ])config=sectionValue(config,section,key,value);
  return config;
}
function serviceEnvironment(env,role) {
  if(!['api','frontend'].includes(role))throw new Error('Unknown application service');
  const result={...env};
  delete result.E2E_AUTH_ADMIN_KEY;delete result.E2E_STORAGE_KEY;
  if(role==='frontend')delete result.SUPABASE_STORAGE_KEY;
  return result;
}
module.exports={isolatedAuthConfig,serviceEnvironment};
