"""Create/check the dedicated private photo bucket on the selected local provider."""
import argparse
import json
import sys
import httpx
from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from fastapi import HTTPException
from app.services import photo_storage as storage


def configure_bucket(setup: bool = False) -> dict:
    base,headers=storage.storage_config()
    try:
        with storage._client() as client:
            response=client.get(f'{base}/bucket/{storage.BUCKET}',headers=headers)
            if storage.is_missing(response,{'NoSuchBucket'}) and setup:
                response=client.post(f'{base}/bucket',headers=headers,json={
                    'id':storage.BUCKET,'name':storage.BUCKET,'public':False,
                    'file_size_limit':2097152,'allowed_mime_types':['image/webp']})
                response.raise_for_status()
                response=client.get(f'{base}/bucket/{storage.BUCKET}',headers=headers)
            response.raise_for_status()
            value=response.json()
            if value.get('public') is not False or value.get('file_size_limit')!=2097152 or value.get('allowed_mime_types')!=['image/webp']:
                raise ValueError('Unexpected bucket settings')
    except httpx.HTTPStatusError as error:
        raise HTTPException(503,f'Local bucket operation failed (HTTP {error.response.status_code}).') from None
    except Exception:
        raise HTTPException(503,'Local photo storage unavailable or bucket settings need review.') from None
    return {'ready':True,'bucket':storage.BUCKET,'private':True,'max_bytes':2097152}


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    group=parser.add_mutually_exclusive_group(required=True)
    group.add_argument('--check',action='store_true');group.add_argument('--setup',action='store_true')
    args=parser.parse_args()
    try:print(json.dumps(configure_bucket(args.setup)))
    except HTTPException as error:
        print(error.detail,file=sys.stderr)
        return 1
    return 0


if __name__=='__main__':raise SystemExit(main())
