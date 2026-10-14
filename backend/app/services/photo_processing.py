"""Bounded raster decoding; only normalized, metadata-free bytes reach Storage."""
from dataclasses import dataclass
from io import BytesIO

from fastapi import HTTPException
from PIL import Image, ImageOps, UnidentifiedImageError

MAX_INPUT_BYTES = 5 * 1024 * 1024
MAX_OUTPUT_BYTES = 2 * 1024 * 1024
MAX_PIXELS = 20_000_000
FORMATS = {'JPEG': 'image/jpeg', 'PNG': 'image/png', 'WEBP': 'image/webp'}


@dataclass(frozen=True)
class NormalizedPhoto:
    data: bytes
    width: int
    height: int


def normalize_photo(data: bytes, content_type: str) -> NormalizedPhoto:
    if len(data) > MAX_INPUT_BYTES:
        raise HTTPException(413, 'Choose a photo no larger than 5 MiB.')
    mime = content_type.split(';')[0].strip().lower()
    if not data or mime not in FORMATS.values():
        raise HTTPException(422, 'Choose a valid JPEG, PNG or WebP photo.')
    try:
        with Image.open(BytesIO(data), formats=list(FORMATS)) as source:
            if source.width * source.height > MAX_PIXELS:
                raise HTTPException(422, 'Choose a photo with at most 20 million pixels.')
            if FORMATS.get(source.format) != mime or getattr(source, 'n_frames', 1) != 1:
                raise HTTPException(422, 'Choose a still photo with a matching image format.')
            source.load()
            with ImageOps.exif_transpose(source) as oriented:
                oriented.thumbnail((1600, 1600), Image.Resampling.LANCZOS)
                # Fresh pixels prevent EXIF, ICC, XMP and PNG text from surviving.
                with Image.new('RGB', oriented.size, 'white') as clean:
                    with oriented.convert('RGBA') as pixels:
                        clean.paste(pixels, mask=pixels.getchannel('A'))
                    with BytesIO() as output:
                        clean.save(output, format='WEBP', quality=80)
                        encoded = output.getvalue()
                    if len(encoded) > MAX_OUTPUT_BYTES:
                        raise HTTPException(422, 'This photo is too detailed. Choose a smaller image.')
                    return NormalizedPhoto(encoded, clean.width, clean.height)
    except (UnidentifiedImageError, OSError, ValueError, SyntaxError, Image.DecompressionBombError):
        raise HTTPException(422, 'Could not read this photo. Choose a valid JPEG, PNG or WebP.') from None
