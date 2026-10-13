"""Prepare SMTP for an explicitly selected local Auth project; never calls hosted APIs."""
import argparse
import json
from pathlib import Path
import re
import shutil
import sys
import tomllib
from uuid import uuid4

KEYS = ('HOST', 'PORT', 'USER', 'PASSWORD', 'FROM', 'SENDER_NAME')


def settings(path: Path) -> dict[str, str]:
    values = {}
    for line in path.read_text(encoding='utf-8-sig').splitlines():
        if not line.strip() or line.lstrip().startswith('#'):
            continue
        key, separator, value = line.partition('=')
        key, value = key.strip(), value.strip()
        if not separator or key not in {'STARACT_SMTP_' + name for name in KEYS} or key in values:
            raise ValueError('Unknown SMTP setting or duplicate key; use config/smtp.env.example')
        if len(value) >= 2 and value[0] == value[-1] and value[0] in ('"', "'"):
            value = value[1:-1]
        if any(ord(c) < 32 or ord(c) == 127 for c in value):
            raise ValueError('SMTP values must be single-line text')
        values[key] = value
    for name in KEYS:
        if not values.get('STARACT_SMTP_' + name):
            raise ValueError('Fill STARACT_SMTP_' + name + ' in the ignored settings file')
    if values['STARACT_SMTP_HOST'] != 'smtp-relay.brevo.com' or values['STARACT_SMTP_PORT'] not in ('587', '2525'):
        raise ValueError('Use the Brevo relay host and STARTTLS port587 or2525')
    if not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+', values['STARACT_SMTP_FROM']):
        raise ValueError('STARACT_SMTP_FROM must be your verified sender email')
    return values


def configure(project: Path, settings_file: Path, apply: bool) -> None:
    config = project.resolve() / 'supabase/config.toml'
    original = config.read_text(encoding='utf-8')
    parsed = tomllib.loads(original)
    if not re.fullmatch(r'staract-local-auth-[a-z0-9]+', parsed.get('project_id', '')):
        raise ValueError('Refusing anything except a dedicated local Auth project')
    if parsed.get('auth', {}).get('email', {}).get('enable_confirmations') is not True:
        raise ValueError('Email confirmation must remain enabled')
    values = settings(settings_file)
    section = '[auth.email.smtp]\nenabled = true\n'
    for field, name in [('host', 'HOST'), ('user', 'USER'), ('pass', 'PASSWORD'), ('admin_email', 'FROM'), ('sender_name', 'SENDER_NAME')]:
        section += f'{field} = {json.dumps("env(STARACT_SMTP_" + name + ")")}\n'
    section += 'port = ' + values['STARACT_SMTP_PORT'] + '\n\n'
    pattern = r'(?ms)^\[auth\.email\.smtp\][ \t]*\r?\n.*?(?=^\[|\Z)'
    updated = re.sub(pattern, lambda _: section, original) if re.search(pattern, original) else original.rstrip() + '\n\n' + section
    changed = tomllib.loads(updated)
    changed['auth']['email'].pop('smtp')
    before = tomllib.loads(original)
    before['auth']['email'].pop('smtp', None)
    if changed != before:
        raise ValueError('Refusing an unrelated Auth configuration change')
    if apply:
        backup = config.with_name('config.toml.smtp-backup-' + uuid4().hex)
        shutil.copy2(config, backup)
        pending = config.with_name('config.toml.smtp-pending-' + uuid4().hex)
        pending.write_text(updated, encoding='utf-8')
        pending.replace(config)
    print('SMTP configuration ' + ('prepared with private backup' if apply else 'validated without changes') + '. Credentials omitted; external delivery is not yet verified.')


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--project', type=Path, required=True)
    parser.add_argument('--settings', type=Path, required=True)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--check', action='store_true')
    mode.add_argument('--apply', action='store_true')
    args = parser.parse_args()
    try:
        configure(args.project, args.settings, args.apply)
        return 0
    except (OSError, ValueError):
        # Validation messages name configuration fields, never their values.
        error = sys.exception()
        print(str(error) if isinstance(error, ValueError) else 'Could not read/write the selected local configuration file', file=sys.stderr)
        return 1


if __name__ == '__main__':
    raise SystemExit(main())
