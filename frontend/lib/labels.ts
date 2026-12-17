import type {
  AlertSeverity,
  AlertStatus,
  HealthCategory,
  InstallationType,
  LoanStatus,
  MaintenanceSource,
  MaintenanceStatus,
  NotificationCategory,
  NotificationSeverity,
  OperationalStatus,
  PaymentFrequency,
  PaymentMethod,
  Priority,
  RepaymentStatus,
  Role,
  SensorType,
  SimulationScenario,
  SubsidyStatus,
} from "./types";

export type Tone = "success" | "warning" | "danger" | "info" | "neutral" | "brand" | "violet";

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: "Super Administrator",
  OWNER: "Infrastructure Owner",
  FARMER: "Farmer",
  TECHNICIAN: "Technician",
  FINANCE: "Finance Officer",
};

export function roleLabel(role: Role | null | undefined): string {
  return role ? ROLE_LABELS[role] : "—";
}

export const INSTALLATION_TYPE_LABELS: Record<InstallationType, string> = {
  COLD_STORAGE: "Cold Storage",
  WATER_PUMP: "Water Pump",
};

export function installationTypeLabel(type: InstallationType | null | undefined): string {
  return type ? INSTALLATION_TYPE_LABELS[type] : "—";
}

const OPERATIONAL_TONES: Record<OperationalStatus, Tone> = {
  OPERATIONAL: "success",
  WARNING: "warning",
  CRITICAL: "danger",
  OFFLINE: "neutral",
  INACTIVE: "neutral",
};

export function operationalTone(status: OperationalStatus | null | undefined): Tone {
  return status ? OPERATIONAL_TONES[status] : "neutral";
}

const MAINTENANCE_TONES: Record<MaintenanceStatus, Tone> = {
  OPEN: "danger",
  ASSIGNED: "info",
  IN_PROGRESS: "warning",
  RESOLVED: "success",
  CLOSED: "neutral",
  CANCELLED: "neutral",
};

export function maintenanceTone(status: MaintenanceStatus | null | undefined): Tone {
  return status ? MAINTENANCE_TONES[status] : "neutral";
}

const PRIORITY_TONES: Record<Priority, Tone> = {
  LOW: "neutral",
  MEDIUM: "info",
  HIGH: "warning",
  CRITICAL: "danger",
};

export function priorityTone(priority: Priority | null | undefined): Tone {
  return priority ? PRIORITY_TONES[priority] : "neutral";
}

export function alertSeverityTone(severity: AlertSeverity | null | undefined): Tone {
  return severity === "CRITICAL" ? "danger" : severity === "WARNING" ? "warning" : "neutral";
}

const ALERT_STATUS_TONES: Record<AlertStatus, Tone> = {
  OPEN: "danger",
  ACKNOWLEDGED: "warning",
  RESOLVED: "success",
};

export function alertStatusTone(status: AlertStatus | null | undefined): Tone {
  return status ? ALERT_STATUS_TONES[status] : "neutral";
}

const LOAN_TONES: Record<LoanStatus, Tone> = {
  DRAFT: "neutral",
  SUBMITTED: "info",
  UNDER_REVIEW: "warning",
  APPROVED: "success",
  REJECTED: "danger",
};

export function loanTone(status: LoanStatus | null | undefined): Tone {
  return status ? LOAN_TONES[status] : "neutral";
}

const REPAYMENT_TONES: Record<RepaymentStatus, Tone> = {
  PENDING: "neutral",
  PARTIALLY_PAID: "warning",
  PAID: "success",
  OVERDUE: "danger",
};

export function repaymentTone(status: RepaymentStatus | null | undefined): Tone {
  return status ? REPAYMENT_TONES[status] : "neutral";
}

const SUBSIDY_TONES: Record<SubsidyStatus, Tone> = {
  PENDING: "warning",
  APPROVED: "success",
  REJECTED: "danger",
};

export function subsidyTone(status: SubsidyStatus | null | undefined): Tone {
  return status ? SUBSIDY_TONES[status] : "neutral";
}

const HEALTH_TONES: Record<HealthCategory, Tone> = {
  EXCELLENT: "success",
  GOOD: "brand",
  ATTENTION: "warning",
  CRITICAL: "danger",
};

export function healthTone(category: HealthCategory | null | undefined): Tone {
  return category ? HEALTH_TONES[category] : "neutral";
}

export function healthCategoryFromScore(score: number | null | undefined): HealthCategory {
  if (score === null || score === undefined) return "ATTENTION";
  if (score >= 85) return "EXCELLENT";
  if (score >= 70) return "GOOD";
  if (score >= 50) return "ATTENTION";
  return "CRITICAL";
}

const SEVERITY_TONES: Record<NotificationSeverity, Tone> = {
  INFO: "info",
  SUCCESS: "success",
  WARNING: "warning",
  CRITICAL: "danger",
};

export function notificationSeverityTone(severity: NotificationSeverity | null | undefined): Tone {
  return severity ? SEVERITY_TONES[severity] : "info";
}

export const SOURCE_LABELS: Record<MaintenanceSource, string> = {
  MANUAL: "Manual",
  ALERT: "Auto from alert",
  PREVENTIVE: "Preventive",
};

export const NOTIFICATION_CATEGORY_LABELS: Record<NotificationCategory, string> = {
  ALERT: "Alerts",
  MAINTENANCE: "Maintenance",
  ASSIGNMENT: "Assignments",
  FINANCE: "Finance",
  REPAYMENT: "Repayments",
  PREVENTIVE: "Preventive",
  SYSTEM: "System",
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: "Cash",
  UPI: "UPI",
  BANK_TRANSFER: "Bank transfer",
  CHEQUE: "Cheque",
  SIMULATED: "Simulated",
};

export const FREQUENCY_LABELS: Record<PaymentFrequency, string> = {
  MONTHLY: "Monthly",
  QUARTERLY: "Quarterly",
};

export const SENSOR_LABELS: Record<SensorType, string> = {
  TEMPERATURE: "Temperature",
  HUMIDITY: "Humidity",
  SOLAR_POWER: "Solar power",
  BATTERY: "Battery",
  DOOR: "Door",
  COOLING: "Cooling",
  FLOW: "Water flow",
  MOTOR_TEMP: "Motor temperature",
  PUMP_STATUS: "Pump status",
  ENERGY: "Energy",
};

export const SENSOR_UNITS: Record<SensorType, string> = {
  TEMPERATURE: "°C",
  HUMIDITY: "%",
  SOLAR_POWER: "W",
  BATTERY: "%",
  DOOR: "",
  COOLING: "",
  FLOW: "L/min",
  MOTOR_TEMP: "°C",
  PUMP_STATUS: "",
  ENERGY: "kWh",
};

export const SENSOR_COLORS: Record<SensorType, string> = {
  TEMPERATURE: "#0ea5e9",
  HUMIDITY: "#8b5cf6",
  SOLAR_POWER: "#f59e0b",
  BATTERY: "#10b981",
  DOOR: "#ef4444",
  COOLING: "#06b6d4",
  FLOW: "#3b82f6",
  MOTOR_TEMP: "#f97316",
  PUMP_STATUS: "#22c55e",
  ENERGY: "#eab308",
};

export const SCENARIO_LABELS: Record<SimulationScenario, string> = {
  NORMAL: "Normal operation",
  HIGH_TEMPERATURE: "High temperature",
  LOW_BATTERY: "Low battery",
  DOOR_OPEN: "Door left open",
  COOLING_FAILURE: "Cooling failure",
  PUMP_FAILURE: "Pump failure",
  LOW_FLOW: "Low water flow",
  MOTOR_OVERHEAT: "Motor overheat",
  LOW_SOLAR: "Low solar generation",
  SENSOR_FAILURE: "Sensor failure",
};

export const DEMO_ACCOUNTS: { email: string; role: Role; label: string }[] = [
  { email: "admin@sunphora.test", role: "SUPER_ADMIN", label: "Administrator" },
  { email: "owner@sunphora.test", role: "OWNER", label: "Owner" },
  { email: "farmer@sunphora.test", role: "FARMER", label: "Farmer" },
  { email: "tech@sunphora.test", role: "TECHNICIAN", label: "Technician" },
  { email: "finance@sunphora.test", role: "FINANCE", label: "Finance" },
];

export const DEMO_PASSWORD = "Sunphora@2026";
