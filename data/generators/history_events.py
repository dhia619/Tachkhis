"""Generate inspections, maintenance, repairs, and recall history."""
from __future__ import annotations

import random
from datetime import datetime, timedelta

from generators.common import timestamp


def generate_history_events(
    vehicles: list[dict],
    reference_dates: dict[str, datetime],
    inspection_dates: dict[str, datetime],
    status_by_vehicle: dict[str, dict[str, list[str]]],
    rng: random.Random,
) -> list[dict]:
    history = []
    for vehicle in vehicles:
        vehicle_id = vehicle["vehicle_id"]
        reference_at = reference_dates[vehicle_id]
        inspection_at = inspection_dates[vehicle_id]
        statuses = status_by_vehicle[vehicle_id]
        history.append({
            "event_id": f"HIST-{vehicle_id}-01",
            "vehicle_id": vehicle_id,
            "event_type": "inspection",
            "event_datetime": timestamp(inspection_at),
            "title": "Inspection mécanique avant accident",
            "description": (
                "Évaluation fictive de 8 systèmes; toutes les mesures sont synthétiques."
            ),
            "result": "follow_up_recommended" if any(
                status in ("moderate", "poor")
                for component_statuses in statuses.values()
                for status in component_statuses
            ) else "completed",
            "source_name": "Rapport d'inspection synthétique",
            "source_type": "inspection_report",
            "source_reference": f"SYNTH-HIST-{vehicle_id}-01",
            "confidence_level": "medium",
        })
        event_number = 2
        maintenance_at = inspection_at - timedelta(days=rng.randint(45, 540))
        if maintenance_at.year >= vehicle["year"]:
            history.append({
                "event_id": f"HIST-{vehicle_id}-{event_number:02d}",
                "vehicle_id": vehicle_id,
                "event_type": "maintenance",
                "event_datetime": timestamp(maintenance_at),
                "title": "Entretien périodique",
                "description": "Entretien préventif fictif; opérations détaillées non disponibles.",
                "result": "completed",
                "source_name": "Carnet d'entretien synthétique",
                "source_type": "maintenance_record",
                "source_reference": f"SYNTH-HIST-{vehicle_id}-{event_number:02d}",
                "confidence_level": "medium",
            })
            event_number += 1
        if any(
            status == "poor" for component_statuses in statuses.values()
            for status in component_statuses
        ) and rng.random() < 0.28:
            repair_at = inspection_at - timedelta(days=rng.randint(5, 300))
            if repair_at.year >= vehicle["year"]:
                history.append({
                    "event_id": f"HIST-{vehicle_id}-{event_number:02d}",
                    "vehicle_id": vehicle_id,
                    "event_type": "repair",
                    "event_datetime": timestamp(repair_at),
                    "title": "Intervention mécanique",
                    "description": (
                        "Intervention fictive; le résultat doit être vérifié par un analyste."
                    ),
                    "result": "unknown",
                    "source_name": "Historique de réparation synthétique",
                    "source_type": "maintenance_record",
                    "source_reference": f"SYNTH-HIST-{vehicle_id}-{event_number:02d}",
                    "confidence_level": "low",
                })
                event_number += 1
        if rng.random() < 0.035:
            recall_at = reference_at - timedelta(days=rng.randint(60, 1500))
            if recall_at.year >= vehicle["year"]:
                history.append({
                    "event_id": f"HIST-{vehicle_id}-{event_number:02d}",
                    "vehicle_id": vehicle_id,
                    "event_type": "recall",
                    "event_datetime": timestamp(recall_at),
                    "title": "Campagne de contrôle fictive",
                    "description": "Événement de démonstration, sans lien avec un rappel réel.",
                    "result": "unknown",
                    "source_name": "Donnée synthétique",
                    "source_type": "manual_entry",
                    "source_reference": f"SYNTH-HIST-{vehicle_id}-{event_number:02d}",
                    "confidence_level": "low",
                })
    return history
