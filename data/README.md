> **Important :** toutes les données sont fictives. Elles ne proviennent ni de l'ONSR ni de dossiers réels. Les marques et modèles du catalogue sont des exemples de véhicules plausibles dans le contexte tunisien; leur fréquence dans le jeu de données est artificielle et ne représente pas les parts de marché tunisiennes. Une association statistique ne prouve jamais qu'un défaut a causé un accident.

## Ce que ce module produit

- Véhicules et caractéristiques techniques (`vehicles`).
- Dossiers d'accident (`accidents`) et association plusieurs-à-plusieurs avec les véhicules (`accident_vehicles`).
- Mesures/observations des huit systèmes véhicule (`system_conditions`).
- Codes défaut OBD-II synthétiques (`fault_codes`).
- Alertes déclarées avant l'accident (`warnings_before_crash`).
- Inspections, entretiens et réparations (`history_events`).
- Exports CSV séparés et un `metadata.json` qui documente le jeu de données.

La télémétrie conducteur (vitesse, freinage, accélération), les trajectoires GPS, les images et l'audio ne sont **pas** générés ici : ils appartiennent aux autres périmètres de l'application/équipes. Le module ne contient pas de serveur, d'API, de dashboard ni de logique frontend.

## Démarrage rapide — Windows

Depuis le dossier qui contient `data/` :

```powershell
python data\scripts\run_pipeline.py
```

Par défaut : 500 véhicules, 300 dossiers d'accident, seed 42. Les fichiers sont créés dans `data/storage/` et `data/storage/exports/`.

```powershell
# Reproductible : mêmes paramètres => mêmes enregistrements (hors metadata.generated_at_utc)
python data\scripts\run_pipeline.py --count 500 --accidents 300 --seed 42

# Exemple plus petit pour développer rapidement
python data\scripts\run_pipeline.py --count 100 --accidents 60 --seed 42

# Régénérer complètement la base (ATTENTION : remplace la base ciblée)
python data\scripts\run_pipeline.py --reset

# Exporter une base déjà générée, sans régénérer les données
python data\scripts\export_all.py
```

Sans `--reset`, le script refuse d'ajouter une seconde fois les données relationnelles. Il peut compléter une base contenant uniquement des véhicules si leur nombre correspond à `--count`.

## Fichiers livrés

| Fichier                                           | Responsabilité                                                                |
| ------------------------------------------------- | ----------------------------------------------------------------------------- |
| `config.py`                                       | Chemins du projet, base SQLite, dossier d'export et paramètres par défaut.    |
| `database/schema.sql`                             | Schéma relationnel, contraintes, clés étrangères et index.                    |
| `database/create_db.py`                           | Crée la base SQLite à partir du schéma SQL.                                   |
| `generators/vehicles.py`                          | Catalogue de profils de véhicules et génération des caractéristiques.         |
| `generators/accidents.py`                         | Génère les dossiers d'accident et les liens véhicule–accident.                |
| `generators/system_conditions.py`                 | Génère les inspections et états par système/composant.                        |
| `generators/fault_codes.py`                       | Génère les codes OBD en fonction de l'état simulé des systèmes.               |
| `generators/warnings_before_crash.py`             | Génère les alertes antérieures à l'accident.                                  |
| `generators/history_events.py`                    | Génère inspections, entretiens, réparations et campagnes fictives.            |
| `generators/common.py`                            | Constantes, dates, calcul des statuts et mesures synthétiques partagés.       |
| `generators/related_data.py`                      | Ordonne les générateurs dépendants et transmet leurs relations.               |
| `scripts/seed_all.py`                             | Insère les véhicules et les autres données dans SQLite.                       |
| `scripts/export_all.py`                           | Exporte chaque table en CSV et écrit `metadata.json`.                         |
| `scripts/run_pipeline.py`                         | Point d'entrée : génération puis export.                                      |
| `scripts/seed_vehicles.py` / `export_vehicles.py` | Anciens points d'entrée conservés pour les opérations limitées aux véhicules. |
| `docs/data_dictionary.md`                         | Dictionnaire des colonnes, unités, valeurs et relations.                      |
| `tests/test_data_pipeline.py`                     | Tests d'intégrité et de cohérence temporelle du pipeline.                     |
| `storage/`                                        | Fichiers générés localement; ils ne sont pas versionnés.                      |

## Relations principales

```text
vehicles ──< accident_vehicles >── accidents
   │                                  │
   ├──< system_conditions             └──< warnings_before_crash
   ├──< fault_codes
   └──< history_events
```

`accident_vehicles` est la table de liaison : un accident peut impliquer plusieurs véhicules et un véhicule peut être relié à un dossier d'accident. Les identifiants sont des clés de jointure; ne joignez pas les CSV sur les noms de marque/modèle.

## Conseils pour les notebooks et le dashboard

```python
import pandas as pd
from pathlib import Path

folder = Path("data/storage/exports")
vehicles = pd.read_csv(folder / "vehicles.csv")
conditions = pd.read_csv(folder / "system_conditions.csv")
accidents = pd.read_csv(folder / "accidents.csv")
links = pd.read_csv(folder / "accident_vehicles.csv")

vehicle_conditions = vehicles.merge(conditions, on="vehicle_id", how="left")
accident_vehicles = links.merge(accidents, on="accident_id", how="left")
```

- Les CSV sont encodés en UTF-8 avec BOM pour une ouverture plus simple dans Excel; pandas les lit directement.
- Les dates sont ISO 8601 UTC (`Z`). Convertissez-les en datetime avant les analyses temporelles.
- Les champs absents sont vides/`NaN`, pas des zéros.
- Les mesures n'ont pas toutes la même unité : utilisez `measurement_unit` avant de comparer `measured_value` entre systèmes.
- Les statuts sont `good`, `moderate`, `poor`, `unknown`. Ne transformez pas `unknown` en `good`.
- `metadata.json` décrit les volumes, les tables, les clés de jointure, la seed (lorsque connue) et les limites du jeu.
- Les données sont simulées avec une seed. Mentionnez la seed et le caractère fictif dans les résultats présentés.

## Vérification

```powershell
python -m unittest discover -s data\tests -v
```

Les tests utilisent une base temporaire et ne modifient pas la base de travail.
