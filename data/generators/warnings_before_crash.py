"""Generate warning-light records linked to an involved vehicle and accident."""
from __future__ import annotations

import random
from datetime import datetime, timedelta

from generators.common import timestamp

WARNING_SYSTEMS = (
    ("brake", "brakes", "Anomalie du système de freinage signalée."),
    ("tire_pressure", "tires", "Alerte de pression des pneumatiques signalée."),
    ("engine", "engine", "Voyant moteur signalé."),
    ("battery", "battery", "Alerte du système électrique ou de batterie signalée."),
)


def generate_warnings_before_crash(
    accident_vehicles: list[dict],
    accident_dates: dict[str, datetime],
    status_by_vehicle: dict[str, dict[str, list[str]]],
    faults_by_vehicle: dict[str, list[dict]],
    rng: random.Random,
) -> list[dict]:
    warnings = []
    accident_by_vehicle = {
        row["vehicle_id"]: row["accident_id"] for row in accident_vehicles
    }
    for vehicle_id, accident_at in accident_dates.items():
        candidates = {}
        for warning_type, system_name, message in WARNING_SYSTEMS:
            statuses = status_by_vehicle[vehicle_id][system_name]
            if any(status == "poor" for status in statuses):
                candidates[warning_type] = message
            elif any(status == "moderate" for status in statuses) and rng.random() < 0.25:
                candidates[warning_type] = message

        vehicle_faults = faults_by_vehicle[vehicle_id]
        if any(fault["system_name"] == "abs_esc" for fault in vehicle_faults):
            candidates["abs"] = "Voyant ABS signalé avant l'accident."
        if any(fault["system_name"] == "engine" for fault in vehicle_faults):
            candidates["engine"] = "Voyant moteur signalé avant l'accident."
        if not candidates:
            continue

        selected = rng.sample(list(candidates), k=min(len(candidates), rng.randint(1, 2)))
        for warning_index, warning_type in enumerate(selected, start=1):
            warning_at = accident_at - timedelta(
                days=rng.randint(1, 180), hours=rng.randint(0, 23),
            )
            warnings.append({
                "warning_id": f"WARN-{vehicle_id}-{warning_index:02d}",
                "accident_id": accident_by_vehicle[vehicle_id],
                "vehicle_id": vehicle_id,
                "warning_type": warning_type,
                "warning_message": candidates[warning_type],
                "warning_datetime": timestamp(warning_at),
                "source_name": "Déclaration synthétique fictive",
                "source_type": "manual_entry",
                "source_reference": f"SYNTH-WARN-{vehicle_id}",
                "confidence_level": "low",
            })
    return warnings
