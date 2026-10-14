param(
  [string]$RuntimeFile = (Join-Path $PSScriptRoot '../.local/preview.json'),
  [switch]$CheckOnly,
  [switch]$Apply
)
$ErrorActionPreference='Stop'
. (Join-Path $PSScriptRoot 'smtp-settings.ps1')
$repo=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
if($CheckOnly -and $Apply){throw 'Refusing CheckOnly with Apply'}
try{
  $runtime=Get-Content -LiteralPath $RuntimeFile -Raw|ConvertFrom-Json
  $database=[uri]$runtime.database_url
  if($database.Scheme -notin @('postgresql','postgresql+psycopg') -or $database.Host -notin @('127.0.0.1','localhost') -or $database.Port -ne 15432 -or $database.AbsolutePath -notmatch '^/staract_[a-z0-9_]+$' -or $database.Query -or $database.Fragment){throw 'Invalid target'}
  $project=(Resolve-Path -LiteralPath $runtime.auth_project).Path
  $config=Join-Path $project 'supabase/config.toml'
  $infoCode='import json,sys,tomllib; d=tomllib.load(open(sys.argv[1],"rb")); print(json.dumps({"id":d.get("project_id"),"port":d.get("api",{}).get("port"),"db_port":d.get("db",{}).get("port"),"confirm":d.get("auth",{}).get("email",{}).get("enable_confirmations"),"site":d.get("auth",{}).get("site_url"),"smtp":d.get("auth",{}).get("email",{}).get("smtp",{}).get("enabled",False)}))'
  $infoText=& python -c $infoCode $config 2>$null
  if($LASTEXITCODE -ne 0){throw 'Invalid provider config'}
  $info=$infoText|ConvertFrom-Json
  $site=[uri]$info.site
  if($info.id -notmatch '^staract-local-auth-[a-z0-9]+$' -or $info.port -ne 54321 -or $info.db_port -ne 54322 -or $info.confirm -ne $true -or $site.Host -notin @('127.0.0.1','localhost') -or $site.Scheme -ne 'http' -or $site.Port -ne 3000 -or $site.UserInfo -or $site.Query -or $site.Fragment -or $site.AbsolutePath -ne '/'){throw 'Invalid provider identity'}
}catch{throw 'Refusing unreviewed local database/provider configuration; no changes made'}
if(-not $Apply){Write-Output 'Local photo targets validated; no services, schema, buckets or configuration changed.';return}

function Get-PhotoOwnedProcesses([string]$StateFile,[string]$Repository){
  $ids=@()
  if(Test-Path -LiteralPath $StateFile){
    $state=Get-Content -LiteralPath $StateFile -Raw|ConvertFrom-Json
    foreach($entry in @($state.api,$state.web)){
      $process=Get-CimInstance Win32_Process -Filter "ProcessId=$($entry.pid)"
      if($process){
        if($process.CommandLine -notlike "*$Repository*" -or $process.CreationDate.ToUniversalTime().ToString('o') -ne ([datetime]$entry.created).ToUniversalTime().ToString('o')){throw 'Refusing changed local process identity'}
        $ids+=$process.ProcessId
      }
    }
  }
  return $ids
}

$smtpSettings=$null
if($info.smtp){$smtpSettings=Read-SmtpSettings (Join-Path $repo '.env.smtp.local')}
$stateFile=Join-Path $repo '.local/processes.json'
$owned=Get-PhotoOwnedProcesses $stateFile $repo
foreach($port in @(3000,8000)){
  $listeners=Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue
  if($listeners | Where-Object OwningProcess -notin $owned){throw 'Refusing an occupied unowned application port'}
}
$pgBindings=& docker inspect staract-rebuild-postgres --format '{{json .HostConfig.PortBindings}}' 2>$null
if($LASTEXITCODE -ne 0 -or ($pgBindings|ConvertFrom-Json).'5432/tcp'[0].HostIp -ne '127.0.0.1' -or ($pgBindings|ConvertFrom-Json).'5432/tcp'[0].HostPort -ne '15432'){throw 'Refusing an unexpected local database container'}
$authContainer='supabase_db_'+$info.id
$authBindings=& docker inspect $authContainer --format '{{json .HostConfig.PortBindings}}' 2>$null
if($LASTEXITCODE -ne 0 -or ($authBindings|ConvertFrom-Json).'5432/tcp'[0].HostPort -ne '54322'){throw 'Refusing an unexpected retained Auth database'}
$objectTable=& docker exec $authContainer psql -U supabase_admin -d postgres -Atc "SELECT to_regclass('storage.objects') IS NOT NULL" 2>$null
if($LASTEXITCODE -ne 0){throw 'Refusing preparation without local Storage inventory review'}
if($objectTable.Trim() -eq 't'){
  $objectCount=& docker exec $authContainer psql -U supabase_admin -d postgres -Atc 'SELECT count(*) FROM storage.objects' 2>$null
  if($LASTEXITCODE -ne 0 -or $objectCount.Trim() -ne '0'){throw 'Refusing preparation with existing Storage objects; a reviewed object-file backup is required. Normal startup does not require preparation again.'}
}
$backupRoot=Join-Path $repo ('.local/photo-backups/'+[guid]::NewGuid().ToString('N'))
$fullBackup=[IO.Path]::GetFullPath($backupRoot)
if(-not $fullBackup.StartsWith((Join-Path $repo '.local')+[IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)){throw 'Refusing an unexpected backup path'}
New-Item -ItemType Directory -Path $fullBackup | Out-Null
Copy-Item -LiteralPath $config -Destination (Join-Path $fullBackup 'provider-config.toml')
$signing=Join-Path $project 'supabase/signing_keys.json'
if(Test-Path -LiteralPath $signing){Copy-Item -LiteralPath $signing -Destination (Join-Path $fullBackup 'signing_keys.json')}
if(Test-Path -LiteralPath $stateFile){Copy-Item -LiteralPath $stateFile -Destination (Join-Path $fullBackup 'processes.json')}
foreach($ownedPid in $owned){Stop-Process -Id $ownedPid}

function Backup-Rehearse([string]$Container,[string]$DatabaseName,[string]$Label){
  if($DatabaseName -notmatch '^[a-z][a-z0-9_]{0,62}$'){throw 'Refusing an unsafe database name'}
  $suffix=[guid]::NewGuid().ToString('N')
  $dump='/tmp/staract-photo-'+$suffix+'.dump'
  $restore='staract_photo_restore_'+$suffix
  $log=Join-Path $fullBackup ($Label+'-rehearsal.log')
  $created=$false
  $backupRole=if($Label -eq 'auth'){'supabase_admin'}else{'postgres'}
  try{
    $null=& docker exec $Container pg_dump -U $backupRole -d $DatabaseName --format=custom --file $dump 2>$log
    if($LASTEXITCODE -ne 0){throw 'Local backup failed; no migration attempted'}
    $null=& docker cp ($Container+':'+$dump) (Join-Path $fullBackup ($Label+'.dump')) 2>>$log
    if($LASTEXITCODE -ne 0){throw 'Local backup copy failed'}
    $null=& docker exec $Container psql -U $backupRole -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE `"$restore`" TEMPLATE template0" 2>>$log
    if($LASTEXITCODE -ne 0){throw 'Disposable restore target could not be created'}
    $created=$true
    $null=& docker exec $Container pg_restore -U $backupRole --dbname $restore --clean --if-exists --exit-on-error $dump 2>>$log
    if($LASTEXITCODE -ne 0){throw 'Backup restore rehearsal failed; retained data was not migrated'}
    if($Label -eq 'app'){
      $clone=[UriBuilder]$runtime.database_url;$clone.Path=$restore
      $env:DATABASE_URL=$clone.Uri.AbsoluteUri
      Push-Location (Join-Path $repo 'backend')
      try{& python -m alembic upgrade head *> (Join-Path $fullBackup 'clone-migration.log');if($LASTEXITCODE -ne 0){throw 'Clone migration rehearsal failed; retained data was not migrated'}}finally{Pop-Location}
    }
    return @{label=$Label;database=$DatabaseName;restore_verified=$true;sha256=(Get-FileHash -LiteralPath (Join-Path $fullBackup ($Label+'.dump'))).Hash}
  }finally{
    if($created){
      $null=& docker exec $Container psql -U $backupRole -d postgres -v ON_ERROR_STOP=1 -c "DROP DATABASE `"$restore`" WITH (FORCE)" 2>>$log
      if($LASTEXITCODE -ne 0){Write-Warning 'Disposable restore target cleanup needs review; retained databases were not dropped.'}
    }
    # Exact generated /tmp file, never a recursive or user-supplied filesystem target.
    $null=& docker exec $Container rm -f -- $dump 2>>$log
  }
}

$originalDatabase=$env:DATABASE_URL
$originalProvider=$env:SUPABASE_URL
$originalStorageKey=$env:SUPABASE_STORAGE_KEY
try{
  $appBackup=Backup-Rehearse 'staract-rebuild-postgres' $database.AbsolutePath.TrimStart('/') 'app'
  $authBackup=Backup-Rehearse $authContainer 'postgres' 'auth'
  @($appBackup,$authBackup)|ConvertTo-Json|Set-Content -LiteralPath (Join-Path $fullBackup 'manifest.json') -Encoding utf8
  $configureCode='import pathlib,re,sys; p=pathlib.Path(sys.argv[1]); t=p.read_text(); pattern=r"(\[storage\][\s\S]*?\benabled\s*=\s*)(?:false|true)"; out,n=re.subn(pattern,lambda m:m.group(1)+"true",t,count=1); assert n==1; p.write_text(out)'
  & python -c $configureCode $config
  if($LASTEXITCODE -ne 0){throw 'Local Storage configuration could not be updated'}
  $node=(Get-Command node).Source;$npmCli=Join-Path (Split-Path $node) 'node_modules/npm/bin/npm-cli.js'
  try{
    if($smtpSettings){foreach($property in $smtpSettings.PSObject.Properties){[Environment]::SetEnvironmentVariable($property.Name,$property.Value,'Process')}}
    $null=& $node $npmCli exec --yes --package=supabase@2.120.0 -- supabase stop --project-id $info.id --workdir $project 2> (Join-Path $fullBackup 'provider-stop.log')
    if($LASTEXITCODE -ne 0){throw 'Selected provider stop failed; backups are retained'}
    $null=& $node $npmCli exec --yes --package=supabase@2.120.0 -- supabase start -x realtime,imgproxy,postgres-meta,studio,edge-runtime,logflare,vector,supavisor --workdir $project 2> (Join-Path $fullBackup 'provider-start.log')
    if($LASTEXITCODE -ne 0){throw 'Selected provider start failed; backups are retained'}
  }finally{foreach($key in @('HOST','PORT','USER','PASSWORD','FROM','SENDER_NAME')){[Environment]::SetEnvironmentVariable('STARACT_SMTP_'+$key,$null,'Process')};$smtpSettings=$null}
  $statusText=& $node $npmCli exec --yes --package=supabase@2.120.0 -- supabase status --output json --workdir $project 2> (Join-Path $fullBackup 'provider-status.log')
  if($LASTEXITCODE -ne 0){throw 'Local provider status failed'}
  $status=$statusText|ConvertFrom-Json
  if($status.API_URL -ne 'http://127.0.0.1:54321' -or -not $status.SERVICE_ROLE_KEY){throw 'Refusing unexpected local Storage authority'}
  $env:SUPABASE_URL=$status.API_URL;$env:SUPABASE_STORAGE_KEY=$status.SERVICE_ROLE_KEY
  Push-Location (Join-Path $repo 'backend')
  try{
    & python -m scripts.local_storage --setup > (Join-Path $fullBackup 'bucket-setup.log') 2>&1
    if($LASTEXITCODE -ne 0){throw 'Private local bucket setup failed'}
    $env:DATABASE_URL=$runtime.database_url
    & python -m alembic upgrade head *> (Join-Path $fullBackup 'retained-migration.log')
    if($LASTEXITCODE -ne 0){throw 'Retained local migration failed; reviewed backups remain available'}
  }finally{Pop-Location}
  Write-Output "Local photos prepared; verified private backups: $fullBackup. Start the preview with -EnablePhotos."
}finally{
  $env:DATABASE_URL=$originalDatabase
  $env:SUPABASE_URL=$originalProvider
  $env:SUPABASE_STORAGE_KEY=$originalStorageKey
}
