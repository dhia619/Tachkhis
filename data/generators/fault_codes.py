"""Generate OBD-II fault records whose likelihood reflects system condition."""
from __future__ import annotations

import random
from datetime import datetime, timedelta

from generators.common import date_time_between, timestamp

FAULTS = (
    {
        "code": "P0301", "system_name": "engine",
        "description": "Cylinder 1 misfire detected; combustion is irregular.",
        "condition": "engine", "probability": (0.01, 0.08, 0.28),
    },
    {
        "code": "P0420", "system_name": "engine",
        "description": "Catalyst efficiency is below the expected threshold.",
        "condition": "engine", "probability": (0.02, 0.08, 0.20),
    },
    {
        "code": "P0171", "system_name": "engine",
        "description": "The engine is running with a lean air-fuel mixture.",
        "condition": "engine", "probability": (0.01, 0.05, 0.16),
    },
    {
        "code": "C0035", "system_name": "abs_esc",
        "description": "Left front wheel-speed sensor circuit fault.",
        "condition": "brakes", "probability": (0.01, 0.07, 0.20),
    },
    {
        "code": "C0040", "system_name": "abs_esc",
        "description": "Right front wheel-speed sensor circuit fault.",
        "condition": "brakes", "probability": (0.01, 0.06, 0.18),
    },
    {
        "code": "P0700", "system_name": "transmission",
        "description": "The transmission control system has reported a fault.",
        "condition": "transmission", "probability": (0.01, 0.08, 0.24),
    },
    {
        "code": "P0562", "system_name": "electrical",
        "description": "System voltage is below the expected operating range.",
        "condition": "battery", "probability": (0.01, 0.08, 0.25),
    },
    {
        "code": "P0118", "system_name": "sensor",
        "description": "Engine coolant temperature sensor circuit reports high voltage.",
        "condition": "engine", "probability": (0.01, 0.04, 0.12),
    },
)
STATUS_RANK = {"good": 0, "moderate": 1, "poor": 2}


def generate_fault_codes(
    vehicles: list[dict],
    status_by_vehicle: dict[str, dict[str, list[str]]],
    reference_dates: dict[str, datetime],
    rng: random.Random,
) -> tuple[list[dict], dict[str, list[dict]]]:
    """Return all fault rows and a per-vehicle lookup used by warning generation."""
    faults = []
    faults_by_vehicle = {}
    for vehicle in vehicles:
        vehicle_id = vehicle["vehicle_id"]
        vehicle_faults = []
        for fault in FAULTS:
            component_statuses = status_by_vehicle[vehicle_id][fault["condition"]]
            worst_status = max(component_statuses, key=STATUS_RANK.__getitem__)
            probability = fault["probability"][STATUS_RANK[worst_status]]
            if rng.random() >= probability:
                continue
            severity = (
                "high" if worst_status == "poor"
                else "medium" if worst_status == "moderate"
                else "low"
            )
            earliest_fault = max(
                datetime(vehicle["year"], 1, 1),
                reference_dates[vehicle_id] - timedelta(days=365),
            )
            recorded_at = date_time_between(
                earliest_fault, reference_dates[vehicle_id], rng,
            )
            row = {
                "fault_id": f"FLT-{vehicle_id}-{len(vehicle_faults) + 1:02d}",
                "vehicle_id": vehicle_id,
                "code": fault["code"],
                "system_name": fault["system_name"],
                "description": fault["description"],
                "severity": severity,
                "fault_status": "active" if severity == "high" else "stored",
                "recorded_at": timestamp(recorded_at),
                "source_name": "Lecture OBD-II synthétique",
                "source_type": "obd_ii_reading",
                "source_reference": f"SYNTH-OBD-{vehicle_id}",
                "confidence_level": "medium",
            }
            faults.append(row)
            vehicle_faults.append(row)
        faults_by_vehicle[vehicle_id] = vehicle_faults
    return faults, faults_by_vehicle
