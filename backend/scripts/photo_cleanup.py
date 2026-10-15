"""Bounded photo cleanup on an explicitly selected local PostgreSQL database."""
import argparse
import json
import os
import sys
from pathlib import Path
from sqlalchemy.engine import make_url


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--limit',type=int,default=20,choices=range(1,21))
    parser.add_argument('--retry-failed',action='store_true')
    args=parser.parse_args()
    selected=os.environ.get('DATABASE_URL','')
    try:
        url=make_url(selected)
        if url.get_backend_name()!='postgresql' or url.host not in {'localhost','127.0.0.1','::1'} or not (url.database or '').startswith('staract_') or url.query:
            raise ValueError()
    except Exception:
        parser.error('Select an explicit reviewed local StarAct PostgreSQL DATABASE_URL')
    sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
    from app.services.post_photos import cleanup_photos
    from app.services.photo_storage import storage_config
    storage_config()
    print(json.dumps(cleanup_photos(args.limit,args.retry_failed)))


if __name__=='__main__':
    main()
