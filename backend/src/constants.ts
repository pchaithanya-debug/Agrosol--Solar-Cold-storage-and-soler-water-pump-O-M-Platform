export const USER_ROLES = ['SUPER_ADMIN', 'OWNER', 'FARMER', 'TECHNICIAN', 'FINANCE'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const INSTALLATION_TYPES = ['COLD_STORAGE', 'WATER_PUMP'] as const;
export type InstallationType = (typeof INSTALLATION_TYPES)[number];

export const OPERATIONAL_STATUSES = ['OPERATIONAL', 'WARNING', 'CRITICAL', 'OFFLINE', 'INACTIVE'] as const;
export type OperationalStatus = (typeof OPERATIONAL_STATUSES)[number];

export const SENSOR_TYPES = [
  'TEMPERATURE',
  'HUMIDITY',
  'SOLAR_POWER',
  'BATTERY',
  'DOOR',
  'COOLING',
  'FLOW',
  'MOTOR_TEMP',
  'PUMP_STATUS',
  'ENERGY',
] as const;
export type SensorType = (typeof SENSOR_TYPES)[number];

export const SENSOR_UNITS: Record<SensorType, string> = {
  TEMPERATURE: '°C',
  HUMIDITY: '%',
  SOLAR_POWER: 'W',
  BATTERY: '%',
  DOOR: '',
  COOLING: '',
  FLOW: 'L/min',
  MOTOR_TEMP: '°C',
  PUMP_STATUS: '',
  ENERGY: 'kWh',
};

export const SENSORS_BY_TYPE: Record<InstallationType, SensorType[]> = {
  COLD_STORAGE: ['TEMPERATURE', 'HUMIDITY', 'SOLAR_POWER', 'BATTERY', 'DOOR', 'COOLING'],
  WATER_PUMP: ['SOLAR_POWER', 'BATTERY', 'FLOW', 'MOTOR_TEMP', 'PUMP_STATUS', 'ENERGY'],
};

export const SENSOR_STATUSES = ['ONLINE', 'OFFLINE'] as const;
export type SensorStatus = (typeof SENSOR_STATUSES)[number];

export const READING_SOURCES = ['SIMULATED', 'HARDWARE'] as const;
export type ReadingSource = (typeof READING_SOURCES)[number];

export const SIMULATION_SCENARIOS = [
  'NORMAL',
  'HIGH_TEMPERATURE',
  'LOW_BATTERY',
  'DOOR_OPEN',
  'COOLING_FAILURE',
  'PUMP_FAILURE',
  'LOW_FLOW',
  'MOTOR_OVERHEAT',
  'LOW_SOLAR',
  'SENSOR_FAILURE',
] as const;
export type SimulationScenario = (typeof SIMULATION_SCENARIOS)[number];

export const ALERT_SEVERITIES = ['WARNING', 'CRITICAL'] as const;
export type AlertSeverity = (typeof ALERT_SEVERITIES)[number];

export const ALERT_STATUSES = ['OPEN', 'ACKNOWLEDGED', 'RESOLVED'] as const;
export type AlertStatus = (typeof ALERT_STATUSES)[number];

export const MAINTENANCE_STATUSES = ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'CANCELLED'] as const;
export type MaintenanceStatus = (typeof MAINTENANCE_STATUSES)[number];

export const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;
export type Priority = (typeof PRIORITIES)[number];

export const MAINTENANCE_SOURCES = ['MANUAL', 'ALERT', 'PREVENTIVE'] as const;
export type MaintenanceSource = (typeof MAINTENANCE_SOURCES)[number];

export const SERVICE_BASIS = ['DATE', 'OPERATING_HOURS'] as const;
export type ServiceBasis = (typeof SERVICE_BASIS)[number];

export const LOAN_STATUSES = ['DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED'] as const;
export type LoanStatus = (typeof LOAN_STATUSES)[number];

export const PAYMENT_FREQUENCIES = ['MONTHLY', 'QUARTERLY'] as const;
export type PaymentFrequency = (typeof PAYMENT_FREQUENCIES)[number];

export const REPAYMENT_STATUSES = ['PENDING', 'PARTIALLY_PAID', 'PAID', 'OVERDUE'] as const;
export type RepaymentStatus = (typeof REPAYMENT_STATUSES)[number];

export const PAYMENT_METHODS = ['CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE', 'SIMULATED'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const SUBSIDY_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'] as const;
export type SubsidyStatus = (typeof SUBSIDY_STATUSES)[number];

export const NOTIFICATION_CATEGORIES = [
  'ALERT',
  'MAINTENANCE',
  'ASSIGNMENT',
  'FINANCE',
  'REPAYMENT',
  'PREVENTIVE',
  'SYSTEM',
] as const;
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

export const NOTIFICATION_SEVERITIES = ['INFO', 'SUCCESS', 'WARNING', 'CRITICAL'] as const;
export type NotificationSeverity = (typeof NOTIFICATION_SEVERITIES)[number];

export const HEALTH_CATEGORIES = ['EXCELLENT', 'GOOD', 'ATTENTION', 'CRITICAL'] as const;
export type HealthCategory = (typeof HEALTH_CATEGORIES)[number];

export function healthCategory(score: number): HealthCategory {
  if (score >= 85) return 'EXCELLENT';
  if (score >= 70) return 'GOOD';
  if (score >= 50) return 'ATTENTION';
  return 'CRITICAL';
}

export const ROLE_LABELS: Record<UserRole, string> = {
  SUPER_ADMIN: 'Super Administrator',
  OWNER: 'Infrastructure Owner',
  FARMER: 'Farmer',
  TECHNICIAN: 'Technician',
  FINANCE: 'Financial Officer',
};

export const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  SUPER_ADMIN: ['*'],
  OWNER: [
    'installation:read',
    'installation:write',
    'maintenance:create',
    'maintenance:read',
    'report:read',
    'analytics:read',
  ],
  FARMER: [
    'installation:read',
    'maintenance:create',
    'maintenance:read',
    'finance:apply',
    'finance:read',
    'analytics:read',
  ],
  TECHNICIAN: ['installation:read', 'maintenance:read', 'maintenance:execute'],
  FINANCE: ['finance:manage', 'finance:read', 'report:read', 'analytics:read', 'installation:read'],
};

export const DEFAULT_THRESHOLDS = {
  COLD_STORAGE: {
    minTemperature: 2,
    maxTemperature: 8,
    maxTemperatureRisePerMin: 0.6,
    minHumidity: 55,
    maxHumidity: 85,
    minBattery: 25,
    minFlowLpm: 0,
    maxMotorTempC: 0,
    maxDoorOpenSeconds: 300,
    maxContinuousRunHours: 0,
    maxSensorSilenceSeconds: 120,
  },
  WATER_PUMP: {
    minTemperature: 0,
    maxTemperature: 0,
    maxTemperatureRisePerMin: 0,
    minHumidity: 0,
    maxHumidity: 0,
    minBattery: 20,
    minFlowLpm: 0,
    maxMotorTempC: 85,
    maxDoorOpenSeconds: 0,
    maxContinuousRunHours: 10,
    maxSensorSilenceSeconds: 120,
  },
};
