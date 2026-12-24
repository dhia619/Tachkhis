"""Generate pre-accident inspection records by system and named component across 3 historical snapshots."""
from __future__ import annotations

import random
from datetime import datetime, timedelta

from generators.common import (
    COMPONENTS,
    REFERENCE_DATE,
    choose_condition_status,
    date_time_between,
    measure_condition,
    timestamp,
)

BASE_POOR = {
    "brakes": 0.035, "tires": 0.055, "engine": 0.025, "suspension": 0.035,
    "steering": 0.02, "lighting": 0.025, "transmission": 0.02, "battery": 0.04,
}
BASE_MODERATE = {
    "brakes": 0.20, "tires": 0.22, "engine": 0.16, "suspension": 0.17,
    "steering": 0.12, "lighting": 0.13, "transmission": 0.12, "battery": 0.18,
}


def _earlier_status(current: str, rng: random.Random) -> str:
    """Ensure earlier inspections are equal or healthier than later ones."""
    r = rng.random()
    if current == "poor":
        if r < 0.45:
            return "moderate"
        if r < 0.72:
            return "good"
        return "poor"
    if current == "moderate":
        return "good" if r < 0.62 else "moderate"
    return "good"


def generate_system_conditions(
    vehicles: list[dict],
    accident_dates: dict[str, datetime],
    rng: random.Random,
) -> tuple[list[dict], dict[str, dict[str, list[str]]], dict[str, datetime], dict[str, datetime]]:
    """Return condition rows across 3 snapshots plus status and timestamp context for dependent tables."""
    conditions = []
    status_by_vehicle = {}
    inspection_dates = {}
    reference_dates = {}

    for vehicle in vehicles:
        vehicle_id = vehicle["vehicle_id"]
        reference_at = accident_dates.get(vehicle_id, REFERENCE_DATE)
        reference_dates[vehicle_id] = reference_at
        age = max(0, reference_at.year - vehicle["year"])
        mileage = vehicle.get("mileage_km") or 0
        risk_factor = rng.uniform(0.75, 1.30)
        year_floor = datetime(vehicle["year"], 1, 1, 8, 0, 0)
        earliest_inspection = max(year_floor, reference_at - timedelta(days=365))
        inspection_at = date_time_between(
            earliest_inspection, reference_at - timedelta(days=20), rng,
        )
        inspection_dates[vehicle_id] = inspection_at

        # 2 earlier snapshots strictly >= vehicle.year and < inspection_at
        snap1_at = max(year_floor, inspection_at - timedelta(days=rng.randint(150, 210)))
        snap2_at = max(year_floor, inspection_at - timedelta(days=rng.randint(320, 420)))
        if snap1_at >= inspection_at:
            snap1_at = max(year_floor, inspection_at - timedelta(days=5))
        if snap2_at >= snap1_at:
            snap2_at = max(year_floor, snap1_at - timedelta(days=5))
        snapshot_times = [inspection_at, snap1_at, snap2_at]

        system_statuses = {}
        condition_index = 1

        for system_name, components in COMPONENTS.items():
            component_statuses = []
            for component_name in components:
                latest_status = choose_condition_status(
                    age, mileage, risk_factor,
                    BASE_POOR[system_name], BASE_MODERATE[system_name], rng,
                )
                component_statuses.append(latest_status)

                prev = latest_status
                for snap_idx, snap_dt in enumerate(snapshot_times):
                    snap_status = latest_status if snap_idx == 0 else _earlier_status(prev, rng)
                    prev = snap_status
                    value, unit = measure_condition(system_name, snap_status, rng)
                    conditions.append({
                        "condition_id": f"COND-{vehicle_id}-{condition_index:02d}",
                        "vehicle_id": vehicle_id,
                        "system_name": system_name,
                        "component_name": component_name,
                        "condition_status": snap_status,
                        "measured_value": value,
                        "measurement_unit": unit,
                        "inspection_datetime": timestamp(snap_dt),
                        "snapshot_index": snap_idx,
                        "notes": "Mesure synthétique fictive; interprétation indicative uniquement.",
                        "source_name": "Rapport d'inspection synthétique",
                        "source_type": "inspection_report",
                        "source_reference": f"SYNTH-INS-{vehicle_id}",
                        "confidence_level": "medium",
                    })
                    condition_index += 1
            system_statuses[system_name] = component_statuses
        status_by_vehicle[vehicle_id] = system_statuses

    return conditions, status_by_vehicle, inspection_dates, reference_dates
