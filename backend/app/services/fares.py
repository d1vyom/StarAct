"""Per-vehicle base fares (INR/km) for local fleet booking."""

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
