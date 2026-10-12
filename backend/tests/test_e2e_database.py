from uuid import uuid4
import pytest
from scripts.e2e_database import target


def test_browser_database_target_is_explicit_local_and_owned():
    run=str(uuid4())
    parsed,name=target('postgresql+psycopg://postgres:isolated@127.0.0.1:15432/staract_test',run)
    assert name=='staract_e2e_'+run.replace('-','') and parsed.database=='staract_test'
    for url in ['', 'postgresql://hosted.example/postgres','postgresql://localhost/postgres','sqlite:///test.db']:
        with pytest.raises(ValueError): target(url,run)
    with pytest.raises(ValueError):target('postgresql://localhost/staract_test','unsafe-name')


def test_browser_database_cleanup_requires_matching_ownership_marker():
    import os
    from sqlalchemy import create_engine, text
    from scripts.e2e_database import database
    url=os.environ.get('TEST_POSTGRES_URL')
    if not url: pytest.skip('Disposable local PostgreSQL required')
    run=str(uuid4());parsed,name=target(url,run)
    database('create',url,run)
    engine=create_engine(parsed,isolation_level='AUTOCOMMIT',connect_args={'prepare_threshold':None})
    try:
        with engine.connect() as c:
            c.execute(text(f'COMMENT ON DATABASE "{name}" IS \'different-owner\''))
        with pytest.raises(ValueError,match='ownership marker'): database('drop',url,run)
        with engine.connect() as c:
            assert c.scalar(text('SELECT 1 FROM pg_database WHERE datname=:name'),{'name':name}) == 1
    finally:
        with engine.connect() as c:
            c.execute(text(f'COMMENT ON DATABASE "{name}" IS \'staract-e2e-{run}\''))
        database('drop',url,run)
        with engine.connect() as c:
            assert c.scalar(text('SELECT 1 FROM pg_database WHERE datname=:name'),{'name':name}) is None
        engine.dispose()
