# Sunphora User Guide

This guide describes what each role can do and how the main screens are expected to work. Screens are implemented in the frontend; where a capability is API-only today it is still listed.

## 1. Signing in

1. Open the Sunphora web application.
2. Enter your email and password.
3. Use a demo account from the README, or register a new farmer or owner account.
4. After sign-in you land on your role-appropriate dashboard.

Sessions are cookie-based. Use the same hostname consistently (`localhost` versus `127.0.0.1`). Sign out from the account menu.

> All telemetry in the demo is simulated and labelled accordingly.

## 2. Dashboard

The dashboard adapts to your role:

- **Owner and farmer** see installations, equipment health, open alerts, upcoming service and energy/water summaries.
- **Technician** sees assigned tasks, overdue work and recent completions.
- **Finance officer** sees applications awaiting review, approved disbursements, outstanding balances and collection.
- **Administrator** sees the full estate, system health, simulation state and audit activity.

## 3. Installations

### Viewing

- Use the search box and filters for type, status, district and state.
- Open an installation to see its profile, sensors, latest readings, health assessment, open alerts and service schedule.
- The map view shows installations by location.

### Registering (owner or administrator)

1. Choose cold storage or water pump.
2. Enter a name, location, installed date, capacity and equipment details.
3. Optionally assign a farmer.
4. Save. Sensors and a preventive service schedule are provisioned automatically.

### Managing

- Update equipment details and thresholds.
- Assign or change the farmer.
- Deactivate an installation that is out of service. Deactivation is soft; history is retained.

## 4. Monitoring

- Select an installation to see live cards for temperature, humidity, battery, solar, door and cooling, or flow, motor temperature and pump status.
- Charts show history for the chosen range and bucket.
- A simulated badge indicates demo data.
- Live values update over a socket connection when available.
- If telemetry stops, the installation becomes offline after the silence window.

## 5. Alerts

Alerts are grouped by severity and status:

- **Open** - needs attention.
- **Acknowledged** - someone is aware.
- **Resolved** - condition cleared or manually resolved.

Actions:

- Acknowledge with an optional note.
- Resolve with an optional note.
- Bulk acknowledge selected alerts.

Critical alerts may automatically create maintenance work orders. Resolving a linked maintenance request resolves the alert.

## 6. Maintenance

### Raising a request

Owners and farmers can raise a request from an installation. Choose a title, description, priority and optional due date.

### Assigning

Owners and administrators assign a technician. The technician is notified and the request moves to `ASSIGNED`.

### Working

Technicians see only their assignments. They can:

- Start work (`IN_PROGRESS`).
- Record diagnosis, activities, replaced components, expenses and labour.
- Resolve with mandatory resolution notes.

### Closing

The owner or administrator verifies the work and closes the request. Closing advances any linked preventive schedule.

### Preventive schedules

Schedules can be date-based or operating-hours-based. The system checks them periodically and creates work orders when due. Farmers see upcoming service for their installations.

## 7. Analytics

Available ranges are typically 7, 30, 90 and 365 days.

- **Energy** - solar generation trends and installation comparisons.
- **Water** - pumped litres and operating hours.
- **Maintenance** - request volume, status mix, priorities, resolution time and costs.
- **Finance** - approved amounts, subsidies, outstanding balances and collections.
- **Installations** - a side-by-side comparison of the estate.

Finance analytics are restricted to finance officers, administrators, owners and farmers with access, depending on the data.

## 8. Financing

### For farmers

1. Open Financing and choose an active plan.
2. Select one of your installations.
3. Enter the equipment cost, requested amount and down payment.
4. Add a purpose and optional document notes.
5. Submit. The application starts in `SUBMITTED`.
6. Track status, schedule, payments and subsidy in the application detail.

Rules:

- The requested amount must be within the plan limits.
- The down payment must meet the plan minimum.
- Only one active application per installation is allowed.
- Only the assigned farmer can apply for an installation.

### For finance officers

1. Open the review queue.
2. Move an application to `UNDER_REVIEW` if further checks are needed.
3. Approve with an approved amount, or reject with a mandatory reason.
4. Approval creates the subsidy, amortisation schedule and outstanding balance.
5. Record payments against instalments. Partial payments are supported.
6. Review subsidies and payment history.

### Statuses

`DRAFT`, `SUBMITTED`, `UNDER_REVIEW`, `APPROVED`, `REJECTED`.

## 9. Reports

Download:

- Installation register CSV
- Alert history CSV
- Maintenance CSV with costs
- Usage CSV
- Loans CSV
- Payments CSV
- A per-installation PDF summary

CSV files include a BOM so Indian characters render correctly in Excel.

## 10. Notifications

The bell icon shows unread notifications. Notifications cover alerts, maintenance, assignments, finance, repayments, preventive service and system events. Mark individual items or all items as read.

## 11. Administration

Administrators can:

- Manage users and roles.
- Reset another user's password.
- Tune fault rules: enable, severity, duration, threshold override, auto-maintenance.
- Edit system settings such as simulation defaults.
- Review audit logs.
- Check system status: database, memory, MQTT and simulator.
- Control the simulator globally and per installation.

## 12. Simulation

Owners and administrators can switch an installation scenario:

- Normal
- High temperature
- Low battery
- Door open
- Cooling failure
- Pump failure
- Low flow
- Motor overheat
- Low solar
- Sensor failure

The simulator produces labelled readings and drives the normal alert and maintenance pipeline. Use it for demonstrations and training.

## 13. Role quick reference

| Task | Admin | Owner | Farmer | Technician | Finance |
| --- | --- | --- | --- | --- | --- |
| View dashboard | Yes | Own | Assigned | Assigned | Yes |
| Register installation | Yes | Yes | No | No | No |
| Manage users | Yes | No | No | No | No |
| Raise maintenance | Yes | Yes | Yes | No | No |
| Assign technician | Yes | Own | No | No | No |
| Execute maintenance | No | No | No | Assigned | No |
| Apply for financing | No | No | Own | No | No |
| Review financing | Yes | No | No | No | Yes |
| Tune fault rules | Yes | No | No | No | No |
| Download reports | Yes | Yes | Limited | No | Yes |

## 14. Troubleshooting

| Problem | Solution |
| --- | --- |
| Cannot sign in | Check the email and password; demo accounts require `npm run seed:fresh` |
| Page shows no installations | Your account may not own or be assigned any; ask an owner or administrator |
| Live values stop | Check the simulator or gateway, and the installation status |
| Cannot apply for financing | Confirm the installation is assigned to you and the down payment meets the plan minimum |
| Payment fails | The amount may exceed the remaining instalment |
| Report download fails | Check your role and sign-in state |
