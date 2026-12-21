"""Generate accident cases and their vehicle-link records."""
from __future__ import annotations

import random
from datetime import date, datetime, timedelta

from generators.common import timestamp

SEVERITIES = ("minor", "moderate", "serious", "fatal")
SEVERITY_WEIGHTS = (0.55, 0.30, 0.13, 0.02)
LOCATIONS = (
    ("Tunisia", "Tunis"), ("Tunisia", "Ariana"), ("Tunisia", "Sfax"),
    ("Tunisia", "Sousse"), ("Tunisia", "Nabeul"), ("Tunisia", "Bizerte"),
    ("Tunisia", "Monastir"), ("Tunisia", "Kairouan"),
)


def generate_accidents(
    vehicles: list[dict], accident_count: int, rng: random.Random,
) -> tuple[list[dict], list[dict], dict[str, datetime]]:
    """Return accident rows, bridge rows, and each involved vehicle's accident time."""
    if accident_count < 0 or accident_count > len(vehicles):
        raise ValueError("accident_count must be between 0 and the number of vehicles")

    first_day = date(2024, 1, 1).toordinal()
    last_day = date(2026, 11, 30).toordinal()
    selected = list(vehicles)
    rng.shuffle(selected)
    unused_vehicles = iter(selected[accident_count:])
    accidents = []
    accident_vehicles = []
    accident_dates = {}

    for index in range(1, accident_count + 1):
        vehicle = selected[index - 1]
        accident_day = date.fromordinal(rng.randint(first_day, last_day))
        accident_at = datetime.combine(
            accident_day, datetime.min.time(),
        ) + timedelta(hours=rng.randint(6, 22), minutes=rng.randrange(60))
        accident_id = f"ACC-{index:05d}"
        country, city = rng.choice(LOCATIONS)
        severity = rng.choices(SEVERITIES, weights=SEVERITY_WEIGHTS, k=1)[0]
        accidents.append({
            "accident_id": accident_id,
            "case_reference": f"SIM-{accident_day.year}-{index:05d}",
            "accident_datetime": timestamp(accident_at),
            "country": country,
            "city": city,
            "location_description": f"Scénario synthétique fictif — secteur de {city}",
            "severity": severity,
            "description": "Dossier d'accident fictif généré à des fins de démonstration.",
        })
        accident_vehicles.append({
            "accident_id": accident_id, "vehicle_id": vehicle["vehicle_id"],
            "vehicle_role": "unknown",
        })
        accident_dates[vehicle["vehicle_id"]] = accident_at

        if len(selected) > accident_count and rng.random() < 0.18:
            other = next(unused_vehicles, None)
            if other is not None:
                accident_vehicles.append({
                    "accident_id": accident_id, "vehicle_id": other["vehicle_id"],
                    "vehicle_role": "unknown",
                })
                accident_dates[other["vehicle_id"]] = accident_at

    return accidents, accident_vehicles, accident_dates
