# Share Python's validation grammar; never read credentials from inherited variables.
function Read-SmtpSettings([string]$SettingsFile) {
  $parser=Join-Path $PSScriptRoot 'configure-local-smtp.py'
  $code='import importlib.util,json,pathlib,sys; s=importlib.util.spec_from_file_location("staract_smtp",sys.argv[1]); m=importlib.util.module_from_spec(s); s.loader.exec_module(m); print(json.dumps(m.settings(pathlib.Path(sys.argv[2]))))'
  $parsed=& python -c $code $parser $SettingsFile 2>$null
  if($LASTEXITCODE -ne 0){throw 'SMTP settings are incomplete or invalid; check the ignored settings file'}
  return ($parsed | ConvertFrom-Json)
}
