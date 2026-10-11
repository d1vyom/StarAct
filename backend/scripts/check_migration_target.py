"""Select a migration target explicitly; never infer one from dotenv."""
import argparse

from sqlalchemy.engine import make_url


def check_migration_target(url: str | None, allow_remote=False, backup_reference='') -> str:
    if not url or not url.strip():
        raise ValueError('An explicit DATABASE_URL in the process environment is required')
    try:
        parsed = make_url(url.replace('postgres://', 'postgresql://', 1))
    except Exception:
        raise ValueError('Invalid explicit migration target') from None
    if not parsed.database or parsed.database == ':memory:':
        raise ValueError('An explicit persistent database is required')
    if parsed.get_backend_name() not in {'postgresql', 'sqlite'}:
        raise ValueError('Unsupported migration target')
    if parsed.get_backend_name() == 'postgresql':
        if parsed.host not in {'localhost', '127.0.0.1', '::1'} and not (allow_remote and backup_reference.strip()):
            raise ValueError('Remote migration requires explicit allow_remote and a confirmed backup reference')
        parsed = parsed.set(drivername='postgresql+psycopg')
    return parsed.render_as_string(hide_password=False)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--database-url', required=True)
    parser.add_argument('--allow-remote', action='store_true')
    parser.add_argument('--backup-reference', default='')
    args = parser.parse_args()
    try:
        url = check_migration_target(args.database_url, args.allow_remote, args.backup_reference)
    except ValueError as error:
        parser.error(str(error))
    print(f'Explicit target validated: {make_url(url).database}; credentials hidden')


if __name__ == '__main__':
    main()
