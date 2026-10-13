"""Offline CLI contracts. No provider calls, credentials or retained data."""
import json
from pathlib import Path
import subprocess
import socket
import sys
import tempfile
import tomllib
import unittest

SCRIPT = Path(__file__).with_name('configure-local-smtp.py')
START = Path(__file__).with_name('start-local.ps1')


class SMTPConfigurationTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.project = self.root / 'provider'
        (self.project / 'supabase').mkdir(parents=True)
        self.config = self.project / 'supabase/config.toml'
        self.original = 'project_id="staract-local-auth-disposabletest"\n[auth]\njwt_expiry=3600\n[auth.email]\nenable_confirmations=true\n[storage]\nenabled=false\n'
        self.config.write_text(self.original, encoding='utf-8')
        self.settings = self.root / '.env.smtp.local'
        self.values = dict(STARACT_SMTP_HOST='smtp-relay.brevo.com', STARACT_SMTP_PORT='587', STARACT_SMTP_USER='disposable@smtp-brevo.com', STARACT_SMTP_PASSWORD='test-only-smtp-secret', STARACT_SMTP_FROM='accounts@example.test', STARACT_SMTP_SENDER_NAME='StarAct')
        self.write_settings()

    def write_settings(self):
        self.settings.write_text('\n'.join(f'{k}={v}' for k, v in self.values.items()), encoding='utf-8')

    def run_tool(self, flag='--check'):
        return subprocess.run([sys.executable, str(SCRIPT), '--project', str(self.project), '--settings', str(self.settings), flag], capture_output=True, text=True)

    def test_check_validates_without_writes_or_secret_output(self):
        result = self.run_tool()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.config.read_text(encoding='utf-8'), self.original)
        self.assertNotIn(self.values['STARACT_SMTP_PASSWORD'], result.stdout + result.stderr)

    def test_missing_credentials_fail_without_local_fallback(self):
        self.values['STARACT_SMTP_PASSWORD'] = ''
        self.write_settings()
        result = self.run_tool()
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('STARACT_SMTP_PASSWORD', result.stderr)
        self.assertEqual(self.config.read_text(encoding='utf-8'), self.original)

    def test_foreign_project_is_refused_before_write(self):
        self.config.write_text(self.original.replace('staract-local-auth-disposabletest', 'production'), encoding='utf-8')
        result = self.run_tool('--apply')
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('dedicated local Auth', result.stderr)

    def test_unknown_keys_and_line_injection_fail_without_echoing_values(self):
        self.values['STARACT_SMTP_PASSWORD'] = 'test-secret\nEVIL_SETTING=do-not-print-me'
        self.write_settings()
        result = self.run_tool('--apply')
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('Unknown SMTP setting', result.stderr)
        self.assertNotIn('do-not-print-me', result.stdout + result.stderr)

    def test_apply_preserves_other_settings_and_backs_up_before_change(self):
        result = self.run_tool('--apply')
        self.assertEqual(result.returncode, 0, result.stderr)
        updated = tomllib.loads(self.config.read_text(encoding='utf-8'))
        smtp = updated['auth']['email'].pop('smtp')
        self.assertEqual(updated, tomllib.loads(self.original))
        self.assertEqual(smtp['pass'], 'env(STARACT_SMTP_PASSWORD)')
        self.assertEqual(smtp['host'], 'env(STARACT_SMTP_HOST)')
        self.assertTrue(smtp['enabled'])
        backups = list(self.config.parent.glob('config.toml.smtp-backup-*'))
        self.assertEqual(len(backups), 1)
        self.assertEqual(backups[0].read_text(encoding='utf-8'), self.original)
        self.assertNotIn(self.values['STARACT_SMTP_PASSWORD'], self.config.read_text(encoding='utf-8'))

    @unittest.skipUnless(sys.platform == 'win32', 'Windows launcher contract')
    def test_startup_rejects_hosted_database_and_foreign_project(self):
        token = self.root / 'team-token.txt'
        token.write_text('disposable-token', encoding='utf-8')
        runtime = self.root / 'preview.json'
        value = dict(database_url='postgresql+psycopg://postgres:test@db.hosted.test:5432/staract', auth_project=str(self.project), admin_token_file=str(token))
        for kind in ['hosted database', 'foreign project']:
            if kind == 'foreign project':
                value['database_url'] = 'postgresql+psycopg://postgres:test@127.0.0.1:15432/staract_preview_test'
                self.config.write_text(self.original.replace('staract-local-auth-disposabletest', 'production'), encoding='utf-8')
            runtime.write_text(json.dumps(value), encoding='utf-8')
            result = subprocess.run(['pwsh', '-NoProfile', '-File', str(START), '-RuntimeFile', str(runtime), '-CheckOnly'], capture_output=True, text=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn('Refusing', result.stderr)
            self.assertNotIn('disposable-token', result.stdout + result.stderr)

    @unittest.skipUnless(sys.platform == 'win32', 'Windows launcher contract')
    def test_startup_checks_local_target_and_refuses_occupied_ports(self):
        token = self.root / 'team-token.txt'
        token.write_text('disposable-token', encoding='utf-8')
        runtime = self.root / 'preview.json'
        runtime.write_text(json.dumps(dict(database_url='postgresql+psycopg://postgres:test@127.0.0.1:15432/staract_preview_test',auth_project=str(self.project),admin_token_file=str(token))), encoding='utf-8')
        command = ['pwsh', '-NoProfile', '-File', str(START), '-RuntimeFile', str(runtime), '-CheckOnly']
        with socket.socket() as listener:
            try:
                listener.bind(('127.0.0.1', 3000))
            except OSError:
                self.skipTest('Preview port is already occupied; do not disturb it')
            valid = subprocess.run(command, capture_output=True, text=True)
            self.assertEqual(valid.returncode, 0, valid.stderr)
            listener.listen()
            occupied = subprocess.run(command, capture_output=True, text=True)
            self.assertNotEqual(occupied.returncode, 0)
            self.assertIn('Refusing', occupied.stderr)


if __name__ == '__main__':
    unittest.main()
