"""Image content, resource and metadata boundaries; generated inputs only."""
from io import BytesIO

import pytest
from fastapi import HTTPException
from PIL import Image


def image_bytes(format='PNG', size=(40, 30), **options):
    out = BytesIO()
    Image.new('RGB', size, 'orange').save(out, format=format, **options)
    return out.getvalue()


@pytest.mark.parametrize('format,mime', [('JPEG', 'image/jpeg'), ('PNG', 'image/png'), ('WEBP', 'image/webp')])
def test_supported_images_become_metadata_free_webp(format, mime):
    from app.services.photo_processing import normalize_photo
    result = normalize_photo(image_bytes(format), mime)
    assert (result.width, result.height) == (40, 30)
    with Image.open(BytesIO(result.data)) as decoded:
        assert decoded.format == 'WEBP'
        assert not decoded.getexif()
        assert not decoded.info.get('icc_profile')


def test_normalization_orients_and_bounds_pixels_without_exif():
    from app.services.photo_processing import normalize_photo
    exif = Image.Exif(); exif[274] = 6; exif[270] = 'Private original metadata'
    result = normalize_photo(image_bytes('JPEG', (2000, 1000), exif=exif), 'image/jpeg')
    assert (result.width, result.height) == (800, 1600)
    assert len(result.data) <= 2 * 1024 * 1024
    with Image.open(BytesIO(result.data)) as decoded:
        assert not decoded.getexif()
        assert b'Private original metadata' not in result.data


@pytest.mark.parametrize('data,mime', [(b'<svg/>', 'image/svg+xml'), (b'not an image', 'image/png'), (b'', 'image/jpeg'), (image_bytes('JPEG'), 'image/png'), (image_bytes('PNG')[:30], 'image/png')], ids=['svg', 'corrupt', 'empty', 'mismatch', 'truncated'])
def test_unsupported_corrupt_or_mislabeled_image_is_rejected(data, mime):
    from app.services.photo_processing import normalize_photo
    with pytest.raises(HTTPException) as error:
        normalize_photo(data, mime)
    assert error.value.status_code == 422


@pytest.mark.parametrize('format,mime', [('PNG', 'image/png'), ('WEBP', 'image/webp')])
def test_animated_images_are_rejected(format, mime):
    from app.services.photo_processing import normalize_photo
    out = BytesIO()
    Image.new('RGB', (20, 20), 'red').save(out, format=format, save_all=True,
        append_images=[Image.new('RGB', (20, 20), 'blue')], duration=100, loop=0)
    with pytest.raises(HTTPException) as error:
        normalize_photo(out.getvalue(), mime)
    assert error.value.status_code == 422


def test_input_byte_limit_is_five_mib():
    from app.services.photo_processing import normalize_photo
    with pytest.raises(HTTPException) as error:
        normalize_photo(b'x' * (5 * 1024 * 1024 + 1), 'image/jpeg')
    assert error.value.status_code == 413


def test_pixel_limit_is_checked_before_decode():
    from app.services.photo_processing import normalize_photo
    data = image_bytes('PNG', (5000, 4001))
    with pytest.raises(HTTPException) as error:
        normalize_photo(data, 'image/png')
    assert error.value.status_code == 422
    assert '20 million' in error.value.detail


def test_output_limit_has_no_unbounded_compression_retry(monkeypatch):
    from app.services import photo_processing
    assert photo_processing.MAX_OUTPUT_BYTES == 2 * 1024 * 1024
    monkeypatch.setattr(photo_processing, 'MAX_OUTPUT_BYTES', 10)
    with pytest.raises(HTTPException) as error:
        photo_processing.normalize_photo(image_bytes(), 'image/png')
    assert error.value.status_code == 422
