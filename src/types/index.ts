export type Status = 'Good' | 'Moderate' | 'Poor' | 'No data';
export type Severity = 'Minor' | 'Moderate' | 'Severe' | 'Fatal';
export type FaultSeverity = 'Low' | 'Medium' | 'High' | 'Critical';
export type FaultSystem = 'Engine' | 'ABS/ESC' | 'Transmission' | 'Sensor' | 'Electrical';
export type Reliability = 'measured' | 'declared' | 'estimated';
export type LayerType = 'All' | 'Mechanical' | 'Electronic' | 'History';
export type Lang = 'fr' | 'en';
export type Theme = 'dark' | 'light';

export interface Vehicle {
  vehicle_id: string;
  VIN: string;
  plate_number: string;
  make: string;
  model: string;
  year: number;
  vehicle_type: string;
  fuel: string;
  engine_type: string;
  transmission: string;
  mileage: number;
  power: string;
  displacement: string;
  weight: number;
  source_origin: string;
  reliability: Reliability;
  created_at: string;
  poor_count?: number;
  moderate_count?: number;
  good_count?: number;
  nodata_count?: number;
  overall_state?: Status;
  fault_count?: number;
  critical_faults?: number;
  accident?: {
    accident_id: string;
    reference: string;
    severity: Severity;
    date: string;
  } | null;
}

export interface Accident {
  accident_id: string;
  reference: string;
  date: string;
  location: string;
  severity: Severity;
  vehicle_id: string;
  summary_fr: string;
  summary_en: string;
  source_origin: string;
  reliability: Reliability;
  VIN?: string;
  plate_number?: string;
  make?: string;
  model?: string;
  year?: number;
  vehicle_type?: string;
  fuel?: string;
  engine_type?: string;
  transmission?: string;
  mileage?: number;
  poor_count?: number;
  moderate_count?: number;
  good_count?: number;
  nodata_count?: number;
  overall_state?: Status;
  fault_count?: number;
  critical_faults?: number;
  warning_count?: number;
}

export interface MetricItem {
  label_fr: string;
  label_en: string;
  value: string;
  unit: string;
}

export interface SystemCondition {
  condition_id: string;
  vehicle_id: string;
  system: string;
  part_id: string;
  status: Status;
  measured_value: string | null;
  unit: string | null;
  metrics: MetricItem[];
  label_fr: string;
  label_en: string;
  notes_fr: string;
  notes_en: string;
  possible_effect_fr: string;
  possible_effect_en: string;
  inspection_date: string;
  last_service_date: string | null;
  layer: 'Mechanical' | 'Electronic' | 'History';
  snapshot_index: number;
  source_origin: string;
  reliability: Reliability;
}

export interface FaultCode {
  fault_id: string;
  vehicle_id: string;
  code: string;
  system: FaultSystem;
  part_id: string;
  description_fr: string;
  description_en: string;
  possible_effects_fr: string;
  possible_effects_en: string;
  severity: FaultSeverity;
  recorded_at: string;
  source: string;
  reliability: Reliability;
  make?: string;
  model?: string;
  year?: number;
  plate_number?: string;
  accident_id?: string | null;
  accident_reference?: string | null;
}

export interface WarningEvent {
  warning_id: string;
  vehicle_id: string;
  accident_id: string | null;
  warning_type: string;
  timestamp: string;
  details_fr: string;
  details_en: string;
  source: string;
  reliability: Reliability;
  make?: string;
  model?: string;
  year?: number;
  plate_number?: string;
  accident_reference?: string | null;
  accident_date?: string | null;
}

export interface HistoryEvent {
  event_id: string;
  vehicle_id: string;
  part_id: string | null;
  type: 'inspection' | 'maintenance' | 'repair' | 'recall';
  date: string;
  result: string;
  notes_fr: string;
  notes_en: string;
  source_origin: string;
  reliability: Reliability;
  make?: string;
  model?: string;
  year?: number;
  plate_number?: string;
}

export interface SnapshotSummary {
  snapshot_index: number;
  date: string;
  poor: number;
  moderate: number;
  good: number;
  nodata: number;
}

export interface VehicleDetailResponse {
  vehicle: Vehicle;
  accidents: Accident[];
  snapshots: SnapshotSummary[];
  conditions: SystemCondition[];
  faults: FaultCode[];
  warnings: WarningEvent[];
  history: HistoryEvent[];
}

export interface ReportBundle {
  generated_at: string;
  fictional_data: boolean;
  report_type: 'vehicle' | 'accident';
  vehicle: Vehicle;
  accident: Accident | null;
  conditions: SystemCondition[];
  faults: FaultCode[];
  warnings: WarningEvent[];
  history: HistoryEvent[];
  provenance: { origin: string; reliability: Reliability; count: number }[];
  summary: {
    poor: number;
    moderate: number;
    good: number;
    nodata: number;
    faults: number;
    warnings: number;
  };
}
