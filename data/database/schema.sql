PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS vehicles (
    vehicle_id TEXT PRIMARY KEY,
    vin TEXT UNIQUE,
    plate_number TEXT,
    make TEXT NOT NULL,
    model TEXT NOT NULL,
    year INTEGER NOT NULL CHECK (year BETWEEN 1950 AND 2100),
    vehicle_type TEXT,
    fuel_type TEXT NOT NULL CHECK (fuel_type IN ('petrol','diesel','hybrid','electric','lpg','other')),
    engine_type TEXT,
    transmission TEXT CHECK (transmission IS NULL OR transmission IN ('manual','automatic','cvt','other')),
    mileage_km INTEGER CHECK (mileage_km IS NULL OR mileage_km >= 0),
    power_kw REAL CHECK (power_kw IS NULL OR power_kw > 0),
    displacement_cc INTEGER CHECK (displacement_cc IS NULL OR displacement_cc >= 0),
    weight_kg REAL CHECK (weight_kg IS NULL OR weight_kg > 0),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS accidents (
    accident_id TEXT PRIMARY KEY,
    case_reference TEXT UNIQUE,
    accident_datetime TEXT NOT NULL,
    country TEXT,
    city TEXT,
    location_description TEXT,
    severity TEXT NOT NULL CHECK (severity IN ('minor','moderate','serious','fatal','unknown')),
    description TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS accident_vehicles (
    accident_id TEXT NOT NULL,
    vehicle_id TEXT NOT NULL,
    vehicle_role TEXT CHECK (vehicle_role IS NULL OR vehicle_role IN ('at_fault','victim','third_party','unknown')),
    PRIMARY KEY (accident_id, vehicle_id),
    FOREIGN KEY (accident_id) REFERENCES accidents(accident_id) ON DELETE CASCADE,
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(vehicle_id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS system_conditions (
    condition_id TEXT PRIMARY KEY,
    vehicle_id TEXT NOT NULL,
    system_name TEXT NOT NULL CHECK (system_name IN (
        'brakes','tires','engine','suspension','steering','lighting','transmission','battery'
    )),
    component_name TEXT,
    condition_status TEXT NOT NULL CHECK (condition_status IN ('good','moderate','poor','unknown')),
    measured_value REAL CHECK (measured_value IS NULL OR measured_value >= 0),
    measurement_unit TEXT,
    inspection_datetime TEXT NOT NULL,
    snapshot_index INTEGER NOT NULL DEFAULT 0,
    notes TEXT,
    source_name TEXT,
    source_type TEXT,
    source_reference TEXT,
    confidence_level TEXT CHECK (confidence_level IS NULL OR confidence_level IN ('high','medium','low','unknown')),
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(vehicle_id) ON DELETE CASCADE,
    UNIQUE (vehicle_id, system_name, component_name, snapshot_index, inspection_datetime)
);

CREATE TABLE IF NOT EXISTS fault_codes (
    fault_id TEXT PRIMARY KEY,
    vehicle_id TEXT NOT NULL,
    code TEXT NOT NULL,
    system_name TEXT CHECK (system_name IS NULL OR system_name IN (
        'engine','abs_esc','transmission','sensor','electrical'
    )),
    description TEXT NOT NULL,
    severity TEXT CHECK (severity IS NULL OR severity IN ('low','medium','high','critical','unknown')),
    fault_status TEXT NOT NULL DEFAULT 'stored' CHECK (fault_status IN ('active','stored','pending','cleared','unknown')),
    recorded_at TEXT NOT NULL,
    source_name TEXT,
    source_type TEXT,
    source_reference TEXT,
    confidence_level TEXT CHECK (confidence_level IS NULL OR confidence_level IN ('high','medium','low','unknown')),
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(vehicle_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS warnings_before_crash (
    warning_id TEXT PRIMARY KEY,
    accident_id TEXT NOT NULL,
    vehicle_id TEXT NOT NULL,
    warning_type TEXT NOT NULL CHECK (warning_type IN (
        'abs','esc','tire_pressure','engine','battery','brake'
    )),
    warning_message TEXT,
    warning_datetime TEXT NOT NULL,
    source_name TEXT,
    source_type TEXT,
    source_reference TEXT,
    confidence_level TEXT CHECK (confidence_level IS NULL OR confidence_level IN ('high','medium','low','unknown')),
    FOREIGN KEY (accident_id, vehicle_id)
        REFERENCES accident_vehicles(accident_id, vehicle_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS history_events (
    event_id TEXT PRIMARY KEY,
    vehicle_id TEXT NOT NULL,
    event_type TEXT NOT NULL CHECK (event_type IN ('inspection','maintenance','repair','recall','other')),
    event_datetime TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    result TEXT,
    source_name TEXT,
    source_type TEXT,
    source_reference TEXT,
    confidence_level TEXT CHECK (confidence_level IS NULL OR confidence_level IN ('high','medium','low','unknown')),
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(vehicle_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_accidents_datetime ON accidents(accident_datetime);
CREATE INDEX IF NOT EXISTS idx_accidents_severity ON accidents(severity);
CREATE INDEX IF NOT EXISTS idx_accident_vehicles_vehicle ON accident_vehicles(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_conditions_vehicle_date ON system_conditions(vehicle_id, inspection_datetime);
CREATE INDEX IF NOT EXISTS idx_conditions_system ON system_conditions(system_name);
CREATE INDEX IF NOT EXISTS idx_faults_vehicle_date ON fault_codes(vehicle_id, recorded_at);
CREATE INDEX IF NOT EXISTS idx_faults_code ON fault_codes(code);
CREATE INDEX IF NOT EXISTS idx_warnings_accident_vehicle ON warnings_before_crash(accident_id, vehicle_id);
CREATE INDEX IF NOT EXISTS idx_history_vehicle_date ON history_events(vehicle_id, event_datetime);
