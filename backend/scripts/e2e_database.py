"""Own one UUID-named browser-test database; never select dotenv or hosted data."""
import os
import sys
from uuid import UUID
from sqlalchemy import create_engine,text
from sqlalchemy.engine import make_url
from sqlalchemy.exc import ArgumentError


def target(url,run_id):
    try:
        parsed=make_url(url)
        run=UUID(run_id)
    except (ValueError,TypeError,ArgumentError) as error:
        raise ValueError('Explicit isolated PostgreSQL target and UUID required') from error
    if str(run)!=run_id or parsed.host not in {'127.0.0.1','localhost'} or parsed.database!='staract_test' or parsed.get_backend_name()!='postgresql':
        raise ValueError('Browser tests require the local staract_test control database')
    return parsed.set(drivername='postgresql+psycopg'),'staract_e2e_'+run.hex


def database(action,url,run_id):
    parsed,name=target(url,run_id)
    marker='staract-e2e-'+run_id
    engine=create_engine(parsed,isolation_level='AUTOCOMMIT',connect_args={'prepare_threshold':None})
    try:
        with engine.connect() as connection:
            if action=='create':
                connection.execute(text(f'CREATE DATABASE "{name}"'))
                connection.execute(text(f"COMMENT ON DATABASE \"{name}\" IS '{marker}'"))
                return parsed.set(database=name).render_as_string(hide_password=False)
            if action!='drop':raise ValueError('Unknown database action')
            actual=connection.scalar(text("SELECT shobj_description(oid,'pg_database') FROM pg_database WHERE datname=:name"),{'name':name})
            if actual!=marker:raise ValueError('Refusing to drop a database without this run ownership marker')
            connection.execute(text(f'DROP DATABASE "{name}" WITH (FORCE)'))
    finally:engine.dispose()


if __name__=='__main__':
    try:
        result=database(sys.argv[1],os.environ.get('E2E_POSTGRES_URL',''),sys.argv[2])
        if result:print(result)
    except Exception:
        print('Isolated PostgreSQL operation failed; no alternate target attempted',file=sys.stderr)
        sys.exit(1)
