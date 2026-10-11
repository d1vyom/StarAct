from sqlmodel import select
from app.models import AdminAudit, Business

DETAILS = dict(name='New local business', type='both', category='general', phone='+91 98765 43210', locality='Shastri Nagar', address='Private address')


def test_anonymous_business_registration_is_denied(client):
    assert client.post('/api/businesses', json=DETAILS).status_code == 401


def test_registration_derives_owner_and_never_team_verification(as_user, user_a, db):
    with as_user(user_a) as client:
        response = client.post('/api/businesses', json={**DETAILS, 'type': 'buyer'})
    assert response.status_code == 200
    row = db.get(Business, response.json()['id'])
    assert row.owner_id == user_a and row.verification_state == 'unverified'
    assert row.phone == '9876543210'


def test_authority_fields_are_rejected(as_user, user_a, user_b):
    with as_user(user_a) as client:
        for field in [{'owner_id': str(user_b)}, {'verification_state': 'verified'}, {'source': 'import'}]:
            assert client.post('/api/businesses', json={**DETAILS, **field}).status_code == 422


def test_public_directory_excludes_private_details_and_unverified(client, business, user_a):
    public = business(user_a, verified=True)
    business(user_a, name='Private unverified')
    response = client.get('/api/businesses')
    assert response.status_code == 200
    data = response.json()
    assert data['total'] == 1 and data['page_size'] == 20
    row = data['items'][0]
    assert row['id'] == public.id and row['phone'] is None and row['lat'] is None
    assert not {'address', 'gst_number', 'owner_id', 'embedding'} & row.keys()
    assert client.get('/api/businesses?page_size=101').status_code == 422


def test_contact_requires_consent_and_public_profile_requires_verification(client, business, user_a):
    row = business(user_a, verified=True, publish_contact=True)
    assert client.get(f'/api/businesses/{row.id}').json()['phone'] == row.phone
    hidden = business(user_a)
    assert client.get(f'/api/businesses/{hidden.id}').status_code == 404


def test_owner_workspace_and_edits_cannot_cross_accounts(as_user, user_a, user_b, business):
    row = business(user_a, verified=True)
    business(user_b)
    with as_user(user_b) as client:
        assert client.patch(f'/api/businesses/{row.id}', json={'description': 'forged'}).status_code == 404
        own = client.get('/api/workspace/businesses').json()
        assert own['total'] == 1 and own['items'][0]['owner_id'] == str(user_b)
    with as_user(user_a) as client:
        offering = client.patch(f'/api/businesses/{row.id}', json={'description': 'Updated offerings'})
        assert offering.json()['verification_state'] == 'verified'
        material = client.patch(f'/api/businesses/{row.id}', json={'name': 'Changed identity'})
        assert material.json()['verification_state'] == 'unverified'


def test_business_validation_is_bounded_and_meerut_only(as_user, user_a):
    with as_user(user_a) as client:
        for fields in [{'phone': '+1 9876543210'}, {'phone': '1234567890'}, {'category': '__proto__'}, {'city': 'Delhi'}, {'lat': 91, 'lng': 10}, {'lat': 20}, {'name': 'x'}, {'locality': ''}]:
            assert client.post('/api/businesses', json={**DETAILS, **fields}).status_code == 422


def test_categories_include_broad_and_legacy_keys(client):
    data = client.get('/api/categories').json()
    assert {'kraft_paper', 'food_wholesale', 'textiles', 'construction', 'business_services'} <= {item['key'] for item in data}


def test_owner_assignment_requires_explicit_admin_reason_and_audits(client, business, user_a, admin_headers, db):
    row = business(None)
    url = f'/api/admin/businesses/{row.id}/owner'
    assert client.post(url, json={'owner_id': str(user_a), 'reason': 'Reviewed account and records'}).status_code == 401
    assert client.post(url, json={'owner_id': str(user_a)}, headers=admin_headers).status_code == 422
    response = client.post(url, json={'owner_id': str(user_a), 'reason': 'Reviewed account and records'}, headers=admin_headers)
    assert response.status_code == 200
    db.refresh(row)
    assert row.owner_id == user_a
    audit = db.exec(select(AdminAudit)).one()
    assert audit.action == 'assign_owner' and audit.entity_id == row.id and 'admin' not in audit.reason.lower()
