# Database Schema — Sunphora (MongoDB / Mongoose)

Conventions: `_id` ObjectId, `createdAt`/`updatedAt` timestamps, `versionKey: false`. All
monetary fields are **integer paise** (`…Paise`). All datetimes are UTC `Date`. Sensor readings
live in their own collection. References use ObjectId with indexes on query paths.

## 1. User
| Field | Type | Notes |
|-------|------|-------|
| name | String | required |
| email | String | required, unique, lowercase |
| passwordHash | String | select:false, bcrypt (12 rounds) |
| role | Enum | SUPER_ADMIN, OWNER, FARMER, TECHNICIAN, FINANCE |
| phone | String | optional |
| address | {village,district,state} | optional |
| active | Boolean | default true |
| lastLoginAt | Date | |

## 2. Role
`{ key (unique), name, description, permissions: [String] }` — seeded reference data.

## 3. Installation
| Field | Type | Notes |
|-------|------|-------|
| code | String | unique, e.g. `CS-2026-AB12CD` |
| name | String | required |
| type | Enum | COLD_STORAGE, WATER_PUMP |
| owner | Ref User | required |
| farmer | Ref User | optional |
| location | {village,district,state,latitude,longitude} | lat/lng required |
| installedAt | Date | |
| manufacturer | String | |
| capacityKwp | Number | |
| operationalStatus | Enum | OPERATIONAL, WARNING, CRITICAL, OFFLINE, INACTIVE |
| active | Boolean | |
| warranty | {startDate,endDate,provider} | |
| coldStorage | {capacityTonnes,product,minTemperature,maxTemperature,minHumidity,maxHumidity,coolingUnitModel} | when type=COLD_STORAGE |
| waterPump | {pumpModel,ratedFlowLpm,headMeters,motorRatedKw,totalOperatingHours,totalWaterPumpedLitres,serviceIntervalHours} | when type=WATER_PUMP |
| thresholds | {minTemperature,maxTemperature,maxTemperatureRisePerMin,maxHumidity,minHumidity,minBattery,minFlowLpm,maxMotorTempC,maxDoorOpenSeconds,maxContinuousRunHours,maxSensorSilenceSeconds} | per-installation config |
| simulation | {enabled,scenario,intervalMs,seed} | |
| notes | String | |

Indexes: `type`, `operationalStatus`, `location.district`, `owner`, `farmer`.
Cold-storage thresholds are product-aware: set from the stored product on creation and editable.

## 4. Sensor
`{ installation(ref), type(Enum), code(unique), unit, status(ONLINE/OFFLINE), lastValue, lastSeenAt, source }`
Index: `{installation,type}`, `code`.

## 5. SensorReading
`{ installation(ref), sensor(ref, optional), sensorType(Enum), value(Number), unit, source(SIMULATED/HARDWARE), recordedAt(Date), simulated(Boolean), scenario, meta(Mixed) }`
Indexes: `{installation, recordedAt:-1}`, `{installation, sensorType, recordedAt:-1}`.

## 6. SimulationScenario
`{ installation(ref), scenario(Enum), active(Boolean), params(Mixed), startedBy(ref User), startedAt, note }`
Scenarios: NORMAL, HIGH_TEMPERATURE, LOW_BATTERY, DOOR_OPEN, COOLING_FAILURE, PUMP_FAILURE,
LOW_FLOW, MOTOR_OVERHEAT, LOW_SOLAR, SENSOR_FAILURE.

## 7. FaultRule
`{ key(unique), name, installationType, sensorType, operator, thresholdOverride(Number|null), durationSeconds, severity, enabled, autoMaintenance, maintenancePriority, description }`
Rule logic is code-defined per `key`; this collection stores admin-editable thresholds/severity.

## 8. Alert
`{ installation(ref), ruleKey, severity, status(OPEN/ACKNOWLEDGED/RESOLVED), title, message, sensorType, value, threshold, firstSeenAt, lastSeenAt, acknowledgedAt, acknowledgedBy, resolvedAt, resolvedBy, maintenanceRequest(ref), occurrenceCount, meta }`
Open alert per `(installation, ruleKey)` enforces duplicate suppression. Index: `{installation,status}`, `{status,severity}`, `{firstSeenAt}`.

## 9. EquipmentHealth
`{ installation(ref), score, category, factors:[{key,label,score,weight,detail}], summary, calculatedAt, source }`
Index: `{installation, calculatedAt:-1}`. History retained for trend.

## 10. MaintenanceRequest
`{ code(unique), installation(ref), raisedBy(ref), source(MANUAL/ALERT/PREVENTIVE), title, description, priority, status, dueDate, assignedTechnician(ref), assignedBy, assignedAt, alert(ref), diagnosis, resolutionNotes, cancelReason, timeline:[{status,at,by,note}], resolvedAt, closedAt }`
Index: `{installation,status}`, `{assignedTechnician,status}`, `{dueDate}`.
State machine: OPEN → ASSIGNED → IN_PROGRESS → RESOLVED → CLOSED; CANCELLED from non-closed.

## 11. TechnicianAssignment
`{ request(ref), technician(ref), assignedBy(ref), assignedAt, notes, active }`

## 12. MaintenanceRecord
`{ request(ref), installation(ref), technician(ref), startedAt, completedAt, activities:[{description,performedAt,by}], componentsReplaced:[{name,quantity,unitCostPaise}], expenses:[{label,amountPaise,note}], labourCostPaise, totalCostPaise, notes }`

## 13. ServiceSchedule
`{ installation(ref), name, basis(DATE/OPERATING_HOURS), intervalDays, intervalHours, lastServicedAt, lastServiceHours, nextDueDate, nextDueHours, active, autoCreateRequest }`

## 14. FinancingPlan
`{ name, description, annualInterestRate(%), tenureMonths, frequency(MONTHLY/QUARTERLY), subsidyPercent, minAmountPaise, maxAmountPaise, minDownPaymentPercent, processingFeePercent, active }`

## 15. LoanApplication
`{ code(unique), farmer(ref), installation(ref), plan(ref), equipmentCostPaise, requestedAmountPaise, approvedAmountPaise, subsidyPaise, principalPaise, annualInterestRate, tenureMonths, frequency, status(DRAFT/SUBMITTED/UNDER_REVIEW/APPROVED/REJECTED), documents:[{name,note}], purpose, appliedAt, reviewedBy, reviewedAt, rejectionReason, totalPayablePaise, outstandingBalancePaise, repaymentSchedule(ref), notes }`
Index: `{farmer,status}`, `{status}`, `{installation}`.

## 16. Subsidy
`{ loan(ref), farmer(ref), percent, amountPaise, status(PENDING/APPROVED/REJECTED), approvedBy, approvedAt, note }`

## 17. RepaymentSchedule
`{ loan(ref, unique), frequency, instalments:[{no,dueDate,principalPaise,interestPaise,totalPaise,paidPaise,status,paidAt}], totals:{principalPaise,interestPaise,totalPaise}, generatedAt }`
Embedded because it is a bounded, owned document (tenure-bounded).

## 18. Payment
`{ loan(ref), schedule(ref), instalmentNo, amountPaise, paidAt, method(CASH/UPI/BANK_TRANSFER/CHEQUE/SIMULATED), reference, recordedBy(ref), note }`
Index: `{loan, paidAt}`.

## 19. Notification
`{ user(ref), category(Enum), severity(INFO/SUCCESS/WARNING/CRITICAL), title, message, link, readAt, meta }`
Index: `{user, readAt}`, `{user, createdAt:-1}`.

## 20. AuditLog
`{ user(ref|null), userName, action, entityType, entityId, changes(Mixed), ip, userAgent, at }`
Index: `{at:-1}`, `{entityType,entityId}`, `{user}`. Never stores secrets.

## 21. SystemSetting
`{ key(unique), value(Mixed), description, updatedBy(ref), updatedAt }`

## Relationships (summary)

```
User 1─* Installation (owner)      User 1─* Installation (farmer)
Installation 1─* Sensor 1─* SensorReading
Installation 1─* Alert 1─0..1 MaintenanceRequest
Installation 1─* EquipmentHealth, ServiceSchedule, SimulationScenario
MaintenanceRequest 1─1 MaintenanceRecord, 0..* TechnicianAssignment
User(farmer) 1─* LoanApplication 1─1 RepaymentSchedule 1─* Payment
LoanApplication 1─0..1 Subsidy
User 1─* Notification
```

## Money & Time

- Paise integers; formatting to INR occurs in the UI/report layer.
- Instalment generation uses monthly/quarterly annuity formulas with integer rounding and a
  final-instalment remainder adjustment so totals reconcile exactly.
- Sensor ingestion integrates flow (L/min × elapsed minutes) and run time (elapsed hours) so
  water volume and operating hours are physically consistent.
