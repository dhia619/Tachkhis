"""Coordinate the table-specific generators and preserve their relationships."""
from __future__ import annotations

import random

from generators.accidents import generate_accidents
from generators.fault_codes import generate_fault_codes
from generators.history_events import generate_history_events
from generators.system_conditions import generate_system_conditions
from generators.warnings_before_crash import generate_warnings_before_crash


def generate_related_data(
    vehicles: list[dict], accident_count: int = 300, seed: int = 42,
) -> dict[str, list[dict]]:
    """Generate every non-vehicle table using one reproducible random stream."""
    rng = random.Random(seed + 1)
    accidents, accident_vehicles, accident_dates = generate_accidents(
        vehicles, accident_count, rng,
    )
    conditions, statuses, inspection_dates, reference_dates = generate_system_conditions(
        vehicles, accident_dates, rng,
    )
    faults, faults_by_vehicle = generate_fault_codes(
        vehicles, statuses, reference_dates, rng,
    )
    warnings = generate_warnings_before_crash(
        accident_vehicles, accident_dates, statuses, faults_by_vehicle, rng,
    )
    history = generate_history_events(
        vehicles, reference_dates, inspection_dates, statuses, rng,
    )
    return {
        "accidents": accidents,
        "accident_vehicles": accident_vehicles,
        "system_conditions": conditions,
        "fault_codes": faults,
        "warnings_before_crash": warnings,
        "history_events": history,
    }
