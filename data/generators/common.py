"""Shared constants and helpers for table-specific generators."""
from __future__ import annotations

import random
from datetime import datetime, timedelta

REFERENCE_DATE = datetime(2026, 11, 30, 12, 0, 0)

COMPONENTS = {
    "brakes": (
        "brake_front_left", "brake_front_right", "brake_rear_left", "brake_rear_right",
    ),
    "tires": (
        "tire_front_left", "tire_front_right", "tire_rear_left", "tire_rear_right",
    ),
    "engine": ("engine_bay",),
    "suspension": (
        "suspension_front_left", "suspension_front_right",
        "suspension_rear_left", "suspension_rear_right",
    ),
    "steering": ("steering",),
    "lighting": (
        "light_front_left", "light_front_right", "light_rear_left", "light_rear_right",
    ),
    "transmission": ("transmission",),
    "battery": ("battery",),
}


def timestamp(value: datetime) -> str:
    return value.replace(microsecond=0).isoformat(timespec="seconds") + "Z"


def date_time_between(start: datetime, end: datetime, rng: random.Random) -> datetime:
    span = max(0, int((end - start).total_seconds()))
    return start + timedelta(seconds=rng.randint(0, span))


def choose_condition_status(
    age_years: int,
    mileage_km: int,
    risk_factor: float,
    base_poor: float,
    base_moderate: float,
    rng: random.Random,
) -> str:
    poor_probability = min(
        0.42, base_poor + risk_factor * age_years * 0.009 + mileage_km / 300_000 * 0.12,
    )
    moderate_probability = min(
        0.45, base_moderate + risk_factor * age_years * 0.006 + mileage_km / 450_000 * 0.06,
    )
    draw = rng.random()
    if draw < poor_probability:
        return "poor"
    if draw < poor_probability + moderate_probability:
        return "moderate"
    return "good"


def measure_condition(
    system_name: str, status: str, rng: random.Random,
) -> tuple[float, str]:
    ranges = {
        "brakes": {"good": (8.0, 12.0), "moderate": (4.0, 7.9), "poor": (1.0, 3.9)},
        "tires": {"good": (4.0, 8.0), "moderate": (1.6, 3.9), "poor": (0.8, 1.5)},
        "engine": {"good": (85.0, 98.0), "moderate": (99.0, 108.0), "poor": (109.0, 125.0)},
        "suspension": {"good": (0.0, 10.0), "moderate": (11.0, 25.0), "poor": (26.0, 50.0)},
        "steering": {"good": (0.0, 10.0), "moderate": (11.0, 20.0), "poor": (21.0, 35.0)},
        "lighting": {"good": (4.0, 4.0), "moderate": (3.0, 3.0), "poor": (1.0, 2.0)},
        "transmission": {"good": (0.1, 0.4), "moderate": (0.5, 1.0), "poor": (1.1, 2.5)},
        "battery": {"good": (80.0, 100.0), "moderate": (60.0, 79.0), "poor": (25.0, 59.0)},
    }
    units = {
        "brakes": "mm_pad_thickness", "tires": "mm_tread_depth",
        "engine": "degC_coolant_temperature", "suspension": "percent_damping_imbalance",
        "steering": "mm_free_play", "lighting": "working_lamps_of_4",
        "transmission": "seconds_shift_delay", "battery": "percent_state_of_health",
    }
    low, high = ranges[system_name][status]
    return round(rng.uniform(low, high), 1), units[system_name]
