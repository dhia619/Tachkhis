import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DB_PATH = path.join(ROOT_DIR, 'data', 'storage', 'tachkhis.db');

const db = new DatabaseSync(DB_PATH, { readOnly: true });
const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(cors());
app.use(express.json());

// ---- Mapping helpers between teammate's 7-table DB and UI contracts ----

const STATUS_MAP = {
  good: 'Good',
  moderate: 'Moderate',
  poor: 'Poor',
  unknown: 'No data',
};

const STATUS_RANK = { Poor: 0, Moderate: 1, 'No data': 2, Good: 3 };

const SEVERITY_MAP = {
  minor: 'Minor',
  moderate: 'Moderate',
  serious: 'Severe',
  fatal: 'Fatal',
  unknown: 'Moderate',
};

const FAULT_SEVERITY_MAP = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
  unknown: 'Medium',
};

const FAULT_SYSTEM_MAP = {
  engine: 'Engine',
  abs_esc: 'ABS/ESC',
  transmission: 'Transmission',
  sensor: 'Sensor',
  electrical: 'Electrical',
};

const CONFIDENCE_MAP = {
  high: 'measured',
  medium: 'measured',
  low: 'estimated',
  unknown: 'declared',
};

const SOURCE_TYPE_MAP = {
  inspection_report: 'inspection report',
  obd_ii_reading: 'OBD-II reading',
  maintenance_record: 'maintenance record',
  manual_entry: 'manual entry',
};

const UNIT_SHORT = {
  mm_pad_thickness: 'mm',
  mm_tread_depth: 'mm',
  degC_coolant_temperature: '°C',
  percent_damping_imbalance: '%',
  mm_free_play: 'mm',
  working_lamps_of_4: '/4',
  seconds_shift_delay: 's',
  percent_state_of_health: '%',
};

const PART_LABELS = {
  brake_front_left: { fr: 'Frein avant gauche', en: 'Front-left brake', layer: 'Mechanical' },
  brake_front_right: { fr: 'Frein avant droit', en: 'Front-right brake', layer: 'Mechanical' },
  brake_rear_left: { fr: 'Frein arrière gauche', en: 'Rear-left brake', layer: 'Mechanical' },
  brake_rear_right: { fr: 'Frein arrière droit', en: 'Rear-right brake', layer: 'Mechanical' },
  tire_front_left: { fr: 'Pneu avant gauche', en: 'Front-left tire', layer: 'Mechanical' },
  tire_front_right: { fr: 'Pneu avant droit', en: 'Front-right tire', layer: 'Mechanical' },
  tire_rear_left: { fr: 'Pneu arrière gauche', en: 'Rear-left tire', layer: 'Mechanical' },
  tire_rear_right: { fr: 'Pneu arrière droit', en: 'Rear-right tire', layer: 'Mechanical' },
  engine_bay: { fr: 'Compartiment moteur', en: 'Engine bay', layer: 'Mechanical' },
  transmission: { fr: 'Boîte de vitesses / Transmission', en: 'Transmission', layer: 'Mechanical' },
  battery: { fr: 'Batterie 12V', en: '12V Battery', layer: 'Electronic' },
  suspension_front: { fr: 'Suspension avant', en: 'Front suspension', layer: 'Mechanical' },
  suspension_rear: { fr: 'Suspension arrière', en: 'Rear suspension', layer: 'Mechanical' },
  steering: { fr: 'Direction', en: 'Steering system', layer: 'Mechanical' },
  lights_front: { fr: 'Feux avant / Phares', en: 'Front lights / Headlights', layer: 'Electronic' },
  lights_rear: { fr: 'Feux arrière / Stop', en: 'Rear lights / Brake lights', layer: 'Electronic' },
  electronics_abs: { fr: 'Électronique ABS / ESC', en: 'ABS / ESC Electronics', layer: 'Electronic' },
};

const FAULT_FR = {
  P0301: {
    desc: 'Ratés d’allumage détectés sur le cylindre 1 ; combustion irrégulière.',
    eff: 'Peut entraîner une perte de puissance ou des à-coups moteur (ne prouve pas la cause de l’accident).',
  },
  P0420: {
    desc: 'Rendement du catalyseur inférieur au seuil attendu.',
    eff: 'Impact principalement lié aux émissions ; faible effet direct attendu sur la sécurité active.',
  },
  P0171: {
    desc: 'Mélange air/carburant trop pauvre détecté par le calculateur.',
    eff: 'Peut provoquer des hésitations moteur ou une baisse de couple (association non causale).',
  },
  C0035: {
    desc: 'Anomalie du circuit capteur de vitesse de roue avant gauche.',
    eff: 'Peut désactiver partiellement l’ABS/ESC lors d’un freinage d’urgence (hypothèse non causale).',
  },
  C0040: {
    desc: 'Anomalie du circuit capteur de vitesse de roue avant droite.',
    eff: 'Peut déclencher une coupure préventive des aides au freinage et à la trajectoire.',
  },
  P0700: {
    desc: 'Le calculateur de transmission a signalé un défaut.',
    eff: 'Peut occasionner des passages de vitesses dégradés (ne prouve pas la cause de l’accident).',
  },
  P0562: {
    desc: 'Tension système inférieure à la plage de fonctionnement nominale.',
    eff: 'Peut perturber l’alimentation de calculateurs ou l’éclairage (association non causale).',
  },
  P0118: {
    desc: 'Signal élevé sur le capteur de température du liquide de refroidissement.',
    eff: 'Peut affecter la gestion thermique du moteur (sans établir de lien causal).',
  },
};

function mapComponentTo3DPart(componentName) {
  if (!componentName) return 'engine_bay';
  if (componentName.startsWith('suspension_front')) return 'suspension_front';
  if (componentName.startsWith('suspension_rear')) return 'suspension_rear';
  if (componentName.startsWith('light_front')) return 'lights_front';
  if (componentName.startsWith('light_rear')) return 'lights_rear';
  return componentName;
}

function mapFaultPartId(code, systemName) {
  if (code === 'C0035' || code === 'C0040' || systemName === 'abs_esc') return 'electronics_abs';
  if (systemName === 'transmission') return 'transmission';
  if (systemName === 'electrical') return 'battery';
  return 'engine_bay';
}

function capitalize(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function formatVehicleRow(v) {
  return {
    vehicle_id: v.vehicle_id,
    VIN: v.vin,
    plate_number: v.plate_number || v.vehicle_id,
    make: v.make,
    model: v.model,
    year: v.year,
    vehicle_type: v.vehicle_type || 'Hatchback',
    fuel: capitalize(v.fuel_type),
    engine_type: v.engine_type || '—',
    transmission: capitalize(v.transmission || 'manual'),
    mileage: v.mileage_km ?? 0,
    power: v.power_kw ? `${Math.round(v.power_kw * 1.36)} ch` : '—',
    displacement: v.displacement_cc ? `${v.displacement_cc} cm³` : '—',
    weight: v.weight_kg ? Math.round(v.weight_kg) : 1200,
    source_origin: 'inspection report',
    reliability: 'measured',
    created_at: (v.created_at || '').slice(0, 10),
  };
}

function formatAccidentRow(a) {
  const loc = [a.city, a.location_description].filter(Boolean).join(' — ') || a.country || 'Tunisie';
  return {
    accident_id: a.accident_id,
    reference: a.case_reference || a.accident_id,
    date: (a.accident_datetime || '').slice(0, 10),
    location: loc,
    severity: SEVERITY_MAP[a.severity] || 'Moderate',
    vehicle_id: a.vehicle_id,
    vehicle_role: a.vehicle_role || 'unknown',
    summary_fr: a.description || 'Dossier d’accident fictif (données synthétiques).',
    summary_en: a.description || 'Fictional accident case (synthetic data).',
    source_origin: 'manual entry',
    reliability: 'declared',
  };
}

function buildPartText(systemName, status, val, unit) {
  const metricLabel = {
    brakes: { fr: 'Épaisseur plaquettes', en: 'Brake pad thickness' },
    tires: { fr: 'Profondeur sculpture', en: 'Tread depth' },
    engine: { fr: 'Température moteur', en: 'Coolant temperature' },
    suspension: { fr: 'Déséquilibre amortisseur', en: 'Damping imbalance' },
    steering: { fr: 'Jeu de direction', en: 'Steering free play' },
    lighting: { fr: 'Feux fonctionnels', en: 'Working lamps' },
    transmission: { fr: 'Délai passage rapport', en: 'Shift delay' },
    battery: { fr: 'Santé batterie (SOH)', en: 'Battery health (SOH)' },
    electronics: { fr: 'Codes actifs ABS/ESC', en: 'Active ABS/ESC DTCs' },
  }[systemName] || { fr: 'Mesure', en: 'Reading' };

  const notes = {
    Poor: {
      fr: `Valeur critique relevée (${val} ${unit}) hors tolérances de sécurité.`,
      en: `Critical reading (${val} ${unit}) outside safety tolerances.`,
    },
    Moderate: {
      fr: `Usure ou dérive modérée (${val} ${unit}) à surveiller.`,
      en: `Moderate wear or drift (${val} ${unit}) to monitor.`,
    },
    Good: {
      fr: `État conforme aux spécifications (${val} ${unit}).`,
      en: `Condition within specifications (${val} ${unit}).`,
    },
    'No data': {
      fr: 'Aucune mesure disponible.',
      en: 'No measurement available.',
    },
  }[status];

  const effects = {
    Poor: {
      fr: 'Pourrait potentiellement altérer le comportement du véhicule (ne constitue pas une preuve de cause).',
      en: 'Could potentially affect vehicle behavior (not proof of causation).',
    },
    Moderate: {
      fr: 'Pourrait réduire la marge de performance en situation exigeante (association non causale).',
      en: 'Could reduce performance margin under demanding conditions (non-causal association).',
    },
    Good: {
      fr: 'Aucun effet défavorable attendu d’après les valeurs relevées.',
      en: 'No adverse effect expected based on recorded values.',
    },
    'No data': {
      fr: 'Impact impossible à évaluer sans mesure.',
      en: 'Impact cannot be evaluated without measurement.',
    },
  }[status];

  return { metricLabel, notes, effects };
}

/**
 * Collapses the 20 DB component rows per snapshot into our 17 named 3D Explorer zones
 * (keeping the worst status for paired front/rear suspension and lights) + synthesizes
 * the 17th `electronics_abs` zone from ABS/ESC fault codes.
 */
function build17PartConditions(rawRows, absFaults, latestDate) {
  const bySnapAndPart = new Map();

  for (const r of rawRows) {
    const partId = mapComponentTo3DPart(r.component_name);
    const snapIdx = r.snapshot_index ?? 0;
    const key = `${snapIdx}|${partId}`;
    const status = STATUS_MAP[r.condition_status] || 'No data';
    const existing = bySnapAndPart.get(key);
    if (!existing || STATUS_RANK[status] < STATUS_RANK[existing.status]) {
      const unit = UNIT_SHORT[r.measurement_unit] || r.measurement_unit || '';
      const val = r.measured_value != null ? String(r.measured_value) : '—';
      const meta = PART_LABELS[partId] || { fr: partId, en: partId, layer: 'Mechanical' };
      const txt = buildPartText(r.system_name, status, val, unit);
      bySnapAndPart.set(key, {
        condition_id: r.condition_id,
        vehicle_id: r.vehicle_id,
        system: r.system_name,
        part_id: partId,
        status,
        measured_value: val,
        unit,
        metrics: [{ label_fr: txt.metricLabel.fr, label_en: txt.metricLabel.en, value: val, unit }],
        label_fr: meta.fr,
        label_en: meta.en,
        notes_fr: txt.notes.fr,
        notes_en: txt.notes.en,
        possible_effect_fr: txt.effects.fr,
        possible_effect_en: txt.effects.en,
        inspection_date: (r.inspection_datetime || '').slice(0, 10),
        last_service_date: null,
        layer: meta.layer,
        snapshot_index: snapIdx,
        source_origin: SOURCE_TYPE_MAP[r.source_type] || 'inspection report',
        reliability: CONFIDENCE_MAP[r.confidence_level] || 'measured',
      });
    }
  }

  // Synthesize electronics_abs zone per snapshot present
  const snapDates = new Map();
  for (const r of rawRows) {
    const idx = r.snapshot_index ?? 0;
    if (!snapDates.has(idx)) snapDates.set(idx, (r.inspection_datetime || latestDate || '').slice(0, 10));
  }
  const hasHighAbs = absFaults.some((f) => f.severity === 'high' || f.severity === 'critical');
  const hasAnyAbs = absFaults.length > 0;
  for (const [snapIdx, dt] of snapDates.entries()) {
    const st = snapIdx === 0 ? (hasHighAbs ? 'Poor' : hasAnyAbs ? 'Moderate' : 'Good') : (hasAnyAbs && snapIdx === 1 ? 'Moderate' : 'Good');
    const dtcCount = snapIdx === 0 ? absFaults.length : st === 'Moderate' ? 1 : 0;
    const txt = buildPartText('electronics', st, String(dtcCount), 'DTC');
    bySnapAndPart.set(`${snapIdx}|electronics_abs`, {
      condition_id: `CND-ABS-${snapIdx}`,
      vehicle_id: rawRows[0]?.vehicle_id || '',
      system: 'electronics',
      part_id: 'electronics_abs',
      status: st,
      measured_value: String(dtcCount),
      unit: 'DTC',
      metrics: [{ label_fr: txt.metricLabel.fr, label_en: txt.metricLabel.en, value: String(dtcCount), unit: 'DTC' }],
      label_fr: PART_LABELS.electronics_abs.fr,
      label_en: PART_LABELS.electronics_abs.en,
      notes_fr: txt.notes.fr,
      notes_en: txt.notes.en,
      possible_effect_fr: txt.effects.fr,
      possible_effect_en: txt.effects.en,
      inspection_date: dt,
      last_service_date: null,
      layer: 'Electronic',
      snapshot_index: snapIdx,
      source_origin: hasAnyAbs ? 'OBD-II reading' : 'inspection report',
      reliability: 'measured',
    });
  }

  return [...bySnapAndPart.values()];
}

function getLatestCountsMap() {
  const rows = db.prepare(`
    SELECT
      vehicle_id,
      SUM(CASE WHEN condition_status = 'poor' THEN 1 ELSE 0 END) AS poor_count,
      SUM(CASE WHEN condition_status = 'moderate' THEN 1 ELSE 0 END) AS moderate_count,
      SUM(CASE WHEN condition_status = 'good' THEN 1 ELSE 0 END) AS good_count,
      SUM(CASE WHEN condition_status = 'unknown' THEN 1 ELSE 0 END) AS nodata_count
    FROM system_conditions
    WHERE snapshot_index = 0
    GROUP BY vehicle_id
  `).all();
  const map = new Map();
  for (const r of rows) {
    let overall_state = 'Good';
    if (r.poor_count > 0) overall_state = 'Poor';
    else if (r.moderate_count > 0) overall_state = 'Moderate';
    else if (r.good_count === 0) overall_state = 'No data';
    map.set(r.vehicle_id, {
      poor_count: Number(r.poor_count || 0),
      moderate_count: Number(r.moderate_count || 0),
      good_count: Number(r.good_count || 0),
      nodata_count: Number(r.nodata_count || 0),
      overall_state,
    });
  }
  return map;
}

function getFaultCountsMap() {
  const rows = db.prepare(`
    SELECT vehicle_id, COUNT(*) AS fault_count,
      SUM(CASE WHEN severity IN ('high','critical') THEN 1 ELSE 0 END) AS critical_faults
    FROM fault_codes
    GROUP BY vehicle_id
  `).all();
  const map = new Map();
  for (const r of rows) {
    map.set(r.vehicle_id, {
      fault_count: Number(r.fault_count || 0),
      critical_faults: Number(r.critical_faults || 0),
    });
  }
  return map;
}

function getWarningCountsMap() {
  const rows = db.prepare(`
    SELECT vehicle_id, COUNT(*) AS warning_count
    FROM warnings_before_crash
    GROUP BY vehicle_id
  `).all();
  const map = new Map();
  for (const r of rows) map.set(r.vehicle_id, Number(r.warning_count || 0));
  return map;
}

// ---- API Routes ----

app.get('/api/health', (_req, res) => {
  const counts = {
    vehicles: db.prepare('SELECT COUNT(*) AS c FROM vehicles').get().c,
    accidents: db.prepare('SELECT COUNT(*) AS c FROM accidents').get().c,
    accident_vehicles: db.prepare('SELECT COUNT(*) AS c FROM accident_vehicles').get().c,
    system_conditions: db.prepare('SELECT COUNT(*) AS c FROM system_conditions').get().c,
    fault_codes: db.prepare('SELECT COUNT(*) AS c FROM fault_codes').get().c,
    warnings_before_crash: db.prepare('SELECT COUNT(*) AS c FROM warnings_before_crash').get().c,
    history_events: db.prepare('SELECT COUNT(*) AS c FROM history_events').get().c,
  };
  res.json({ ok: true, fictional_data: true, counts });
});

app.get('/api/accidents', (req, res) => {
  const { search = '', severity = '', make = '', model = '', dateFrom = '', dateTo = '', hasCritical = '' } = req.query;
  const countsMap = getLatestCountsMap();
  const faultMap = getFaultCountsMap();
  const warnMap = getWarningCountsMap();

  const rows = db.prepare(`
    SELECT
      a.*, av.vehicle_id, av.vehicle_role,
      v.vin, v.plate_number, v.make, v.model, v.year, v.vehicle_type,
      v.fuel_type, v.engine_type, v.transmission, v.mileage_km
    FROM accident_vehicles av
    JOIN accidents a ON av.accident_id = a.accident_id
    JOIN vehicles v ON av.vehicle_id = v.vehicle_id
    ORDER BY a.accident_datetime DESC, a.case_reference DESC
  `).all();

  let items = rows.map((r) => {
    const acc = formatAccidentRow(r);
    const c = countsMap.get(r.vehicle_id) || { poor_count: 0, moderate_count: 0, good_count: 0, nodata_count: 0, overall_state: 'No data' };
    const f = faultMap.get(r.vehicle_id) || { fault_count: 0, critical_faults: 0 };
    return {
      ...acc,
      VIN: r.vin,
      plate_number: r.plate_number || r.vehicle_id,
      make: r.make,
      model: r.model,
      year: r.year,
      vehicle_type: r.vehicle_type || 'Hatchback',
      fuel: capitalize(r.fuel_type),
      engine_type: r.engine_type,
      transmission: capitalize(r.transmission),
      mileage: r.mileage_km ?? 0,
      ...c,
      fault_count: f.fault_count,
      critical_faults: f.critical_faults,
      warning_count: warnMap.get(r.vehicle_id) || 0,
    };
  });

  const makes = [...new Set(items.map((x) => x.make))].sort();
  const models = [...new Set(items.filter((x) => !make || x.make === make).map((x) => x.model))].sort();

  const q = String(search).trim().toLowerCase();
  if (q) {
    items = items.filter((x) =>
      x.reference.toLowerCase().includes(q) ||
      x.location.toLowerCase().includes(q) ||
      x.make.toLowerCase().includes(q) ||
      x.model.toLowerCase().includes(q) ||
      x.plate_number.toLowerCase().includes(q) ||
      x.vehicle_id.toLowerCase().includes(q) ||
      x.accident_id.toLowerCase().includes(q)
    );
  }
  if (severity) items = items.filter((x) => x.severity === severity);
  if (make) items = items.filter((x) => x.make === make);
  if (model) items = items.filter((x) => x.model === model);
  if (dateFrom) items = items.filter((x) => x.date >= dateFrom);
  if (dateTo) items = items.filter((x) => x.date <= dateTo);
  if (hasCritical === 'true' || hasCritical === '1') {
    items = items.filter((x) => x.poor_count > 0);
  }

  res.json({ items, filters: { makes, models }, total: items.length });
});

app.get('/api/vehicles', (req, res) => {
  const { search = '', make = '', model = '', year = '', vehicle_type = '', engine_type = '', state = '' } = req.query;
  const countsMap = getLatestCountsMap();
  const faultMap = getFaultCountsMap();
  const accRows = db.prepare(`
    SELECT av.vehicle_id, a.accident_id, a.case_reference, a.severity, a.accident_datetime
    FROM accident_vehicles av
    JOIN accidents a ON av.accident_id = a.accident_id
  `).all();
  const accMap = new Map();
  for (const a of accRows) {
    accMap.set(a.vehicle_id, {
      accident_id: a.accident_id,
      reference: a.case_reference || a.accident_id,
      severity: SEVERITY_MAP[a.severity] || 'Moderate',
      date: (a.accident_datetime || '').slice(0, 10),
    });
  }

  let items = db.prepare('SELECT * FROM vehicles ORDER BY vehicle_id ASC').all().map((raw) => {
    const v = formatVehicleRow(raw);
    const c = countsMap.get(v.vehicle_id) || { poor_count: 0, moderate_count: 0, good_count: 0, nodata_count: 0, overall_state: 'No data' };
    const f = faultMap.get(v.vehicle_id) || { fault_count: 0, critical_faults: 0 };
    return { ...v, ...c, ...f, accident: accMap.get(v.vehicle_id) || null };
  });

  const q = String(search).trim().toLowerCase();
  if (q) {
    items = items.filter((x) =>
      x.vehicle_id.toLowerCase().includes(q) ||
      x.make.toLowerCase().includes(q) ||
      x.model.toLowerCase().includes(q) ||
      x.plate_number.toLowerCase().includes(q) ||
      x.VIN.toLowerCase().includes(q)
    );
  }
  if (make) items = items.filter((x) => x.make === make);
  if (model) items = items.filter((x) => x.model === model);
  if (year) items = items.filter((x) => String(x.year) === String(year));
  if (vehicle_type) items = items.filter((x) => x.vehicle_type === vehicle_type);
  if (engine_type) items = items.filter((x) => x.engine_type === engine_type);
  if (state) items = items.filter((x) => x.overall_state === state);

  res.json({ items, total: items.length });
});

app.get('/api/vehicles/:id', (req, res) => {
  const rawId = req.params.id;
  const id = rawId === 'VEH-001' ? 'VEH-00001' : rawId;
  const rawVehicle = db.prepare('SELECT * FROM vehicles WHERE vehicle_id = ?').get(id);
  if (!rawVehicle) return res.status(404).json({ error: 'Vehicle not found' });

  const vehicle = formatVehicleRow(rawVehicle);
  const accidents = db.prepare(`
    SELECT a.*, av.vehicle_id, av.vehicle_role
    FROM accident_vehicles av
    JOIN accidents a ON av.accident_id = a.accident_id
    WHERE av.vehicle_id = ?
    ORDER BY a.accident_datetime DESC
  `).all(id).map(formatAccidentRow);

  const rawFaults = db.prepare('SELECT * FROM fault_codes WHERE vehicle_id = ? ORDER BY recorded_at DESC').all(id);
  const absFaults = rawFaults.filter((f) => f.system_name === 'abs_esc');

  const rawConditions = db.prepare(`
    SELECT * FROM system_conditions
    WHERE vehicle_id = ?
    ORDER BY snapshot_index ASC, component_name ASC
  `).all(id);

  const conditions = build17PartConditions(rawConditions, absFaults, accidents[0]?.date);

  const snapMap = new Map();
  for (const c of conditions) {
    if (!snapMap.has(c.snapshot_index)) {
      snapMap.set(c.snapshot_index, { snapshot_index: c.snapshot_index, date: c.inspection_date, poor: 0, moderate: 0, good: 0, nodata: 0 });
    }
    const s = snapMap.get(c.snapshot_index);
    if (c.status === 'Poor') s.poor++;
    else if (c.status === 'Moderate') s.moderate++;
    else if (c.status === 'Good') s.good++;
    else s.nodata++;
  }
  const snapshots = [...snapMap.values()].sort((a, b) => a.date.localeCompare(b.date));

  const faults = rawFaults.map((f) => {
    const fr = FAULT_FR[f.code];
    return {
      fault_id: f.fault_id,
      vehicle_id: f.vehicle_id,
      code: f.code,
      system: FAULT_SYSTEM_MAP[f.system_name] || 'Engine',
      part_id: mapFaultPartId(f.code, f.system_name),
      description_fr: fr?.desc || f.description,
      description_en: f.description,
      possible_effects_fr: fr?.eff || 'Effet possible à confirmer par un analyste (association non causale).',
      possible_effects_en: 'Possible effect requires analyst review (non-causal association).',
      severity: FAULT_SEVERITY_MAP[f.severity] || 'Medium',
      recorded_at: (f.recorded_at || '').slice(0, 10),
      source: SOURCE_TYPE_MAP[f.source_type] || 'OBD-II reading',
      reliability: CONFIDENCE_MAP[f.confidence_level] || 'measured',
    };
  });

  const warnings = db.prepare('SELECT * FROM warnings_before_crash WHERE vehicle_id = ? ORDER BY warning_datetime DESC').all(id).map((w) => ({
    warning_id: w.warning_id,
    vehicle_id: w.vehicle_id,
    accident_id: w.accident_id,
    warning_type: w.warning_type.replace('_', ' '),
    timestamp: w.warning_datetime,
    details_fr: w.warning_message || `Alerte ${w.warning_type} enregistrée avant l’accident.`,
    details_en: w.warning_message || `${w.warning_type} warning recorded prior to crash.`,
    source: SOURCE_TYPE_MAP[w.source_type] || 'OBD-II reading',
    reliability: CONFIDENCE_MAP[w.confidence_level] || 'declared',
  }));

  const history = db.prepare('SELECT * FROM history_events WHERE vehicle_id = ? ORDER BY event_datetime DESC').all(id).map((h) => ({
    event_id: h.event_id,
    vehicle_id: h.vehicle_id,
    part_id: null,
    type: h.event_type === 'other' ? 'maintenance' : h.event_type,
    date: (h.event_datetime || '').slice(0, 10),
    result: h.result === 'completed' ? 'Completed' : h.result === 'follow_up_recommended' ? 'Conditional' : capitalize(h.result || 'Pass'),
    notes_fr: `${h.title} — ${h.description || ''}`.trim(),
    notes_en: `${h.title} — ${h.description || ''}`.trim(),
    source_origin: SOURCE_TYPE_MAP[h.source_type] || 'inspection report',
    reliability: CONFIDENCE_MAP[h.confidence_level] || 'measured',
  }));

  const lastServiceDate = history.find((h) => h.type === 'maintenance' || h.type === 'repair')?.date || null;
  for (const c of conditions) {
    if (!c.last_service_date) c.last_service_date = lastServiceDate;
  }

  res.json({ vehicle, accidents, snapshots, conditions, faults, warnings, history });
});

app.get('/api/fleet/stats', (req, res) => {
  const { make = '', model = '', year = '', vehicle_type = '', mechanical_state = '', engine_type = '' } = req.query;
  const countsMap = getLatestCountsMap();
  const faultMap = getFaultCountsMap();
  const accRows = db.prepare(`
    SELECT av.vehicle_id, a.accident_id, a.case_reference, a.severity, a.accident_datetime
    FROM accident_vehicles av JOIN accidents a ON av.accident_id = a.accident_id
  `).all();
  const accMap = new Map();
  for (const a of accRows) {
    accMap.set(a.vehicle_id, {
      accident_id: a.accident_id,
      reference: a.case_reference || a.accident_id,
      severity: SEVERITY_MAP[a.severity] || 'Moderate',
      date: (a.accident_datetime || '').slice(0, 10),
    });
  }

  const allVehicles = db.prepare('SELECT * FROM vehicles').all().map((raw) => {
    const v = formatVehicleRow(raw);
    const c = countsMap.get(v.vehicle_id) || { poor_count: 0, moderate_count: 0, good_count: 0, nodata_count: 0, overall_state: 'No data' };
    const f = faultMap.get(v.vehicle_id) || { fault_count: 0, critical_faults: 0 };
    return { ...v, ...c, ...f, accident: accMap.get(v.vehicle_id) || null };
  });

  const filterOptions = {
    makes: [...new Set(allVehicles.map((v) => v.make))].sort(),
    models: [...new Set(allVehicles.filter((v) => !make || v.make === make).map((v) => v.model))].sort(),
    years: [...new Set(allVehicles.map((v) => v.year))].sort((a, b) => b - a),
    vehicle_types: [...new Set(allVehicles.map((v) => v.vehicle_type))].sort(),
    engine_types: [...new Set(allVehicles.map((v) => v.engine_type))].sort(),
    states: ['Good', 'Moderate', 'Poor', 'No data'],
  };

  let filtered = allVehicles;
  if (make) filtered = filtered.filter((v) => v.make === make);
  if (model) filtered = filtered.filter((v) => v.model === model);
  if (year) filtered = filtered.filter((v) => String(v.year) === String(year));
  if (vehicle_type) filtered = filtered.filter((v) => v.vehicle_type === vehicle_type);
  if (mechanical_state) filtered = filtered.filter((v) => v.overall_state === mechanical_state);
  if (engine_type) filtered = filtered.filter((v) => v.engine_type === engine_type);

  const ids = new Set(filtered.map((v) => v.vehicle_id));
  const totalVehicles = filtered.length;
  const avgAge = totalVehicles ? Number((filtered.reduce((s, v) => s + (2026 - v.year), 0) / totalVehicles).toFixed(1)) : 0;
  const avgMileage = totalVehicles ? Math.round(filtered.reduce((s, v) => s + v.mileage, 0) / totalVehicles) : 0;
  const vehiclesWithDefects = filtered.filter((v) => v.poor_count > 0 || v.moderate_count > 0).length;
  const obdErrors = filtered.reduce((s, v) => s + v.fault_count, 0);
  const criticalConditions = filtered.reduce((s, v) => s + v.poor_count, 0);

  const countBy = (arr, keyFn) => {
    const m = new Map();
    for (const item of arr) {
      const k = keyFn(item);
      m.set(k, (m.get(k) || 0) + 1);
    }
    return [...m.entries()].map(([name, value]) => ({ name, value }));
  };

  const byMake = countBy(filtered, (v) => v.make).sort((a, b) => b.value - a.value);
  const byYear = countBy(filtered, (v) => String(v.year)).sort((a, b) => Number(a.name) - Number(b.name));
  const byEngineType = countBy(filtered, (v) => v.fuel).sort((a, b) => b.value - a.value);

  const mileageBuckets = [
    { name: '0–50k km', min: 0, max: 50000, value: 0 },
    { name: '50–100k km', min: 50000, max: 100000, value: 0 },
    { name: '100–150k km', min: 100000, max: 150000, value: 0 },
    { name: '150–200k km', min: 150000, max: 200000, value: 0 },
    { name: '200k+ km', min: 200000, max: Infinity, value: 0 },
  ];
  for (const v of filtered) {
    const b = mileageBuckets.find((x) => v.mileage >= x.min && v.mileage < x.max);
    if (b) b.value++;
  }

  const byState = ['Good', 'Moderate', 'Poor', 'No data'].map((st) => ({
    name: st,
    value: filtered.filter((v) => v.overall_state === st).length,
  }));

  const latestConditions = db.prepare(`
    SELECT vehicle_id, system_name, condition_status FROM system_conditions WHERE snapshot_index = 0
  `).all().filter((c) => ids.has(c.vehicle_id));

  const sysMap = new Map();
  for (const c of latestConditions) {
    if (!sysMap.has(c.system_name)) sysMap.set(c.system_name, { system: c.system_name, poor: 0, moderate: 0 });
    const entry = sysMap.get(c.system_name);
    if (c.condition_status === 'poor') entry.poor++;
    else if (c.condition_status === 'moderate') entry.moderate++;
  }
  const defectsBySystem = [...sysMap.values()].sort((a, b) => (b.poor * 2 + b.moderate) - (a.poor * 2 + a.moderate));

  res.json({
    kpis: { totalVehicles, avgAge, avgMileage, vehiclesWithDefects, obdErrors, criticalConditions },
    charts: {
      byMake,
      byYear,
      mileageDistribution: mileageBuckets.map(({ name, value }) => ({ name, value })),
      byState,
      defectsBySystem,
      byEngineType,
    },
    filterOptions,
    vehicles: filtered,
  });
});

app.get('/api/diagnostics', (req, res) => {
  const { system = '', severity = '', search = '', vehicle_id = '' } = req.query;
  const rows = db.prepare(`
    SELECT
      f.*,
      v.make, v.model, v.year, v.plate_number,
      a.accident_id, a.case_reference AS accident_reference
    FROM fault_codes f
    JOIN vehicles v ON f.vehicle_id = v.vehicle_id
    LEFT JOIN accident_vehicles av ON v.vehicle_id = av.vehicle_id
    LEFT JOIN accidents a ON av.accident_id = a.accident_id
    ORDER BY
      CASE f.severity WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END,
      f.recorded_at DESC
  `).all();

  const mapped = rows.map((f) => {
    const fr = FAULT_FR[f.code];
    return {
      fault_id: f.fault_id,
      vehicle_id: f.vehicle_id,
      code: f.code,
      system: FAULT_SYSTEM_MAP[f.system_name] || 'Engine',
      part_id: mapFaultPartId(f.code, f.system_name),
      description_fr: fr?.desc || f.description,
      description_en: f.description,
      possible_effects_fr: fr?.eff || 'Effet possible à confirmer par un analyste (association non causale).',
      possible_effects_en: 'Possible effect requires analyst review (non-causal association).',
      severity: FAULT_SEVERITY_MAP[f.severity] || 'Medium',
      recorded_at: (f.recorded_at || '').slice(0, 10),
      source: SOURCE_TYPE_MAP[f.source_type] || 'OBD-II reading',
      reliability: CONFIDENCE_MAP[f.confidence_level] || 'measured',
      make: f.make,
      model: f.model,
      year: f.year,
      plate_number: f.plate_number || f.vehicle_id,
      accident_id: f.accident_id,
      accident_reference: f.accident_reference,
    };
  });

  const systemCounts = {};
  for (const r of mapped) systemCounts[r.system] = (systemCounts[r.system] || 0) + 1;

  let items = mapped;
  if (system) items = items.filter((x) => x.system === system);
  if (severity) items = items.filter((x) => x.severity === severity);
  if (vehicle_id) items = items.filter((x) => x.vehicle_id === vehicle_id);
  const q = String(search).trim().toLowerCase();
  if (q) {
    items = items.filter((x) =>
      x.code.toLowerCase().includes(q) ||
      x.description_fr.toLowerCase().includes(q) ||
      x.description_en.toLowerCase().includes(q) ||
      x.make.toLowerCase().includes(q) ||
      x.model.toLowerCase().includes(q) ||
      x.vehicle_id.toLowerCase().includes(q)
    );
  }

  res.json({ items, total: items.length, systemCounts });
});

app.get('/api/history', (req, res) => {
  const { vehicle_id = '', type = '' } = req.query;
  const vId = vehicle_id === 'VEH-001' ? 'VEH-00001' : vehicle_id;

  const vehicles = db.prepare('SELECT vehicle_id, make, model, year, plate_number FROM vehicles ORDER BY vehicle_id ASC LIMIT 100').all();

  const rawEvents = vId
    ? db.prepare(`
        SELECT h.*, v.make, v.model, v.year, v.plate_number
        FROM history_events h JOIN vehicles v ON h.vehicle_id = v.vehicle_id
        WHERE h.vehicle_id = ?
        ORDER BY h.event_datetime DESC
      `).all(vId)
    : db.prepare(`
        SELECT h.*, v.make, v.model, v.year, v.plate_number
        FROM history_events h JOIN vehicles v ON h.vehicle_id = v.vehicle_id
        ORDER BY h.event_datetime DESC LIMIT 120
      `).all();

  const rawWarnings = vId
    ? db.prepare(`
        SELECT w.*, v.make, v.model, v.year, v.plate_number, a.case_reference AS accident_reference, a.accident_datetime
        FROM warnings_before_crash w
        JOIN vehicles v ON w.vehicle_id = v.vehicle_id
        LEFT JOIN accidents a ON w.accident_id = a.accident_id
        WHERE w.vehicle_id = ?
        ORDER BY w.warning_datetime DESC
      `).all(vId)
    : db.prepare(`
        SELECT w.*, v.make, v.model, v.year, v.plate_number, a.case_reference AS accident_reference, a.accident_datetime
        FROM warnings_before_crash w
        JOIN vehicles v ON w.vehicle_id = v.vehicle_id
        LEFT JOIN accidents a ON w.accident_id = a.accident_id
        ORDER BY w.warning_datetime DESC LIMIT 120
      `).all();

  let events = rawEvents.map((h) => ({
    event_id: h.event_id,
    vehicle_id: h.vehicle_id,
    part_id: null,
    type: h.event_type === 'other' ? 'maintenance' : h.event_type,
    date: (h.event_datetime || '').slice(0, 10),
    result: h.result === 'completed' ? 'Completed' : h.result === 'follow_up_recommended' ? 'Conditional' : capitalize(h.result || 'Pass'),
    notes_fr: `${h.title} — ${h.description || ''}`.trim(),
    notes_en: `${h.title} — ${h.description || ''}`.trim(),
    source_origin: SOURCE_TYPE_MAP[h.source_type] || 'inspection report',
    reliability: CONFIDENCE_MAP[h.confidence_level] || 'measured',
    make: h.make,
    model: h.model,
    year: h.year,
    plate_number: h.plate_number || h.vehicle_id,
  }));

  let warnings = rawWarnings.map((w) => ({
    warning_id: w.warning_id,
    vehicle_id: w.vehicle_id,
    accident_id: w.accident_id,
    warning_type: w.warning_type.replace('_', ' '),
    timestamp: w.warning_datetime,
    details_fr: w.warning_message || `Alerte ${w.warning_type} enregistrée avant l’accident.`,
    details_en: w.warning_message || `${w.warning_type} warning recorded prior to crash.`,
    source: SOURCE_TYPE_MAP[w.source_type] || 'OBD-II reading',
    reliability: CONFIDENCE_MAP[w.confidence_level] || 'declared',
    make: w.make,
    model: w.model,
    year: w.year,
    plate_number: w.plate_number || w.vehicle_id,
    accident_reference: w.accident_reference,
    accident_date: (w.accident_datetime || '').slice(0, 10),
  }));

  if (type && type !== 'warning') {
    events = events.filter((e) => e.type === type);
    warnings = [];
  } else if (type === 'warning') {
    events = [];
  }

  res.json({ vehicles, events, warnings });
});

app.get('/api/analysis', (_req, res) => {
  const countsMap = getLatestCountsMap();
  const vehicles = db.prepare('SELECT * FROM vehicles').all().map((raw) => ({
    ...formatVehicleRow(raw),
    age: 2026 - raw.year,
    ...(countsMap.get(raw.vehicle_id) || { poor_count: 0, moderate_count: 0, good_count: 0, nodata_count: 0 }),
  }));

  const accLinks = db.prepare(`
    SELECT av.vehicle_id, a.accident_id, a.severity
    FROM accident_vehicles av JOIN accidents a ON av.accident_id = a.accident_id
  `).all();
  const accByVehicle = new Map();
  for (const a of accLinks) accByVehicle.set(a.vehicle_id, SEVERITY_MAP[a.severity] || 'Moderate');

  const accidentCount = db.prepare('SELECT COUNT(*) AS c FROM accidents').get().c;
  const conditionsLatest = db.prepare('SELECT vehicle_id, system_name, condition_status FROM system_conditions WHERE snapshot_index = 0').all();
  const faults = db.prepare('SELECT * FROM fault_codes').all();

  const ageGroups = [
    { label: '0–4 ans', min: 0, max: 5, vehicles: 0, anomalies: 0, poor: 0 },
    { label: '5–8 ans', min: 5, max: 9, vehicles: 0, anomalies: 0, poor: 0 },
    { label: '9–12 ans', min: 9, max: 13, vehicles: 0, anomalies: 0, poor: 0 },
    { label: '13+ ans', min: 13, max: 99, vehicles: 0, anomalies: 0, poor: 0 },
  ];
  for (const v of vehicles) {
    const g = ageGroups.find((x) => v.age >= x.min && v.age < x.max);
    if (g) {
      g.vehicles++;
      g.anomalies += v.poor_count + v.moderate_count;
      g.poor += v.poor_count;
    }
  }
  const q1Data = ageGroups.map((g) => ({
    name: g.label,
    avgAnomalies: g.vehicles ? Number((g.anomalies / g.vehicles).toFixed(2)) : 0,
    avgPoor: g.vehicles ? Number((g.poor / g.vehicles).toFixed(2)) : 0,
    vehicles: g.vehicles,
  }));

  const q2Data = vehicles.slice(0, 120).map((v) => ({
    vehicle_id: v.vehicle_id,
    label: `${v.make} ${v.model} (${v.year})`,
    mileage: v.mileage,
    mileageK: Math.round(v.mileage / 1000),
    anomalies: v.poor_count + v.moderate_count,
    poor: v.poor_count,
  }));

  function pearson(xs, ys) {
    const n = xs.length;
    if (n < 2) return 0;
    const mx = xs.reduce((a, b) => a + b, 0) / n;
    const my = ys.reduce((a, b) => a + b, 0) / n;
    let num = 0, dx = 0, dy = 0;
    for (let i = 0; i < n; i++) {
      const a = xs[i] - mx;
      const b = ys[i] - my;
      num += a * b;
      dx += a * a;
      dy += b * b;
    }
    return dx && dy ? Number((num / Math.sqrt(dx * dy)).toFixed(2)) : 0;
  }
  const mileageCorr = pearson(vehicles.map((v) => v.mileage), vehicles.map((v) => v.poor_count + v.moderate_count));

  const fSysMap = new Map();
  for (const f of faults) {
    const sys = FAULT_SYSTEM_MAP[f.system_name] || 'Engine';
    if (!fSysMap.has(sys)) fSysMap.set(sys, { name: sys, total: 0, critical: 0 });
    const e = fSysMap.get(sys);
    e.total++;
    if (f.severity === 'critical' || f.severity === 'high') e.critical++;
  }
  const q3Data = [...fSysMap.values()].sort((a, b) => b.total - a.total);

  const sevOrder = ['Minor', 'Moderate', 'Severe', 'Fatal', 'No accident'];
  const sevBuckets = new Map(sevOrder.map((s) => [s, { name: s, vehicles: 0, anomalies: 0, poor: 0 }]));
  for (const v of vehicles) {
    const key = accByVehicle.get(v.vehicle_id) || 'No accident';
    const b = sevBuckets.get(key);
    if (b) {
      b.vehicles++;
      b.anomalies += v.poor_count + v.moderate_count;
      b.poor += v.poor_count;
    }
  }
  const q4Data = sevOrder.map((s) => {
    const b = sevBuckets.get(s);
    return {
      name: s,
      vehicles: b.vehicles,
      avgAnomalies: b.vehicles ? Number((b.anomalies / b.vehicles).toFixed(2)) : 0,
      avgPoor: b.vehicles ? Number((b.poor / b.vehicles).toFixed(2)) : 0,
    };
  });

  const brakeIssueSet = new Set(conditionsLatest.filter((c) => c.system_name === 'brakes' && c.condition_status === 'poor').map((c) => c.vehicle_id));
  const tireIssueSet = new Set(conditionsLatest.filter((c) => c.system_name === 'tires' && c.condition_status === 'poor').map((c) => c.vehicle_id));
  let both = 0, brakeOnly = 0, tireOnly = 0, neither = 0, totalWithBTInAccident = 0;
  for (const v of vehicles) {
    if (!accByVehicle.has(v.vehicle_id)) continue;
    const hasB = brakeIssueSet.has(v.vehicle_id);
    const hasT = tireIssueSet.has(v.vehicle_id);
    if (hasB && hasT) { both++; totalWithBTInAccident++; }
    else if (hasB) { brakeOnly++; totalWithBTInAccident++; }
    else if (hasT) { tireOnly++; totalWithBTInAccident++; }
    else neither++;
  }
  const q5Data = [
    { name: 'Freins & Pneus (Critique)', key: 'both', value: both },
    { name: 'Freins seuls (Critique)', key: 'brakeOnly', value: brakeOnly },
    { name: 'Pneus seuls (Critique)', key: 'tireOnly', value: tireOnly },
    { name: 'Sans défaut critique frein/pneu', key: 'neither', value: neither },
  ];

  const accumBuckets = [
    { name: '0', min: 0, max: 1, value: 0 },
    { name: '1–2', min: 1, max: 3, value: 0 },
    { name: '3–4', min: 3, max: 5, value: 0 },
    { name: '5–6', min: 5, max: 7, value: 0 },
    { name: '7+', min: 7, max: 99, value: 0 },
  ];
  for (const v of vehicles) {
    const totalAnom = v.poor_count + v.moderate_count;
    const b = accumBuckets.find((x) => totalAnom >= x.min && totalAnom < x.max);
    if (b) b.value++;
  }
  const multiAnomalyVehicles = vehicles.filter((v) => v.poor_count >= 3).length;
  const oldestAvg = q1Data[3]?.avgAnomalies ?? 0;
  const newestAvg = q1Data[0]?.avgAnomalies ?? 0;
  const topFaultSys = q3Data[0]?.name || '—';

  res.json({
    sampleSize: { vehicles: vehicles.length, accidents: accidentCount, faults: faults.length },
    questions: [
      {
        id: 'q1',
        data: q1Data,
        metric: `${oldestAvg} vs ${newestAvg}`,
        interpretation_fr: `Dans cet échantillon fictif de ${vehicles.length} véhicules, les véhicules de 13 ans et plus présentent en moyenne ${oldestAvg} anomalies contre ${newestAvg} pour les véhicules récents (0–4 ans). Une association observée dans l’échantillon ne prouve pas un lien causal avec l’accident.`,
        interpretation_en: `In this fictional sample of ${vehicles.length} vehicles, vehicles aged 13+ show an average of ${oldestAvg} anomalies compared to ${newestAvg} for newer vehicles (0–4 yrs). An association does not prove causation.`,
      },
      {
        id: 'q2',
        data: q2Data,
        metric: `r = ${mileageCorr}`,
        interpretation_fr: `La corrélation linéaire observée entre le kilométrage et le nombre d’anomalies est de r = ${mileageCorr}. Cette association statistique ne constitue en aucun cas la preuve qu’une usure a causé un accident.`,
        interpretation_en: `The linear correlation observed between mileage and anomaly count is r = ${mileageCorr}. This statistical association does not prove causation.`,
      },
      {
        id: 'q3',
        data: q3Data,
        metric: `${topFaultSys} (${q3Data[0]?.total || 0})`,
        interpretation_fr: `Le système « ${topFaultSys} » regroupe le plus grand nombre de codes défaut OBD-II (${q3Data[0]?.total || 0} codes). La présence d’un code indique une anomalie détectée mais ne prouve pas un lien causal avec l’accident.`,
        interpretation_en: `The "${topFaultSys}" system accounts for the highest number of OBD-II fault codes (${q3Data[0]?.total || 0} codes).`,
      },
      {
        id: 'q4',
        data: q4Data,
        metric: `Grave: ${q4Data.find((x) => x.name === 'Severe')?.avgAnomalies ?? 0}`,
        interpretation_fr: `Les moyennes varient selon la gravité, avec des anomalies présentes dans toutes les catégories y compris sans accident. Une association observée dans l’échantillon ne prouve pas un lien causal avec l’accident.`,
        interpretation_en: `Averages vary by severity across all categories. Association does not prove causation.`,
      },
      {
        id: 'q5',
        data: q5Data,
        metric: `${totalWithBTInAccident} / ${accByVehicle.size}`,
        interpretation_fr: `Sur ${accByVehicle.size} véhicules impliqués dans un accident fictif, ${totalWithBTInAccident} présentaient au moins un défaut critique de frein ou de pneu avant l’événement. Cette co-occurrence ne prouve pas que le défaut a provoqué l’accident.`,
        interpretation_en: `Out of ${accByVehicle.size} accident-involved vehicles, ${totalWithBTInAccident} had at least one critical brake or tire defect.`,
      },
      {
        id: 'q6',
        data: accumBuckets.map(({ name, value }) => ({ name, value })),
        metric: `${multiAnomalyVehicles} véh. ≥ 3 critiques`,
        interpretation_fr: `${multiAnomalyVehicles} véhicules cumulent 3 anomalies critiques (rouges) ou plus simultanément. Même un cumul d’anomalies reste une association descriptive et ne prouve pas la causalité.`,
        interpretation_en: `${multiAnomalyVehicles} vehicles accumulate 3 or more critical anomalies simultaneously.`,
      },
    ],
  });
});

app.get('/api/sources', (req, res) => {
  const { origin = '', reliability = '', table = '', search = '' } = req.query;

  // Aggregate counts fast in SQL for summary cards
  const byOrigin = {
    'inspection report': 0,
    'OBD-II reading': 0,
    'maintenance record': 0,
    'manual entry': 0,
  };
  const byReliability = { measured: 0, declared: 0, estimated: 0 };

  const addOrigin = (st, c) => {
    const k = SOURCE_TYPE_MAP[st] || 'inspection report';
    byOrigin[k] = (byOrigin[k] || 0) + Number(c);
  };
  const addRel = (cl, c) => {
    const k = CONFIDENCE_MAP[cl] || 'measured';
    byReliability[k] = (byReliability[k] || 0) + Number(c);
  };

  for (const r of db.prepare('SELECT source_type, confidence_level, COUNT(*) AS c FROM system_conditions WHERE snapshot_index = 0 GROUP BY source_type, confidence_level').all()) {
    addOrigin(r.source_type, r.c);
    addRel(r.confidence_level, r.c);
  }
  for (const r of db.prepare('SELECT source_type, confidence_level, COUNT(*) AS c FROM fault_codes GROUP BY source_type, confidence_level').all()) {
    addOrigin(r.source_type, r.c);
    addRel(r.confidence_level, r.c);
  }
  for (const r of db.prepare('SELECT source_type, confidence_level, COUNT(*) AS c FROM warnings_before_crash GROUP BY source_type, confidence_level').all()) {
    addOrigin(r.source_type, r.c);
    addRel(r.confidence_level, r.c);
  }
  for (const r of db.prepare('SELECT source_type, confidence_level, COUNT(*) AS c FROM history_events GROUP BY source_type, confidence_level').all()) {
    addOrigin(r.source_type, r.c);
    addRel(r.confidence_level, r.c);
  }
  const vCount = db.prepare('SELECT COUNT(*) AS c FROM vehicles').get().c;
  const aCount = db.prepare('SELECT COUNT(*) AS c FROM accidents').get().c;
  byOrigin['inspection report'] += vCount;
  byReliability.measured += vCount;
  byOrigin['manual entry'] += aCount;
  byReliability.declared += aCount;

  const totalAll = Object.values(byReliability).reduce((a, b) => a + b, 0);

  // Sample recent entries across tables for the table view
  const entries = [];
  for (const c of db.prepare('SELECT condition_id, vehicle_id, component_name, condition_status, source_type, confidence_level, inspection_datetime FROM system_conditions WHERE snapshot_index = 0 ORDER BY inspection_datetime DESC LIMIT 120').all()) {
    entries.push({
      id: c.condition_id,
      source_table: 'system_conditions',
      item: `${c.component_name} — ${STATUS_MAP[c.condition_status] || c.condition_status}`,
      vehicle_id: c.vehicle_id,
      origin: SOURCE_TYPE_MAP[c.source_type] || 'inspection report',
      date: (c.inspection_datetime || '').slice(0, 10),
      reliability: CONFIDENCE_MAP[c.confidence_level] || 'measured',
    });
  }
  for (const f of db.prepare('SELECT fault_id, vehicle_id, code, system_name, source_type, confidence_level, recorded_at FROM fault_codes ORDER BY recorded_at DESC LIMIT 80').all()) {
    entries.push({
      id: f.fault_id,
      source_table: 'fault_codes',
      item: `${f.code} (${FAULT_SYSTEM_MAP[f.system_name] || f.system_name})`,
      vehicle_id: f.vehicle_id,
      origin: SOURCE_TYPE_MAP[f.source_type] || 'OBD-II reading',
      date: (f.recorded_at || '').slice(0, 10),
      reliability: CONFIDENCE_MAP[f.confidence_level] || 'measured',
    });
  }
  for (const w of db.prepare('SELECT warning_id, vehicle_id, warning_type, source_type, confidence_level, warning_datetime FROM warnings_before_crash ORDER BY warning_datetime DESC LIMIT 60').all()) {
    entries.push({
      id: w.warning_id,
      source_table: 'warnings_before_crash',
      item: `Alerte: ${w.warning_type}`,
      vehicle_id: w.vehicle_id,
      origin: SOURCE_TYPE_MAP[w.source_type] || 'OBD-II reading',
      date: (w.warning_datetime || '').slice(0, 10),
      reliability: CONFIDENCE_MAP[w.confidence_level] || 'declared',
    });
  }
  for (const h of db.prepare('SELECT event_id, vehicle_id, event_type, result, source_type, confidence_level, event_datetime FROM history_events ORDER BY event_datetime DESC LIMIT 60').all()) {
    entries.push({
      id: h.event_id,
      source_table: 'history_events',
      item: `${h.event_type} (${h.result})`,
      vehicle_id: h.vehicle_id,
      origin: SOURCE_TYPE_MAP[h.source_type] || 'maintenance record',
      date: (h.event_datetime || '').slice(0, 10),
      reliability: CONFIDENCE_MAP[h.confidence_level] || 'measured',
    });
  }

  let items = entries.sort((a, b) => b.date.localeCompare(a.date));
  if (origin) items = items.filter((e) => e.origin === origin);
  if (reliability) items = items.filter((e) => e.reliability === reliability);
  if (table) items = items.filter((e) => e.source_table === table);
  const q = String(search).trim().toLowerCase();
  if (q) {
    items = items.filter((e) =>
      e.id.toLowerCase().includes(q) ||
      e.item.toLowerCase().includes(q) ||
      e.vehicle_id.toLowerCase().includes(q) ||
      e.origin.toLowerCase().includes(q)
    );
  }

  res.json({ summary: { total: totalAll, byOrigin, byReliability }, total: items.length, items: items.slice(0, 200) });
});

app.get('/api/reports/:type/:id', (req, res) => {
  const { type } = req.params;
  const rawId = req.params.id;
  const id = rawId === 'ACC-001' ? 'ACC-00001' : rawId === 'VEH-001' ? 'VEH-00001' : rawId;

  let rawVehicle = null;
  let accident = null;

  if (type === 'accident') {
    const row = db.prepare(`
      SELECT a.*, av.vehicle_id, av.vehicle_role
      FROM accidents a
      JOIN accident_vehicles av ON a.accident_id = av.accident_id
      WHERE a.accident_id = ?
      LIMIT 1
    `).get(id);
    if (!row) return res.status(404).json({ error: 'Accident not found' });
    accident = formatAccidentRow(row);
    rawVehicle = db.prepare('SELECT * FROM vehicles WHERE vehicle_id = ?').get(row.vehicle_id);
  } else {
    rawVehicle = db.prepare('SELECT * FROM vehicles WHERE vehicle_id = ?').get(id);
    if (!rawVehicle) return res.status(404).json({ error: 'Vehicle not found' });
    const accRow = db.prepare(`
      SELECT a.*, av.vehicle_id, av.vehicle_role
      FROM accident_vehicles av JOIN accidents a ON av.accident_id = a.accident_id
      WHERE av.vehicle_id = ? ORDER BY a.accident_datetime DESC LIMIT 1
    `).get(id);
    accident = accRow ? formatAccidentRow(accRow) : null;
  }

  const vehicle = formatVehicleRow(rawVehicle);
  const rawFaults = db.prepare('SELECT * FROM fault_codes WHERE vehicle_id = ? ORDER BY recorded_at DESC').all(vehicle.vehicle_id);
  const absFaults = rawFaults.filter((f) => f.system_name === 'abs_esc');
  const rawConditions = db.prepare('SELECT * FROM system_conditions WHERE vehicle_id = ? AND snapshot_index = 0 ORDER BY system_name, component_name').all(vehicle.vehicle_id);
  const conditions = build17PartConditions(rawConditions, absFaults, accident?.date);

  const faults = rawFaults.map((f) => {
    const fr = FAULT_FR[f.code];
    return {
      fault_id: f.fault_id,
      vehicle_id: f.vehicle_id,
      code: f.code,
      system: FAULT_SYSTEM_MAP[f.system_name] || 'Engine',
      part_id: mapFaultPartId(f.code, f.system_name),
      description_fr: fr?.desc || f.description,
      description_en: f.description,
      possible_effects_fr: fr?.eff || 'Effet possible à confirmer par un analyste.',
      possible_effects_en: 'Possible effect requires analyst review.',
      severity: FAULT_SEVERITY_MAP[f.severity] || 'Medium',
      recorded_at: (f.recorded_at || '').slice(0, 10),
      source: SOURCE_TYPE_MAP[f.source_type] || 'OBD-II reading',
      reliability: CONFIDENCE_MAP[f.confidence_level] || 'measured',
    };
  });

  const warnings = db.prepare('SELECT * FROM warnings_before_crash WHERE vehicle_id = ? ORDER BY warning_datetime DESC').all(vehicle.vehicle_id).map((w) => ({
    warning_id: w.warning_id,
    vehicle_id: w.vehicle_id,
    accident_id: w.accident_id,
    warning_type: w.warning_type.replace('_', ' '),
    timestamp: w.warning_datetime,
    details_fr: w.warning_message || `Alerte ${w.warning_type}`,
    details_en: w.warning_message || `${w.warning_type} warning`,
    source: SOURCE_TYPE_MAP[w.source_type] || 'OBD-II reading',
    reliability: CONFIDENCE_MAP[w.confidence_level] || 'declared',
  }));

  const history = db.prepare('SELECT * FROM history_events WHERE vehicle_id = ? ORDER BY event_datetime DESC').all(vehicle.vehicle_id).map((h) => ({
    event_id: h.event_id,
    vehicle_id: h.vehicle_id,
    part_id: null,
    type: h.event_type === 'other' ? 'maintenance' : h.event_type,
    date: (h.event_datetime || '').slice(0, 10),
    result: h.result === 'completed' ? 'Completed' : capitalize(h.result || 'Pass'),
    notes_fr: `${h.title} — ${h.description || ''}`.trim(),
    notes_en: `${h.title} — ${h.description || ''}`.trim(),
    source_origin: SOURCE_TYPE_MAP[h.source_type] || 'inspection report',
    reliability: CONFIDENCE_MAP[h.confidence_level] || 'measured',
  }));

  const provMap = new Map();
  const track = (origin, rel) => {
    const k = `${origin}|${rel}`;
    provMap.set(k, (provMap.get(k) || 0) + 1);
  };
  track(vehicle.source_origin, vehicle.reliability);
  if (accident) track(accident.source_origin, accident.reliability);
  conditions.forEach((c) => track(c.source_origin, c.reliability));
  faults.forEach((f) => track(f.source, f.reliability));
  warnings.forEach((w) => track(w.source, w.reliability));
  history.forEach((h) => track(h.source_origin, h.reliability));
  const provenance = [...provMap.entries()].map(([k, count]) => {
    const [origin, reliability] = k.split('|');
    return { origin, reliability, count };
  });

  res.json({
    generated_at: new Date().toISOString(),
    fictional_data: true,
    report_type: type,
    vehicle,
    accident,
    conditions,
    faults,
    warnings,
    history,
    provenance,
    summary: {
      poor: conditions.filter((c) => c.status === 'Poor').length,
      moderate: conditions.filter((c) => c.status === 'Moderate').length,
      good: conditions.filter((c) => c.status === 'Good').length,
      nodata: conditions.filter((c) => c.status === 'No data').length,
      faults: faults.length,
      warnings: warnings.length,
    },
  });
});

app.get('/api/export/csv/:table', (req, res) => {
  const { table } = req.params;
  const allowed = {
    vehicles: 'SELECT * FROM vehicles ORDER BY vehicle_id',
    accidents: 'SELECT * FROM accidents ORDER BY accident_datetime DESC',
    accident_vehicles: 'SELECT * FROM accident_vehicles ORDER BY accident_id',
    fault_codes: 'SELECT * FROM fault_codes ORDER BY recorded_at DESC',
    system_conditions: 'SELECT * FROM system_conditions WHERE snapshot_index = 0 ORDER BY vehicle_id, component_name',
    warnings_before_crash: 'SELECT * FROM warnings_before_crash ORDER BY warning_datetime DESC',
    history_events: 'SELECT * FROM history_events ORDER BY event_datetime DESC',
  };
  const sql = allowed[table];
  if (!sql) return res.status(400).json({ error: 'Unknown export table' });

  const rows = db.prepare(sql).all();
  if (!rows.length) {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="tachkhis_${table}.csv"`);
    return res.send('\uFEFF');
  }
  const headers = Object.keys(rows[0]);
  const esc = (val) => {
    const s = val == null ? '' : String(val);
    return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => headers.map((h) => esc(r[h])).join(','))].join('\r\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="tachkhis_${table}.csv"`);
  res.send(csv);
});

const distDir = path.join(ROOT_DIR, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Tachkhis API listening on http://localhost:${PORT} (DB: ${DB_PATH})`);
});
