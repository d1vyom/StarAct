"""Managed identity probe and explicit retirement of phone authentication."""
from fastapi import APIRouter,Depends,HTTPException
from app.api.deps import require_user
from app.services.identity import Principal
router=APIRouter(prefix='/api/auth',tags=['auth'])


@router.get('/me')
def managed_identity(principal:Principal=Depends(require_user)):
    return {'user_id':str(principal.user_id)}


def retired_phone_auth():
    raise HTTPException(410,'Phone authentication is retired. Sign in with your managed StarAct account at /sign-in.')


router.add_api_route('/request-otp',retired_phone_auth,methods=['POST'])
router.add_api_route('/verify-otp',retired_phone_auth,methods=['POST'])
router.add_api_route('/session',retired_phone_auth,methods=['GET'])
