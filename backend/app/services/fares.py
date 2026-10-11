"""Per-vehicle base fares (INR/km) for local fleet booking."""
from dataclasses import dataclass
from decimal import Decimal, ROUND_HALF_UP


@dataclass(frozen=True)
class FareQuote:
    fare: Decimal
    commission: Decimal


def rate_text(value:Decimal)->str:
    whole,_,fraction=format(value,'f').partition('.')
    return whole+'.'+fraction.rstrip('0').ljust(2,'0')


def quote_fare(distance: Decimal,rate: Decimal,commission_rate: Decimal)->FareQuote:
    distance,rate,commission_rate=map(lambda value:Decimal(str(value)),(distance,rate,commission_rate))
    if not all(value.is_finite() for value in (distance,rate,commission_rate)) or not 0<distance<=500 or rate<0 or not 0<=commission_rate<=1:
        raise ValueError('Distance, vehicle rate or commission rate is outside the supported range')
    fare=(distance*rate).quantize(Decimal('0.01'),rounding=ROUND_HALF_UP)
    return FareQuote(fare,(fare*commission_rate).quantize(Decimal('0.01'),rounding=ROUND_HALF_UP))

VEHICLE_FARES: dict[str, float] = {
    "e_rickshaw": 15.0,
    "auto": 18.0,
    "cab": 25.0,
    "chota_hathi": 28.0,
    "tempo": 22.0,
    "mini_truck": 32.0,
    "truck": 45.0,
}

VEHICLE_TYPES: tuple[str, ...] = tuple(VEHICLE_FARES)
