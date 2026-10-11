from sqlmodel import select


def start(c, post, business, **extra):
    return c.post('/api/inquiries', json={'post_id':post.id,'business_id':business.id,**extra})


def test_private_thread_membership_and_derived_authorship(as_user,user_a,user_b,user_c,business,post):
    seller=business(user_a,verified=True); buyer=business(user_b,verified=True)
    listing=post(user_a,seller,kind='supply',visibility='public',title='Available local supplies')
    with as_user(user_b) as c:
        thread=start(c,listing,buyer); assert thread.status_code == 200
        id=thread.json()['id']
        assert start(c,listing,buyer).json()['id'] == id
        message=c.post(f'/api/inquiries/{id}/messages',json={'body':'Please confirm availability','proposed_amount':'123.40','proposed_quantity':'20 boxes'})
        assert message.status_code == 200 and message.json()['proposed_amount'] == '123.40'
        assert message.json()['author_business_id'] == buyer.id
        assert c.post(f'/api/inquiries/{id}/messages',json={'body':'Forged author','author_business_id':seller.id}).status_code == 422
    with as_user(user_c) as c:
        for path in [f'/api/inquiries/{id}',f'/api/inquiries/{id}/messages']:
            assert c.get(path).status_code == 404
        assert c.post(f'/api/inquiries/{id}/messages',json={'body':'Outsider'}).status_code == 404
        assert c.get('/api/inquiries').json()['items'] == []
    with as_user(user_a) as c:
        assert c.get(f'/api/inquiries/{id}').json()['id'] == id
        assert c.get(f'/api/inquiries/{id}/messages').json()['items'][0]['body'] == 'Please confirm availability'
        assert start(c,listing,seller).status_code == 409


def test_message_validation_pagination_and_revoked_history(as_user,user_a,user_b,business,post,db):
    seller=business(user_a,verified=True); buyer=business(user_b,verified=True)
    listing=post(user_a,seller,kind='supply',visibility='public')
    with as_user(user_b) as c:
        id=start(c,listing,buyer).json()['id']
        for data in [{'body':' '},{'body':'a'*4001},{'body':'hello','attachment':'private.pdf'},{'body':'hello','proposed_amount':'0.001'},{'body':'hello','proposed_amount':'-1'}]:
            assert c.post(f'/api/inquiries/{id}/messages',json=data).status_code == 422
        for n in range(3): assert c.post(f'/api/inquiries/{id}/messages',json={'body':f'Message {n}'}).status_code == 200
        page=c.get(f'/api/inquiries/{id}/messages?page=2&page_size=2').json()
        assert page['total'] == 3 and [m['body'] for m in page['items']] == ['Message 2']
        buyer.verification_state='unverified';db.add(buyer);db.commit()
        assert c.get(f'/api/inquiries/{id}/messages').status_code == 200
        assert c.post(f'/api/inquiries/{id}/messages',json={'body':'Existing history remains usable'}).status_code == 200
        another=post(user_a,seller,kind='supply',visibility='public')
        assert start(c,another,buyer).status_code == 409


def test_private_matched_demand_owner_can_initiate_only_to_match(as_user,user_a,user_b,user_c,business,post,db):
    from app.models import Match
    buyer=business(user_a,verified=True);seller=business(user_b,verified=True);other=business(user_c,verified=True)
    demand=post(user_a,buyer,visibility='private')
    db.add(Match(rfq_id=demand.id,business_id=seller.id));db.commit()
    with as_user(user_b) as c: assert start(c,demand,seller).status_code == 404
    with as_user(user_a) as c:
        assert start(c,demand,buyer,target_business_id=other.id).status_code == 404
        result=start(c,demand,buyer,target_business_id=seller.id)
        assert result.status_code == 200
    with as_user(user_b) as c: assert c.get(f"/api/inquiries/{result.json()['id']}").status_code == 200


def test_message_quota_is_transactional(as_user,user_a,user_b,business,post,db):
    from app.models import AdmissionWindow
    seller=business(user_a,verified=True);buyer=business(user_b,verified=True)
    listing=post(user_a,seller,kind='supply',visibility='public')
    with as_user(user_b) as c:
        id=start(c,listing,buyer).json()['id']
        for _ in range(60): assert c.post(f'/api/inquiries/{id}/messages',json={'body':'Bounded message'}).status_code == 200
        assert c.post(f'/api/inquiries/{id}/messages',json={'body':'Too many'}).status_code == 429
        assert c.get(f'/api/inquiries/{id}/messages').json()['total'] == 60
        assert db.exec(select(AdmissionWindow).where(AdmissionWindow.action=='message')).one().count == 60


def test_team_can_review_history_but_cannot_impersonate_participants(client,as_user,user_a,user_b,business,post,admin_headers):
    seller=business(user_a,verified=True);buyer=business(user_b,verified=True)
    listing=post(user_a,seller,kind='supply',visibility='public')
    with as_user(user_b) as c: id=start(c,listing,buyer).json()['id']
    assert client.get(f'/api/admin/inquiries/{id}').status_code == 401
    assert client.get(f'/api/admin/inquiries/{id}',headers=admin_headers).status_code == 200
    assert client.get(f'/api/admin/inquiries/{id}/messages',headers=admin_headers).status_code == 200
    assert client.post(f'/api/inquiries/{id}/messages',json={'body':'Impersonation'},headers=admin_headers).status_code == 401
