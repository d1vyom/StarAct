"""Offline local photo preparation guards; never starts services or migrates user data."""
import importlib.util
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT=Path(__file__).resolve().parents[1]
PREP=ROOT/'scripts/prepare-local-photos.ps1'
TOOL=ROOT/'backend/scripts/local_storage.py'


class LocalPhotoGuards(unittest.TestCase):
    def test_cleanup_rejects_routing_query_before_services_are_imported(self):
        tool=ROOT/'backend/scripts/photo_cleanup.py'
        for query in ['host=foreign.invalid','hostaddr=192.0.2.1','service=foreign','options=-csearch_path%3Dforeign']:
            env={**os.environ,'DATABASE_URL':'postgresql+psycopg://operator:fake-private-key@localhost/staract_example?'+query,
                 'SUPABASE_URL':'','SUPABASE_STORAGE_KEY':''}
            result=subprocess.run([sys.executable,str(tool)],env=env,capture_output=True,text=True)
            self.assertEqual(result.returncode,2)
            self.assertIn('Select an explicit reviewed local StarAct PostgreSQL DATABASE_URL',result.stderr)
            self.assertNotIn('fake-private-key',result.stdout+result.stderr)
            self.assertNotIn('Traceback',result.stderr)

    def setUp(self):
        self.temp=tempfile.TemporaryDirectory(prefix='staract-local-auth-')
        self.addCleanup(self.temp.cleanup)
        self.root=Path(self.temp.name)
        self.project=self.root/'supabase';self.project.mkdir()
        self.original='project_id="staract-local-auth-disposabletest"\n[api]\nport=54321\n[db]\nport=54322\n[auth]\nsite_url="http://localhost:3000"\n[auth.email]\nenable_confirmations=true\n[storage]\nenabled=false\n'
        (self.project/'config.toml').write_text(self.original,encoding='utf-8')
        self.runtime=self.root/'preview.json'
        self.values={'database_url':'postgresql+psycopg://postgres:private-test-key@127.0.0.1:15432/staract_disposable',
            'auth_project':str(self.root),'admin_token_file':str(self.root/'team.txt')}
        (self.root/'team.txt').write_text('isolated-token',encoding='utf-8')

    def run_check(self):
        self.assertTrue(PREP.exists(),'Local photo preparation script is missing')
        self.runtime.write_text(json.dumps(self.values),encoding='utf-8')
        return subprocess.run(['pwsh','-NoProfile','-File',str(PREP),'-RuntimeFile',str(self.runtime),'-CheckOnly'],capture_output=True,text=True)

    def test_local_check_has_no_provider_or_config_side_effect(self):
        result=self.run_check()
        self.assertEqual(result.returncode,0,result.stderr)
        self.assertEqual((self.project/'config.toml').read_text(encoding='utf-8'),self.original)
        self.assertNotIn('private-test-key',result.stdout+result.stderr)

    def test_hosted_target_refused_before_any_mutation(self):
        self.values['database_url']='postgresql://postgres:private-test-key@foreign.invalid/staract'
        result=self.run_check()
        self.assertNotEqual(result.returncode,0)
        self.assertIn('Refusing',result.stderr)
        self.assertNotIn('private-test-key',result.stdout+result.stderr)
        self.assertEqual((self.project/'config.toml').read_text(encoding='utf-8'),self.original)

    def test_foreign_project_and_disabled_confirmation_are_refused(self):
        for config in [self.original.replace('staract-local-auth-disposabletest','unrelated-project'),self.original.replace('enable_confirmations=true','enable_confirmations=false')]:
            (self.project/'config.toml').write_text(config,encoding='utf-8')
            result=self.run_check()
            self.assertNotEqual(result.returncode,0)
            self.assertIn('Refusing',result.stderr)
            self.assertEqual((self.project/'config.toml').read_text(encoding='utf-8'),config)

    @unittest.skipUnless(sys.platform=='win32','Windows process ownership contract')
    def test_preparation_rejects_changed_process_identity_without_stopping_it(self):
        state=self.root/'processes.json'
        state.write_text(json.dumps({'api':{'pid':1,'created':'2026-10-14T00:00:00Z'},'web':{'pid':2,'created':'2026-10-14T00:00:00Z'}}),encoding='utf-8')
        command='$ast=[System.Management.Automation.Language.Parser]::ParseFile($args[0],[ref]$null,[ref]$null); $fn=$ast.FindAll({param($n) $n -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $n.Name -eq "Get-PhotoOwnedProcesses"},$true)[0]; . ([ScriptBlock]::Create($fn.Extent.Text)); $kind=$args[2]; function Get-CimInstance { $p=[pscustomobject]@{CommandLine="python test-repo backend";CreationDate=[datetime]"2026-10-14T00:00:00Z";ProcessId=1}; if($kind -eq "foreign"){$p.CommandLine="python unrelated"}; if($kind -eq "reused"){$p.CreationDate=$p.CreationDate.AddSeconds(1)}; return $p }; function Stop-Process { throw "Unexpected stop" }; try{$null=Get-PhotoOwnedProcesses $args[1] "test-repo"; "accepted"}catch{"rejected"}'
        for kind,expected in [('owned','accepted'),('foreign','rejected'),('reused','rejected')]:
            result=subprocess.run(['pwsh','-NoProfile','-Command','& { '+command+' }',str(PREP),str(state),kind],capture_output=True,text=True)
            self.assertEqual(result.returncode,0,result.stderr)
            self.assertEqual(result.stdout.strip(),expected)

    @unittest.skipUnless(sys.platform=='win32','Windows child environment contract')
    def test_actual_startup_launch_statements_keep_storage_authority_out_of_frontend(self):
        start=ROOT/'scripts/start-local.ps1'
        command='$ast=[System.Management.Automation.Language.Parser]::ParseFile($args[0],[ref]$null,[ref]$null); $launch=$ast.FindAll({param($n) $n -is [System.Management.Automation.Language.TryStatementAst] -and $n.Body.Statements[0].Extent.Text.StartsWith("$"+"api=Start-Process")},$true)[0]; if(-not $launch){throw "Launch block unavailable"}; $text=($launch.Body.Statements|Select-Object -First 3|ForEach-Object {$_.Extent.Text}) -join "`n"; $repo=$args[1]; $local="unused"; $node="node"; $script:seen=@(); function Start-Process {$script:seen+=,$env:SUPABASE_STORAGE_KEY; [pscustomobject]@{Id=1}}; $env:SUPABASE_STORAGE_KEY="isolated-storage-key"; . ([ScriptBlock]::Create($text)); if($seen.Count -ne 2 -or $seen[0] -ne "isolated-storage-key" -or -not [string]::IsNullOrEmpty($seen[1])){throw "Child authority separation failed"}; "separated"'
        result=subprocess.run(['pwsh','-NoProfile','-Command','& { '+command+' }',str(start),str(ROOT)],capture_output=True,text=True)
        self.assertEqual(result.returncode,0,result.stderr)
        self.assertEqual(result.stdout.strip(),'separated')

    @unittest.skipUnless(sys.platform=='win32','Windows occupied-port guard')
    def test_preparation_refuses_an_occupied_unowned_port(self):
        command='$ast=[System.Management.Automation.Language.Parser]::ParseFile($args[0],[ref]$null,[ref]$null); $guard=$ast.FindAll({param($n) $n -is [System.Management.Automation.Language.ForEachStatementAst] -and $n.Extent.Text.Contains("Get-NetTCPConnection")},$true)[0]; function Get-NetTCPConnection { [pscustomobject]@{OwningProcess=999} }; $owned=@(); try{. ([ScriptBlock]::Create($guard.Extent.Text)); "accepted"}catch{"rejected"}'
        result=subprocess.run(['pwsh','-NoProfile','-Command','& { '+command+' }',str(PREP)],capture_output=True,text=True)
        self.assertEqual(result.returncode,0,result.stderr)
        self.assertEqual(result.stdout.strip(),'rejected')

    def load_storage(self):
        self.assertTrue(TOOL.exists(),'Local storage setup tool is missing')
        if str(ROOT/'backend') not in sys.path:sys.path.insert(0,str(ROOT/'backend'))
        spec=importlib.util.spec_from_file_location('local_storage_test',TOOL)
        module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
        return module

    def test_bucket_setup_is_private_and_checks_existing_configuration(self):
        import httpx
        tool=self.load_storage()
        from app.services import photo_storage
        real_client=httpx.Client;requests=[]
        def handler(request):
            requests.append(request)
            if request.method=='GET':return httpx.Response(404) if len(requests)==1 else httpx.Response(200,json={'public':False,'file_size_limit':2097152,'allowed_mime_types':['image/webp']})
            self.assertEqual(json.loads(request.content),{'id':'staract-post-photos','name':'staract-post-photos','public':False,'file_size_limit':2097152,'allowed_mime_types':['image/webp']})
            return httpx.Response(200,json={'name':'staract-post-photos'})
        with patch.object(photo_storage.settings,'supabase_url','http://127.0.0.1:15421'),patch.object(photo_storage.settings,'supabase_storage_key','private-test-key'),patch.object(photo_storage.httpx,'Client',lambda **kwargs:real_client(transport=httpx.MockTransport(handler),**kwargs)):
            self.assertTrue(tool.configure_bucket(setup=True)['ready'])
        self.assertEqual([r.method for r in requests],['GET','POST','GET'])

    def test_created_bucket_is_not_ready_if_provider_ignored_its_restrictions(self):
        import httpx
        tool=self.load_storage()
        from app.services import photo_storage
        real_client=httpx.Client;calls=[]
        def handler(request):
            calls.append(request.method)
            if len(calls)==1:return httpx.Response(404)
            return httpx.Response(200,json={'public':True,'file_size_limit':None,'allowed_mime_types':None})
        with patch.object(photo_storage.settings,'supabase_url','http://127.0.0.1:15421'),patch.object(photo_storage.settings,'supabase_storage_key','private-test-key'),patch.object(photo_storage.httpx,'Client',lambda **kwargs:real_client(transport=httpx.MockTransport(handler),**kwargs)):
            with self.assertRaises(Exception):tool.configure_bucket(setup=True)

    def test_legacy_bucket_not_found_envelope_can_create_only_the_dedicated_private_bucket(self):
        import httpx
        tool=self.load_storage()
        from app.services import photo_storage
        real_client=httpx.Client;calls=[]
        def handler(request):
            calls.append(request.method)
            if len(calls)==1:return httpx.Response(400,json={'statusCode':'404','code':'NoSuchBucket','error':'Bucket not found'})
            return httpx.Response(200,json={'public':False,'file_size_limit':2097152,'allowed_mime_types':['image/webp']})
        with patch.object(photo_storage.settings,'supabase_url','http://127.0.0.1:15421'),patch.object(photo_storage.settings,'supabase_storage_key','private-test-key'),patch.object(photo_storage.httpx,'Client',lambda **kwargs:real_client(transport=httpx.MockTransport(handler),**kwargs)):
            self.assertTrue(tool.configure_bucket(setup=True)['ready'])
        self.assertEqual(calls,['GET','POST','GET'])

    def test_missing_key_and_public_bucket_are_refused_without_mutation(self):
        import httpx
        tool=self.load_storage()
        from app.services import photo_storage
        real_client=httpx.Client
        def handler(request):
            self.assertEqual(request.method,'GET')
            return httpx.Response(200,json={'public':True,'file_size_limit':2097152,'allowed_mime_types':['image/webp']})
        with patch.object(photo_storage.settings,'supabase_url','http://127.0.0.1:15421'),patch.object(photo_storage.settings,'supabase_storage_key',''),patch.object(photo_storage.httpx,'Client',lambda **kwargs:real_client(transport=httpx.MockTransport(handler),**kwargs)):
            with self.assertRaises(Exception) as error:tool.configure_bucket(setup=True)
            self.assertNotIn('private-test-key',str(error.exception))
        with patch.object(photo_storage.settings,'supabase_url','http://127.0.0.1:15421'),patch.object(photo_storage.settings,'supabase_storage_key','private-test-key'),patch.object(photo_storage.httpx,'Client',lambda **kwargs:real_client(transport=httpx.MockTransport(handler),**kwargs)):
            with self.assertRaises(Exception):tool.configure_bucket(setup=True)


if __name__=='__main__':unittest.main()
