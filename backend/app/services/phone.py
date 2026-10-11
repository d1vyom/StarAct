"""Indian contact normalization. Phone never establishes ownership."""
import re


def normalize_phone(phone: str) -> str:
    digits = re.sub(r'[^0-9]', '', phone or '')
    return digits[2:] if len(digits) == 12 and digits.startswith('91') else digits


def validate_mobile(phone: str) -> str:
    if not isinstance(phone, str) or not re.fullmatch(r'[+0-9() .-]+', phone):
        raise ValueError('Enter a valid Indian mobile number')
    normalized = normalize_phone(phone)
    if not re.fullmatch(r'[6-9][0-9]{9}', normalized):
        raise ValueError('Enter a valid Indian mobile number')
    return normalized
