export type NavPage = 'overview' | 'profiles' | 'flasher' | 'logs' | 'guides';

export type ConnectionMode = 'disconnected' | 'demo' | 'ble';

export type RegionCode = 'DE' | 'EU' | 'US' | 'GLOBAL';

export type ProfileId = 'eco' | 'drive' | 'sport' | 'custom';

export type ControlMode = 'dpc' | 'speed';

export type FirmwareComponent = 'DRV' | 'BLE' | 'BMS';

export interface ScooterProfile {
  id: ProfileId;
  label: string;
  description: string;
  maxSpeedKmh: number;
  motorCurrentA: number;
  brakeCurrentA: number;
  startSpeedKmh: number;
  startCurrentA: number;
  controlMode: ControlMode;
  fieldWeakening: boolean;
  fieldWeakeningStartKmh: number;
  fieldWeakeningCurrentA: number;
  brakeLightMode: 'blink' | 'solid' | 'off';
  curvePreset: 'linear' | 'quadratic' | 'flat' | 'custom';
  /** 5 control points mapped to throttle input: 0%, 25%, 50%, 75%, 100% */
  throttleCurve: [number, number, number, number, number];
}

export interface ScooterModelPreset {
  id: string;
  name: string;
  manufacturer: 'Segway-Ninebot' | 'Xiaomi';
  controller: string;
  batteryConfig: string;
  nominalVoltageV: number;
  ratedPowerW: number;
  maxSafeCurrentA: number;
  serialNumber: string;
  region: RegionCode;
  drvVersion: string;
  bleVersion: string;
  bmsVersion: string;
  batteryPercent: number;
  voltageV: number;
  remainingRangeKm: number;
  odometerKm: number;
  controllerTempC: number;
  batteryTempC: number;
  cellVoltagesMv: number[];
  maxSpeedHardwareKmh: number;
  supportedModes: string;
  notes: string;
}

export interface FirmwarePreset {
  id: string;
  component: FirmwareComponent;
  version: string;
  label: string;
  compatibleModels: string[];
  sizeBytes: number;
  sha256Short: string;
  releaseDate: string;
  notes: string;
}

export interface LocalFirmwareInfo {
  name: string;
  sizeBytes: number;
  lastModified: number;
  extension: string;
  sha256: string;
  hexPreview: string;
  detectedType: FirmwareComponent | 'PACK' | 'UKJENT';
  source: 'local' | 'preset';
  presetId?: string;
}

export type LogCategory = 'BLE' | 'Konfig' | 'Flash' | 'Advarsel';

export interface LogEntry {
  id: string;
  timestamp: string;
  category: LogCategory;
  message: string;
  detail?: string;
}

export interface BleDeviceSummary {
  name: string;
  id: string;
  serviceUuid: string;
  characteristicFound: boolean;
  connectedAt: string;
}
