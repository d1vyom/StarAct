from app.models import Match, Order, TransportPartner, Booking
from sqlmodel import select


def test_public_phone_lookup_is_gone(client):
    assert client.get('/api/businesses/by-phone?phone=9876543210').status_code == 410


def test_anonymous_legacy_routes_are_closed(client):
    for method, path, body in [
        ('POST', '/api/rfq', {'description': 'A business requirement'}),
        ('POST', '/api/orders', {'rfq_id': 1, 'business_id': 2}),
        ('POST', '/api/bookings', {'order_id': 1, 'transport_partner_id': 1, 'distance_km': 2}),
        ('GET', '/api/orders', None), ('GET', '/api/orders/1', None), ('GET', '/api/rfq/1', None),
        ('GET', '/api/rfq/1/matches', None), ('POST', '/api/orders/1/status', {'status': 'delivered', 'reason': 'Reviewed record'}),
        ('GET', '/api/supplier/workspace', None), ('GET', '/api/transport/workspace', None),
    ]:
        response = client.request(method, path, json=body) if body else client.request(method, path)
        assert response.status_code == 401, (path, response.status_code)


def test_rfq_matches_private_and_revoked_suppliers_removed(as_user, user_a, user_b, business, post, db):
    buyer = business(user_a, verified=True, type='buyer')
    supplier = business(user_b, verified=True)
    revoked = business(user_b)
    row = post(user_a, buyer)
    for candidate in [supplier, revoked]:
        db.add(Match(rfq_id=row.id, business_id=candidate.id, score=.5))
    db.commit()
    with as_user(user_b) as client:
        assert client.get(f'/api/rfq/{row.id}').status_code == 404
        assert client.get(f'/api/rfq/{row.id}/matches').status_code == 404
    with as_user(user_a) as client:
        matches = client.get(f'/api/rfq/{row.id}/matches').json()
        assert [item['business']['id'] for item in matches] == [supplier.id]


def test_order_history_participants_only_and_legacy_requires_review(as_user, user_a, user_b, user_c, business, post, db):
    buyer = business(user_a, verified=True, type='buyer')
    supplier = business(user_b, verified=True)
    rfq = post(user_a, buyer)
    order = Order(rfq_id=rfq.id, supplier_id=supplier.id, buyer_id=buyer.id)
    db.add(order); db.commit(); db.refresh(order)
    with as_user(user_c) as client:
        assert client.get(f'/api/orders/{order.id}').status_code == 404
        assert client.post(f'/api/orders/{order.id}/accept').status_code == 404
    with as_user(user_b) as client:
        assert client.get(f'/api/orders/{order.id}').status_code == 200
        assert client.post(f'/api/orders/{order.id}/status', json={'status': 'delivered', 'reason': 'forged team'}).status_code == 401
    order.needs_review = True; db.add(order); db.commit()
    with as_user(user_a) as client:
        assert client.get(f'/api/orders/{order.id}').status_code == 404


def test_new_orders_require_owned_buyer_and_current_verified_supplier(as_user, user_a, user_b, business, post):
    buyer = business(user_a, verified=True, type='buyer')
    supplier = business(user_b, verified=True)
    rfq = post(user_a, buyer)
    with as_user(user_b) as client:
        assert client.post('/api/orders', json={'rfq_id': rfq.id, 'business_id': supplier.id}).status_code == 404
    with as_user(user_a) as client:
        assert client.post('/api/orders', json={'rfq_id': rfq.id, 'business_id': buyer.id}).status_code in {409, 422}


def test_booking_denies_revoked_trade_participants(as_user, user_a, user_b, user_c, business, post, db):
    buyer = business(user_a, verified=True, type='buyer')
    supplier = business(user_b, verified=False)
    rfq = post(user_a, buyer)
    order = Order(rfq_id=rfq.id, supplier_id=supplier.id, buyer_id=buyer.id, status='accepted')
    partner = TransportPartner(owner_id=user_c, name='Isolated vehicle', verified=True)
    db.add(order); db.add(partner); db.commit(); db.refresh(order); db.refresh(partner)
    with as_user(user_a) as client:
        response = client.post('/api/bookings', json={'order_id': order.id, 'transport_partner_id': partner.id, 'distance_km': 2})
        assert response.status_code == 409
    assert not db.exec(select(Booking)).all()


def test_vehicle_ownership_and_private_addresses(as_user, user_a, user_b, user_c, db):
    partner = TransportPartner(owner_id=user_a, name='Isolated vehicle', phone='9876543210', verified=True)
    db.add(partner); db.commit(); db.refresh(partner)
    with as_user(user_b) as client:
        assert client.patch(f'/api/transport-partners/{partner.id}', json={'available': False}).status_code == 404
        assert client.get('/api/workspace/vehicles').json()['total'] == 0
        assert client.get('/api/transport/workspace').json()['bookings'] == []
        assert client.post('/api/transport-partners', json={'name': 'Owned vehicle', 'phone': '9876543210', 'owner_id': str(user_c)}).status_code == 422
    with as_user(user_a) as client:
        assert client.patch(f'/api/transport-partners/{partner.id}', json={'available': False}).json()['verified']
        assert client.patch(f'/api/transport-partners/{partner.id}', json={'name': 'New vehicle identity'}).json()['verified'] is False
