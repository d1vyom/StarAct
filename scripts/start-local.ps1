param(
  [string]$RuntimeFile = (Join-Path $PSScriptRoot '../.local/preview.json'),
  [switch]$CheckOnly,
  [switch]$EnableSmtp,
  [switch]$EnablePhotos,
  [switch]$Restart
)
$ErrorActionPreference='Stop'
. (Join-Path $PSScriptRoot 'smtp-settings.ps1')
$repo=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$runtime=Get-Content -LiteralPath $RuntimeFile -Raw | ConvertFrom-Json
$database=[Uri]$runtime.database_url
if($database.Scheme -notin @('postgresql','postgresql+psycopg') -or $database.Host -notin @('127.0.0.1','localhost') -or $database.Port -ne 15432 -or $database.AbsolutePath -notmatch '^/staract_[a-z0-9_]+$' -or $database.Query -or $database.Fragment){throw 'Refusing a database outside the reviewed local PostgreSQL target'}
$providerConfig=Join-Path $runtime.auth_project 'supabase/config.toml'
$providerInfoCode='import json,sys,tomllib; d=tomllib.load(open(sys.argv[1],"rb")); print(json.dumps({"id":d.get("project_id"),"confirm":d.get("auth",{}).get("email",{}).get("enable_confirmations"),"smtp":d.get("auth",{}).get("email",{}).get("smtp",{}).get("enabled",False)}))'
$providerInfoText=& python -c $providerInfoCode $providerConfig 2>$null
if($LASTEXITCODE -ne 0){throw 'Refusing an unreadable local Auth configuration'}
$providerInfo=$providerInfoText | ConvertFrom-Json
if($providerInfo.id -notmatch '^staract-local-auth-[a-z0-9]+$' -or $providerInfo.confirm -ne $true){throw 'Refusing a foreign Auth project or disabled email confirmation'}
if(-not(Test-Path -LiteralPath $runtime.admin_token_file)){throw 'Refusing startup without the selected private team token file'}
$local=Join-Path $repo '.local'
$stateFile=Join-Path $local 'processes.json'
if($EnableSmtp){
  $smtpSettings=Read-SmtpSettings (Join-Path $repo '.env.smtp.local')
  & python (Join-Path $PSScriptRoot 'configure-local-smtp.py') --project $runtime.auth_project --settings (Join-Path $repo '.env.smtp.local') --check
  if($LASTEXITCODE -ne 0){throw 'SMTP settings are incomplete; no fallback to local delivery'}
}elseif($providerInfo.smtp){throw 'SMTP is already enabled; supply -EnableSmtp to load its private credentials'}
if($Restart -and (Test-Path -LiteralPath $stateFile)){
  $state=Get-Content -LiteralPath $stateFile -Raw|ConvertFrom-Json
  $targets=@()
  foreach($entry in @($state.api,$state.web)){
    $process=Get-CimInstance Win32_Process -Filter "ProcessId=$($entry.pid)"
    if($process){
      if($process.CommandLine -notlike "*$repo*" -or $process.CreationDate.ToUniversalTime().ToString('o') -ne ([datetime]$entry.created).ToUniversalTime().ToString('o')){throw 'Refusing to stop a process whose ownership changed'}
      $targets+=$process.ProcessId
    }
  }
  if($CheckOnly){throw 'Refusing CheckOnly with Restart; no processes were stopped'}
  foreach($ownedPid in $targets){Stop-Process -Id $ownedPid}
}
foreach($port in @(3000,8000)){if(Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue){throw "Refusing occupied port$port; no unknown process will be stopped"}}
if($CheckOnly){Write-Output 'Local target configuration and free ports validated; no provider/database changes.';exit 0}
New-Item -ItemType Directory -Force $local | Out-Null
$node=(Get-Command node).Source
$npmCli=Join-Path (Split-Path $node) 'node_modules/npm/bin/npm-cli.js'
if(-not(Test-Path $npmCli)){throw 'Node24/npm CLI is required'}
$null=& docker info --format '{{.ServerVersion}}' 2> (Join-Path $local 'docker-status.log')
if($LASTEXITCODE -ne 0){$null=& docker desktop start --timeout 60;if($LASTEXITCODE -ne 0){throw 'Start Docker Desktop and retry'}}
$binding=& docker inspect staract-rebuild-postgres --format '{{json .HostConfig.PortBindings}}' 2>$null
if($LASTEXITCODE -ne 0 -or ($binding|ConvertFrom-Json).'5432/tcp'[0].HostIp -ne '127.0.0.1' -or ($binding|ConvertFrom-Json).'5432/tcp'[0].HostPort -ne '15432'){throw 'Refusing an unreviewed PostgreSQL container; initialize a local target explicitly'}
$null=& docker start staract-rebuild-postgres
if($LASTEXITCODE -ne 0){throw 'Local PostgreSQL did not start'}
$databaseName=$database.AbsolutePath.TrimStart('/')
$exists=& docker exec staract-rebuild-postgres psql -U postgres -d postgres -Atc "SELECT 1 FROM pg_database WHERE datname='$databaseName'"
if($LASTEXITCODE -ne 0 -or $exists.Trim() -ne '1'){throw 'Selected retained database does not exist; no database was created or migrated'}
try{
 if($EnableSmtp){
  & python (Join-Path $PSScriptRoot 'configure-local-smtp.py') --project $runtime.auth_project --settings (Join-Path $repo '.env.smtp.local') --apply
  if($LASTEXITCODE -ne 0){throw 'Local SMTP configuration failed'}
  foreach($property in $smtpSettings.PSObject.Properties){[Environment]::SetEnvironmentVariable($property.Name,$property.Value,'Process')}
  $null=& $node $npmCli exec --yes --package=supabase@2.120.0 -- supabase stop --project-id $providerInfo.id --workdir $runtime.auth_project 2> (Join-Path $local 'auth-stop.log')
  if($LASTEXITCODE -ne 0){throw 'Could not stop the selected local provider with data retained'}
 }
$excluded=if($EnablePhotos){'realtime,imgproxy,postgres-meta,studio,edge-runtime,logflare,vector,supavisor'}else{'realtime,storage-api,imgproxy,postgrest,postgres-meta,studio,edge-runtime,logflare,vector,supavisor'}
$null=& $node $npmCli exec --yes --package=supabase@2.120.0 -- supabase start -x $excluded --workdir $runtime.auth_project 2> (Join-Path $local 'auth-start.log')
if($LASTEXITCODE -ne 0){throw 'Selected local Auth did not start; inspect private local logs'}
$statusText=& $node $npmCli exec --yes --package=supabase@2.120.0 -- supabase status --output json --workdir $runtime.auth_project 2> (Join-Path $local 'auth-status.log')
if($LASTEXITCODE -ne 0){throw 'Selected local Auth status failed'}
$authStatus=$statusText|ConvertFrom-Json
if($authStatus.API_URL -ne 'http://127.0.0.1:54321' -or -not $authStatus.PUBLISHABLE_KEY){throw 'Refusing an unexpected Auth endpoint/key configuration'}
}finally{
# Only the local Auth process needs SMTP authority; API/frontend do not inherit it.
foreach($key in @('HOST','PORT','USER','PASSWORD','FROM','SENDER_NAME')){[Environment]::SetEnvironmentVariable('STARACT_SMTP_'+$key,$null,'Process')}
 $smtpSettings=$null
}
$env:DATABASE_URL=$runtime.database_url;$env:ALLOW_SQLITE='false';$env:OPENAI_API_KEY='';$env:E2E_RUN_ID=''
$env:SUPABASE_URL=$authStatus.API_URL;$env:SUPABASE_PUBLISHABLE_KEY=$authStatus.PUBLISHABLE_KEY
$env:SUPABASE_JWT_AUDIENCE='authenticated';$env:SUPABASE_JWT_ALGORITHMS='["ES256","RS256"]';$env:SUPABASE_ALLOW_LEGACY_HS256='false'
$env:ADMIN_TOKEN=(Get-Content -LiteralPath $runtime.admin_token_file -Raw).Trim();$env:COMMISSION_RATE='0.10'
$env:APP_ORIGIN='http://localhost:3000';$env:FRONTEND_ORIGIN=$env:APP_ORIGIN;$env:API_URL='http://127.0.0.1:8000';$env:NEXT_PUBLIC_API_URL=$env:API_URL
$env:AUTH_EMAIL_DELIVERY=if($EnableSmtp){'smtp'}else{'local'}
$env:SUPABASE_STORAGE_KEY=''
if($EnablePhotos){
  if(-not $authStatus.SERVICE_ROLE_KEY){throw 'Selected local provider has no Storage authority'}
  $env:SUPABASE_STORAGE_KEY=$authStatus.SERVICE_ROLE_KEY
  Push-Location (Join-Path $repo 'backend')
  try{& python -m scripts.local_storage --check > (Join-Path $local 'photo-readiness.log') 2>&1;$photoReady=$LASTEXITCODE -eq 0}finally{Pop-Location}
  if(-not $photoReady){$env:SUPABASE_STORAGE_KEY='';Write-Warning 'Local photo storage is unavailable. Text listings and accounts remain available; run the guarded photo preparation command.'}
}
$api=$null;$web=$null
try{
  $api=Start-Process -FilePath (Get-Command python).Source -ArgumentList @('-m','uvicorn','app.main:app','--app-dir',('"'+(Join-Path $repo 'backend')+'"'),'--host','127.0.0.1','--port','8000') -WorkingDirectory (Join-Path $repo 'backend') -RedirectStandardOutput (Join-Path $local 'api.log') -RedirectStandardError (Join-Path $local 'api-error.log') -WindowStyle Hidden -PassThru
  foreach($key in @('SUPABASE_STORAGE_KEY','E2E_STORAGE_KEY','E2E_AUTH_ADMIN_KEY')){Remove-Item ('Env:'+$key) -ErrorAction SilentlyContinue}
  $web=Start-Process -FilePath $node -ArgumentList @(('"'+(Join-Path $repo 'frontend/node_modules/next/dist/bin/next')+'"'),'start','--hostname','127.0.0.1','--port','3000') -WorkingDirectory (Join-Path $repo 'frontend') -RedirectStandardOutput (Join-Path $local 'web.log') -RedirectStandardError (Join-Path $local 'web-error.log') -WindowStyle Hidden -PassThru
  foreach($url in @('http://127.0.0.1:8000/api/health','http://localhost:3000/api/health')){
    $ready=$false
    for($attempt=0;$attempt -lt 12;$attempt++){try{if((Invoke-RestMethod $url -NoProxy -TimeoutSec 5).status -eq 'ok'){$ready=$true;break}}catch{};Start-Sleep -Milliseconds 500}
    if(-not $ready){throw 'Owned local service did not become healthy; build the frontend and inspect private logs'}
  }
  @{api=@{pid=$api.Id;created=(Get-CimInstance Win32_Process -Filter "ProcessId=$($api.Id)").CreationDate.ToUniversalTime().ToString('o')};web=@{pid=$web.Id;created=(Get-CimInstance Win32_Process -Filter "ProcessId=$($web.Id)").CreationDate.ToUniversalTime().ToString('o')}}|ConvertTo-Json -Depth 3|Set-Content -LiteralPath $stateFile -Encoding utf8
  Write-Output "StarAct ready at http://localhost:3000; email delivery=$env:AUTH_EMAIL_DELIVERY. Retained data preserved; no migrations or deployment."
}catch{
  foreach($child in @($web,$api)){if($child -and -not $child.HasExited){Stop-Process -Id $child.Id}}
  throw
}finally{
  Remove-Item Env:SUPABASE_STORAGE_KEY -ErrorAction SilentlyContinue
}
