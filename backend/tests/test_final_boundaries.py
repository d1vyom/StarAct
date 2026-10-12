"""Final review regressions: privacy, current ownership and bounded imports."""
from io import BytesIO
import pytest
from openpyxl import Workbook
from openpyxl.worksheet._read_only import ReadOnlyWorksheet
from app.models import Match
from app.services.spreadsheet import document_rows


def test_coordinates_stay_private_in_directory_posts_and_matches(client, as_user, business, post, user_a, user_b, db):
    seller = business(user_a, verified=True, lat=28.9845, lng=77.7064, publish_contact=True)
    buyer = business(user_b, verified=True)
    supply = post(user_a, seller, kind='supply', visibility='public')
    demand = post(user_b, buyer)
    db.add(Match(rfq_id=demand.id, business_id=seller.id)); db.commit()
    public = [client.get('/api/businesses').json()['items'][0],
        client.get(f'/api/businesses/{seller.id}').json(),
        client.get(f'/api/posts/{supply.id}').json()['business']]
    with as_user(user_b) as c:
        public.append(c.get(f'/api/rfq/{demand.id}/matches').json()[0]['business'])
    for row in public:
        assert row['lat'] is None and row['lng'] is None
    with as_user(user_a) as c:
        own = c.get('/api/workspace/businesses').json()['items'][0]
        assert own['lat'] == 28.9845 and own['lng'] == 77.7064


def test_transferred_business_revokes_stale_private_post_reads(client, as_user, admin_headers, business, post, user_a, user_b):
    owner = business(user_a, verified=True)
    demand = post(user_a, owner, visibility='private')
    result = client.post(f'/api/admin/businesses/{owner.id}/owner', headers=admin_headers,
        json={'owner_id': str(user_b), 'reason': 'Confirmed business transfer evidence'})
    assert result.status_code == 200
    with as_user(user_a) as c:
        for path in [f'/api/rfq/{demand.id}', f'/api/rfq/{demand.id}/matches', f'/api/posts/{demand.id}']:
            assert c.get(path).status_code == 404, path
        assert c.get('/api/workspace/posts').json()['items'] == []
        assert c.get('/api/workspace/overview').json()['posts'] == 0
    # A business transfer does not silently reassign the original author's private posts.
    with as_user(user_b) as c:
        assert c.get(f'/api/posts/{demand.id}').status_code == 404
        assert c.get('/api/workspace/posts').json()['items'] == []


@pytest.mark.parametrize('cell', ['A2002', 'AG2', 'XFD1048576'])
def test_sparse_workbooks_are_rejected_before_unbounded_iteration(cell, monkeypatch):
    wb = Workbook(); wb.active.title = 'Businesses'
    wb.active.append(['name', 'phone'])
    wb.active[cell].number_format = '0.00'
    out = BytesIO(); wb.save(out); wb.close()
    original = ReadOnlyWorksheet.iter_rows
    def bounded(sheet, *args, **kwargs):
        # Prevent the regression itself from exhausting this test process.
        assert sheet.max_row <= 2001 and sheet.max_column <= 32, 'Unbounded worksheet iteration'
        return original(sheet, *args, **kwargs)
    monkeypatch.setattr(ReadOnlyWorksheet, 'iter_rows', bounded)
    with pytest.raises(ValueError, match='physical'):
        document_rows(out.getvalue(), 'sparse.xlsx')
