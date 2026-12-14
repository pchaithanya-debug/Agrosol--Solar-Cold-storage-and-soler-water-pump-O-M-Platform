import { Badge } from "@/components/ui/badge";
import {
  alertSeverityTone,
  alertStatusTone,
  healthTone,
  loanTone,
  maintenanceTone,
  operationalTone,
  priorityTone,
  repaymentTone,
  subsidyTone,
} from "@/lib/labels";
import type {
  AlertSeverity,
  AlertStatus,
  HealthCategory,
  LoanStatus,
  MaintenanceStatus,
  OperationalStatus,
  Priority,
  RepaymentStatus,
  SubsidyStatus,
} from "@/lib/types";
import { titleCase } from "@/lib/format";

export function OperationalBadge({ status }: { status: OperationalStatus }) {
  return (
    <Badge tone={operationalTone(status)} dot>
      {titleCase(status)}
    </Badge>
  );
}

export function MaintenanceStatusBadge({ status }: { status: MaintenanceStatus }) {
  return (
    <Badge tone={maintenanceTone(status)} dot>
      {titleCase(status)}
    </Badge>
  );
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  return <Badge tone={priorityTone(priority)}>{titleCase(priority)}</Badge>;
}

export function AlertSeverityBadge({ severity }: { severity: AlertSeverity }) {
  return (
    <Badge tone={alertSeverityTone(severity)} dot>
      {titleCase(severity)}
    </Badge>
  );
}

export function AlertStatusBadge({ status }: { status: AlertStatus }) {
  return <Badge tone={alertStatusTone(status)}>{titleCase(status)}</Badge>;
}

export function LoanStatusBadge({ status }: { status: LoanStatus }) {
  return <Badge tone={loanTone(status)} dot>{titleCase(status)}</Badge>;
}

export function RepaymentBadge({ status }: { status: RepaymentStatus }) {
  return <Badge tone={repaymentTone(status)}>{titleCase(status)}</Badge>;
}

export function SubsidyBadge({ status }: { status: SubsidyStatus }) {
  return <Badge tone={subsidyTone(status)}>{titleCase(status)}</Badge>;
}

export function HealthBadge({ category }: { category: HealthCategory }) {
  return <Badge tone={healthTone(category)}>{titleCase(category)}</Badge>;
}
