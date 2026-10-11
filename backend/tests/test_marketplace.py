from sqlmodel import select
from app.models import RFQ, Match


def payload(business_id, **changes):
    return dict(business_id=business_id, kind='demand', title='Wholesale supply requirement',
        description='Need local wholesale business supplies', quantity='100', unit='kg', category='general',
        visibility='public', locality='Shastri Nagar', **changes)


def test_owned_public_posts_and_private_legacy_demand(as_user, client, user_a, user_b, business, post):
    owner = business(user_a, verified=True)
    legacy = post(user_a, owner)
    assert client.get('/api/posts').status_code == 200
    assert client.get(f'/api/posts/{legacy.id}').status_code == 404
    with as_user(user_a) as c:
        result = c.post('/api/posts', json=payload(owner.id))
        assert result.status_code == 200, result.text
        row = result.json()
        assert row['owner_id'] == str(user_a)
        assert c.get('/api/workspace/posts').json()['total'] == 2
    public = client.get('/api/posts').json()['items']
    assert [p['id'] for p in public] == [row['id']]
    for field in ['owner_id', 'phone', 'buyer_name', 'matching_error']:
        assert field not in public[0]
    with as_user(user_b) as c:
        assert c.patch(f"/api/posts/{row['id']}", json={'post_state':'closed'}).status_code == 404
        assert c.get(f"/api/posts/{row['id']}/matches").status_code == 404


def test_drafts_authority_fields_and_revocation(as_user, client, user_a, user_b, business, db):
    owner = business(user_a)
    with as_user(user_a) as c:
        assert c.post('/api/posts', json=payload(owner.id)).status_code == 409
        data = payload(owner.id); data['visibility'] = 'private'
        row = c.post('/api/posts', json=data)
        assert row.status_code == 200, row.text
        id = row.json()['id']
        assert c.post(f'/api/posts/{id}/rematch').status_code == 409
        for changes in [{'owner_id':str(user_b)}, {'category':'__proto__'}, {'indicative_price':'-1.00'}, {'indicative_price':'1.001'}, {'unit':''}]:
            assert c.post('/api/posts', json={**data, **changes}).status_code == 422
        owner.verification_state='verified'; db.add(owner); db.commit()
        assert c.patch(f'/api/posts/{id}', json={'visibility':'public'}).status_code == 200
        assert client.get('/api/posts').json()['total'] == 1
        assert c.patch(f'/api/posts/{id}', json={'post_state':'closed'}).status_code == 200
        assert client.get('/api/posts').json()['total'] == 0
        owner.verification_state='unverified'; db.add(owner); db.commit()
        assert c.patch(f'/api/posts/{id}', json={'post_state':'open'}).status_code == 409
        assert c.get(f'/api/posts/{id}').status_code == 200


def test_category_matching_is_bounded_and_private(as_user, user_a, user_b, business, db):
    buyer = business(user_a, verified=True, type='buyer', category='food_wholesale')
    candidates = [business(user_b, verified=True, category='food_wholesale', name=f'Local food {i}') for i in range(12)]
    business(user_b, verified=True, category='construction')
    business(user_b, verified=False, category='food_wholesale')
    with as_user(user_a) as c:
        data = payload(buyer.id); data['category']='food_wholesale'
        response = c.post('/api/posts', json=data)
        assert response.status_code == 200
        id = response.json()['id']
        matches = c.get(f'/api/posts/{id}/matches').json()
        assert len(matches) == 10
        assert all('GST' not in m['reason'] for m in matches)
        assert all(m['business']['id'] in [s.id for s in candidates] for m in matches)
        stored = db.exec(select(Match).where(Match.rfq_id == id)).all()
        assert len(stored) == 10
        revoked = db.get(type(buyer), matches[0]['business']['id']); revoked.verification_state='unverified'; db.add(revoked); db.commit()
        assert len(c.get(f'/api/posts/{id}/matches').json()) == 9


def test_post_quota_and_no_duplicate_matching_reservation(as_user, user_a, business, db):
    owner = business(user_a, verified=True)
    with as_user(user_a) as c:
        ids=[]
        for _ in range(20):
            response=c.post('/api/posts',json=payload(owner.id)); assert response.status_code == 200; ids.append(response.json()['id'])
        result=c.post('/api/posts',json=payload(owner.id))
        assert result.status_code == 429 and int(result.headers['retry-after']) > 0
        assert len(db.exec(select(RFQ)).all()) == 20
        row=db.get(RFQ,ids[0]); row.status='matching'; db.add(row); db.commit()
        assert c.post(f'/api/posts/{row.id}/rematch').status_code == 409


def test_matching_failure_is_recoverable_with_at_most_one_auto_retry(as_user, user_a, business, monkeypatch):
    from app import tasks
    owner = business(user_a, verified=True)
    attempts=[]
    original_embed=tasks.embed
    def offline(text): attempts.append(text); raise RuntimeError('provider unavailable with private diagnostic')
    monkeypatch.setattr(tasks,'embed',offline)
    with as_user(user_a) as c:
        response=c.post('/api/posts',json=payload(owner.id)); assert response.status_code == 200
        id=response.json()['id']; state=c.get(f'/api/posts/{id}').json()
        assert state['status'] == 'failed' and state['matching_error']
        assert 'private diagnostic' not in state['matching_error']
        assert len(attempts) == 2
        monkeypatch.setattr(tasks,'embed',original_embed)
        assert c.post(f'/api/posts/{id}/rematch').status_code == 200
        assert c.get(f'/api/posts/{id}').json()['status'] == 'matched'


def test_anonymous_post_creation_rejected(client):
    assert client.post('/api/posts',json=payload(1)).status_code == 401


def test_editing_demand_invalidates_stale_matches(as_user,user_a,user_b,business):
    owner=business(user_a,verified=True)
    business(user_b,verified=True)
    with as_user(user_a) as c:
        row=c.post('/api/posts',json=payload(owner.id)).json()
        assert len(c.get(f"/api/posts/{row['id']}/matches").json()) == 1
        assert c.patch(f"/api/posts/{row['id']}",json={'description':'A completely different requirement'}).status_code == 200
        assert c.get(f"/api/posts/{row['id']}/matches").json() == []


def test_indicative_amount_preserves_decimal_places(as_user,user_a,business):
    owner=business(user_a,verified=True)
    with as_user(user_a) as c:
        data=payload(owner.id);data['indicative_price']='12.30'
        row=c.post('/api/posts',json=data).json()
        assert row['indicative_price'] == '12.30'
        assert c.get(f"/api/posts/{row['id']}").json()['indicative_price'] == '12.30'


def test_interrupted_matching_exposes_retry_after_restart(as_user,user_a,business,db):
    from datetime import timedelta
    from app.models import utcnow
    owner=business(user_a,verified=True)
    with as_user(user_a) as c:
        result=c.post('/api/posts',json=payload(owner.id)).json()
        row=db.get(RFQ,result['id']);row.status='matching';row.created_at=utcnow()-timedelta(minutes=6);db.add(row);db.commit()
        state=c.get(f'/api/posts/{row.id}').json()
        assert state['status'] == 'failed' and 'Retry' in state['matching_error']
        assert c.post(f'/api/posts/{row.id}/rematch').status_code == 200
        # A new HTTP request has a fresh DB session; expire the shared fixture cache.
        db.expire_all()
        assert c.get(f'/api/posts/{row.id}').json()['status'] == 'matched'
