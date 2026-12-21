## Relations

- `vehicles` 1—N `system_conditions`, `fault_codes` et `history_events`.
- `vehicles` N—N `accidents` via `accident_vehicles`; une ligne de liaison représente un véhicule impliqué dans un dossier.
- `warnings_before_crash` référence le couple `(accident_id, vehicle_id)` de `accident_vehicles`. Une alerte ne peut donc pas être associée à un véhicule qui n'est pas lié à cet accident.
- `system_conditions`, `fault_codes` et `history_events` sont reliés au véhicule. Les horodatages permettent de les interpréter par rapport à un accident; une anomalie ne constitue pas une preuve de causalité.

## `vehicles` — identité et caractéristiques techniques

Clé primaire : `vehicle_id`. `vin` est unique lorsqu'il est renseigné.

| Champ             | Type SQLite | Obligatoire | Contraintes / valeurs                                    | Description                                                                                    |
| ----------------- | ----------- | ----------: | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `vehicle_id`      | TEXT        |         Oui | Clé primaire                                             | Identifiant interne stable du véhicule.                                                        |
| `vin`             | TEXT        |         Non | Unique si non nul                                        | Identifiant VIN fictif du véhicule; les valeurs synthétiques commencent par `SIM`.             |
| `make`            | TEXT        |         Oui | —                                                        | Marque du véhicule.                                                                            |
| `model`           | TEXT        |         Oui | —                                                        | Modèle du véhicule.                                                                            |
| `year`            | INTEGER     |         Oui | 1950–2100                                                | Année de fabrication / génération du véhicule.                                                 |
| `fuel_type`       | TEXT        |         Oui | `petrol`, `diesel`, `hybrid`, `electric`, `lpg`, `other` | Type de carburant ou d'énergie.                                                                |
| `engine_type`     | TEXT        |         Non | —                                                        | Désignation synthétique de la motorisation.                                                    |
| `transmission`    | TEXT        |         Non | `manual`, `automatic`, `cvt`, `other`                    | Type de transmission.                                                                          |
| `mileage_km`      | INTEGER     |         Non | ≥ 0                                                      | Kilométrage déclaré, en kilomètres.                                                            |
| `power_kw`        | REAL        |         Non | > 0                                                      | Puissance moteur, en kilowatts.                                                                |
| `displacement_cc` | INTEGER     |         Non | ≥ 0                                                      | Cylindrée, en centimètres cubes.                                                               |
| `weight_kg`       | REAL        |         Non | > 0                                                      | Masse du véhicule, en kilogrammes.                                                             |
| `created_at`      | TEXT        |         Oui | UTC par défaut                                           | Date de création de la ligne dans SQLite, au format ISO 8601. Ce n'est pas la date d'accident. |

## `accidents` — dossiers d'accident fictifs

Clé primaire : `accident_id`. Les véhicules impliqués sont reliés via `accident_vehicles`.

| Champ                  | Type SQLite | Obligatoire | Contraintes / valeurs                              | Description                                                  |
| ---------------------- | ----------- | ----------: | -------------------------------------------------- | ------------------------------------------------------------ |
| `accident_id`          | TEXT        |         Oui | Clé primaire                                       | Identifiant interne du dossier.                              |
| `case_reference`       | TEXT        |         Non | Unique si non nul                                  | Référence de dossier de démonstration.                       |
| `accident_datetime`    | TEXT        |         Oui | ISO 8601 UTC (`Z`)                                 | Date et heure fictives de l'accident.                        |
| `country`              | TEXT        |         Non | —                                                  | Pays fictif du scénario.                                     |
| `city`                 | TEXT        |         Non | —                                                  | Ville fictive du scénario.                                   |
| `location_description` | TEXT        |         Non | —                                                  | Libellé de lieu; ne représente pas une adresse réelle.       |
| `severity`             | TEXT        |         Oui | `minor`, `moderate`, `serious`, `fatal`, `unknown` | Niveau de gravité simulé.                                    |
| `description`          | TEXT        |         Non | —                                                  | Texte descriptif fictif.                                     |
| `created_at`           | TEXT        |         Oui | UTC par défaut                                     | Date de création SQLite, distincte de la date de l'accident. |

## `accident_vehicles` — table de liaison

Clé primaire composite : `(accident_id, vehicle_id)`. Les suppressions d'un accident suppriment ses liens; les véhicules liés ne peuvent pas être supprimés tant que le lien existe.

| Champ          | Type SQLite | Obligatoire | Contraintes / valeurs                          | Description                                                                                |
| -------------- | ----------- | ----------: | ---------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `accident_id`  | TEXT        |         Oui | PK composite, FK → `accidents.accident_id`     | Accident auquel le véhicule est associé.                                                   |
| `vehicle_id`   | TEXT        |         Oui | PK composite, FK → `vehicles.vehicle_id`       | Véhicule impliqué dans l'accident.                                                         |
| `vehicle_role` | TEXT        |         Non | `at_fault`, `victim`, `third_party`, `unknown` | Rôle dans l'accident; le générateur utilise `unknown` et n'attribue pas de responsabilité. |

## `system_conditions` — inspections par système et pièce

Clé primaire : `condition_id`. Unicité par véhicule, système, composant et horodatage d'inspection. `vehicle_id` référence `vehicles`.

| Champ                 | Type SQLite | Obligatoire | Contraintes / valeurs                                                                        | Description                                                                                             |
| --------------------- | ----------- | ----------: | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `condition_id`        | TEXT        |         Oui | Clé primaire                                                                                 | Identifiant unique de la mesure/observation.                                                            |
| `vehicle_id`          | TEXT        |         Oui | FK → `vehicles.vehicle_id`                                                                   | Véhicule inspecté.                                                                                      |
| `system_name`         | TEXT        |         Oui | `brakes`, `tires`, `engine`, `suspension`, `steering`, `lighting`, `transmission`, `battery` | Système mécanique évalué.                                                                               |
| `component_name`      | TEXT        |         Non | Nom libre; générateur: pièces nommées compatibles avec le modèle 3D                          | Composant évalué, par exemple `brake_front_left` ou `tire_rear_right`.                                  |
| `condition_status`    | TEXT        |         Oui | `good`, `moderate`, `poor`, `unknown`                                                        | État observé; `unknown` représente une information inconnue.                                            |
| `measured_value`      | REAL        |         Non | ≥ 0 si renseignée                                                                            | Valeur mesurée; son sens et son unité sont précisés par les deux champs suivants.                       |
| `measurement_unit`    | TEXT        |         Non | —                                                                                            | Unité explicite, par exemple `mm_tread_depth`, `percent_state_of_health` ou `degC_coolant_temperature`. |
| `inspection_datetime` | TEXT        |         Oui | ISO 8601 UTC (`Z`)                                                                           | Date et heure de l'inspection. Pour un véhicule accidenté, elle précède l'accident associé.             |
| `notes`               | TEXT        |         Non | —                                                                                            | Notes et limites d'interprétation.                                                                      |
| `source_name`         | TEXT        |         Non | —                                                                                            | Nom lisible de la provenance, par exemple rapport d'inspection synthétique.                             |
| `source_type`         | TEXT        |         Non | —                                                                                            | Catégorie de source, par exemple `inspection_report`.                                                   |
| `source_reference`    | TEXT        |         Non | —                                                                                            | Référence synthétique de la source.                                                                     |
| `confidence_level`    | TEXT        |         Non | `high`, `medium`, `low`, `unknown`                                                           | Niveau indicatif de confiance dans l'information.                                                       |

Les valeurs `measured_value` sont liées à l'état : épaisseur de plaquette, profondeur de sculpture, température de liquide de refroidissement, déséquilibre d'amortissement, jeu de direction, lampes fonctionnelles sur quatre, délai de passage de rapport ou état de santé de batterie, selon le système. Les valeurs restent fictives.

## `fault_codes` — diagnostics électroniques

Clé primaire : `fault_id`. `vehicle_id` référence `vehicles`.

| Champ              | Type SQLite | Obligatoire | Contraintes / valeurs                                       | Description                                                  |
| ------------------ | ----------- | ----------: | ----------------------------------------------------------- | ------------------------------------------------------------ |
| `fault_id`         | TEXT        |         Oui | Clé primaire                                                | Identifiant de l'occurrence de diagnostic.                   |
| `vehicle_id`       | TEXT        |         Oui | FK → `vehicles.vehicle_id`                                  | Véhicule ayant le code enregistré.                           |
| `code`             | TEXT        |         Oui | —                                                           | Code de diagnostic, par exemple `P0301`, `C0035` ou `P0420`. |
| `system_name`      | TEXT        |         Non | `engine`, `abs_esc`, `transmission`, `sensor`, `electrical` | Système électronique concerné.                               |
| `description`      | TEXT        |         Oui | —                                                           | Explication lisible du défaut simulé.                        |
| `severity`         | TEXT        |         Non | `low`, `medium`, `high`, `critical`, `unknown`              | Gravité indicative du code.                                  |
| `fault_status`     | TEXT        |         Oui | `active`, `stored`, `pending`, `cleared`, `unknown`         | État du code au relevé.                                      |
| `recorded_at`      | TEXT        |         Oui | ISO 8601 UTC (`Z`)                                          | Date et heure du relevé OBD-II.                              |
| `source_name`      | TEXT        |         Non | —                                                           | Nom de la provenance du code.                                |
| `source_type`      | TEXT        |         Non | —                                                           | Catégorie de provenance, par exemple `obd_ii_reading`.       |
| `source_reference` | TEXT        |         Non | —                                                           | Référence synthétique du relevé.                             |
| `confidence_level` | TEXT        |         Non | `high`, `medium`, `low`, `unknown`                          | Niveau indicatif de confiance.                               |

Le générateur utilise un catalogue fixe de codes et rend leur probabilité dépendante de l'état du système associé; la présence du code n'est donc pas un tirage indépendant de l'état mécanique.

## `warnings_before_crash` — voyants et alertes avant l'accident

Clé primaire : `warning_id`. La clé étrangère composite `(accident_id, vehicle_id)` référence `accident_vehicles`.

| Champ              | Type SQLite | Obligatoire | Contraintes / valeurs                                       | Description                                          |
| ------------------ | ----------- | ----------: | ----------------------------------------------------------- | ---------------------------------------------------- |
| `warning_id`       | TEXT        |         Oui | Clé primaire                                                | Identifiant unique de l'alerte.                      |
| `accident_id`      | TEXT        |         Oui | FK composite → `accident_vehicles`                          | Dossier d'accident concerné.                         |
| `vehicle_id`       | TEXT        |         Oui | FK composite → `accident_vehicles`                          | Véhicule ayant présenté l'alerte.                    |
| `warning_type`     | TEXT        |         Oui | `abs`, `esc`, `tire_pressure`, `engine`, `battery`, `brake` | Type de voyant / alerte.                             |
| `warning_message`  | TEXT        |         Non | —                                                           | Description lisible de l'alerte.                     |
| `warning_datetime` | TEXT        |         Oui | ISO 8601 UTC (`Z`)                                          | Horodatage antérieur à l'accident.                   |
| `source_name`      | TEXT        |         Non | —                                                           | Nom lisible de la source.                            |
| `source_type`      | TEXT        |         Non | —                                                           | Catégorie de provenance, par exemple `manual_entry`. |
| `source_reference` | TEXT        |         Non | —                                                           | Référence synthétique de la source.                  |
| `confidence_level` | TEXT        |         Non | `high`, `medium`, `low`, `unknown`                          | Niveau indicatif de confiance.                       |

## `history_events` — inspections, entretien et réparations

Clé primaire : `event_id`. `vehicle_id` référence `vehicles`.

| Champ              | Type SQLite | Obligatoire | Contraintes / valeurs                                    | Description                                                                                  |
| ------------------ | ----------- | ----------: | -------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `event_id`         | TEXT        |         Oui | Clé primaire                                             | Identifiant de l'événement d'historique.                                                     |
| `vehicle_id`       | TEXT        |         Oui | FK → `vehicles.vehicle_id`                               | Véhicule concerné.                                                                           |
| `event_type`       | TEXT        |         Oui | `inspection`, `maintenance`, `repair`, `recall`, `other` | Type d'événement.                                                                            |
| `event_datetime`   | TEXT        |         Oui | ISO 8601 UTC (`Z`)                                       | Date de l'événement, avant l'accident associé lorsque le véhicule en a un.                   |
| `title`            | TEXT        |         Oui | —                                                        | Titre concis de l'événement.                                                                 |
| `description`      | TEXT        |         Non | —                                                        | Description et limites connues.                                                              |
| `result`           | TEXT        |         Non | Valeur libre                                             | Résultat déclaré ou `unknown` si non disponible; le schéma ne normalise pas encore ce champ. |
| `source_name`      | TEXT        |         Non | —                                                        | Nom lisible de la source.                                                                    |
| `source_type`      | TEXT        |         Non | —                                                        | Catégorie de provenance, par exemple `maintenance_record`.                                   |
| `source_reference` | TEXT        |         Non | —                                                        | Référence synthétique de l'enregistrement.                                                   |
| `confidence_level` | TEXT        |         Non | `high`, `medium`, `low`, `unknown`                       | Niveau indicatif de confiance.                                                               |

## Export CSV et usage analytique

`export_all.py` écrit un fichier UTF-8 distinct par table, nommé `<table>.csv`. Les noms de colonnes correspondent exactement au schéma SQL. Les clés étrangères sont conservées comme colonnes ordinaires afin que les tables puissent être jointes dans pandas ou un notebook. Les valeurs nulles SQLite deviennent des champs vides. Utiliser les identifiants pour les jointures et traiter les dates ISO 8601 en UTC.

Les résultats décrivent uniquement cet échantillon fictif. Les répartitions ou associations calculées ne peuvent pas être généralisées à la flotte réelle et ne démontrent pas un lien causal avec un accident.

## Provenance et précautions d'analyse

Toutes les lignes générées sont fictives. `source_name`, `source_type`, `source_reference` et `confidence_level` décrivent la provenance synthétique prévue par le générateur; ils ne constituent pas une preuve documentaire réelle. `measured_value` doit toujours être interprété avec `measurement_unit`. Les codes OBD-II sont des exemples de codes normalisés, mais leur présence dans un véhicule donné est simulée. Le catalogue de véhicules est une liste illustrative adaptée au contexte du projet en Tunisie, pas une base officielle d'immatriculations ni une estimation de popularité.

Les équipes qui analysent le dataset doivent distinguer :

- **observation** : anomalie ou code présent dans les données;
- **association** : deux variables évoluent ensemble dans l'échantillon;
- **causalité** : conclusion qui ne peut pas être établie par ces données synthétiques.

Aucune donnée de vitesse, freinage conducteur, accélération, GPS, image ou audio n'est produite par ce module.
