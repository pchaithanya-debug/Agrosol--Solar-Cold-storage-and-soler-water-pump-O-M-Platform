# Sunphora IoT Integration Guide

This guide describes how physical sensors and gateways can feed Sunphora. The same ingestion pipeline is used by the simulator, HTTP clients and MQTT devices.

## 1. Sensor set

### Cold storage

| Sensor type | Unit | Example | Notes |
| --- | --- | --- | --- |
| `TEMPERATURE` | °C | `5.4` | Chamber air temperature |
| `HUMIDITY` | % | `68` | Relative humidity |
| `SOLAR_POWER` | W | `2400` | Instant solar generation |
| `BATTERY` | % | `82` | Battery state of charge |
| `DOOR` | none | `0` or `1` | `1` means open |
| `COOLING` | none | `0` or `1` | `1` means compressor running |

### Water pump

| Sensor type | Unit | Example | Notes |
| --- | --- | --- | --- |
| `SOLAR_POWER` | W | `3100` | Instant solar generation |
| `BATTERY` | % | `64` | Battery state of charge |
| `FLOW` | L/min | `52.4` | Instant flow |
| `MOTOR_TEMP` | °C | `58.1` | Motor winding or casing |
| `PUMP_STATUS` | none | `0` or `1` | `1` means running |
| `ENERGY` | kWh | `124.7` | Cumulative generation or consumption |

Sensors are provisioned automatically with the installation. Readings for an unknown sensor type are dropped; readings for a known type can be stored even if the sensor document has not been created yet, because ingestion upserts sensor state.

## 2. MQTT topic format

```
<prefix>/<installationCode>/sensors/<sensorType>
```

Example:

```
sunphora/CS-2026-AB12CD/sensors/TEMPERATURE
```

Payload:

```json
{
  "value": 5.4,
  "recordedAt": "2026-01-01T10:00:00.000Z",
  "source": "HARDWARE",
  "meta": { "device": "esp32-01", "rssi": -61 }
}
```

The broker subscription is configured with `MQTT_TOPIC_PREFIX`. The installation is resolved by its `code`, so the topic must use the exact code shown in the UI.

## 3. HTTP ingestion

For gateways that cannot use MQTT:

```
POST /api/v1/telemetry/ingest
x-service-key: <SIM_SERVICE_KEY>
content-type: application/json
```

```json
{
  "installationId": "65f...",
  "source": "HARDWARE",
  "readings": [
    { "sensorType": "TEMPERATURE", "value": 5.4, "recordedAt": "2026-01-01T10:00:00.000Z" },
    { "sensorType": "HUMIDITY", "value": 68 },
    { "sensorType": "DOOR", "value": 0 },
    { "sensorType": "COOLING", "value": 1 }
  ]
}
```

Limits and behaviour:

- Maximum 500 readings per request.
- Invalid types and non-finite values are ignored.
- Future timestamps are clamped to server time.
- The service key is intended for trusted gateways. Do not embed it in browser code.
- Admin and owner users can also ingest for installations they can access, without a service key.

## 4. Recommended device behaviour

- Sample every 30 to 60 seconds for temperature, humidity, battery and door.
- Sample flow and motor temperature more frequently, for example every 10 seconds, if the pump is running.
- Batch multiple sensor values into one payload when possible.
- Include a monotonic or UTC timestamp. If the device clock is unreliable, omit the timestamp and let the server assign arrival time.
- Reconnect with exponential backoff.
- Buffer a small number of readings during outages and replay them; the API clamps unreasonable future timestamps but accepts slightly delayed data.
- Report `DOOR` and `COOLING` as clean 0/1 values.
- Do not send secrets in the payload.

## 5. Fault thresholds

Thresholds are stored per installation and can be tuned through installation updates. Defaults:

### Cold storage

| Threshold | Default |
| --- | --- |
| `minTemperature` | 2 °C |
| `maxTemperature` | 8 °C |
| `maxTemperatureRisePerMin` | 0.6 °C/min |
| `minHumidity` | 55 % |
| `maxHumidity` | 85 % |
| `minBattery` | 25 % |
| `maxDoorOpenSeconds` | 300 s |
| `maxSensorSilenceSeconds` | 120 s |

### Water pump

| Threshold | Default |
| --- | --- |
| `minBattery` | 20 % |
| `minFlowLpm` | 40 % of rated flow when unset |
| `maxMotorTempC` | 85 °C |
| `maxContinuousRunHours` | 10 h |
| `maxSensorSilenceSeconds` | 120 s |

Rules can be enabled or disabled, severity can be changed, durations can be tuned and auto-maintenance can be toggled in the admin fault rules screen.

## 6. Silence detection

The API runs a silence job every 60 seconds. If no reading has arrived for an installation within its `maxSensorSilenceSeconds`, it:

1. Marks sensors offline.
2. Creates a sensor-offline alert.
3. Sets the installation status to `OFFLINE`.

When telemetry resumes, sensors are marked online, the offline alert resolves and the status is recomputed.

## 7. Water accounting

For water pumps, ingestion uses consecutive flow readings to estimate volume:

```
litres = flow_lpm * elapsed_minutes
hours  = elapsed_minutes / 60 when pumping
```

Elapsed time is capped at 10 minutes to avoid huge jumps after an outage. Cumulative totals are displayed on the installation and used by water analytics. Send `FLOW` and `PUMP_STATUS` together for the most accurate accounting.

## 8. Security

- Use a random, high-entropy `SIM_SERVICE_KEY` for HTTP gateways.
- Use a private MQTT broker with per-device credentials when possible.
- Restrict broker ACLs so a device can only publish to its own installation topics.
- Use TLS for MQTT and HTTPS for HTTP ingestion.
- Rotate keys if a device is lost.
- Treat device payloads as untrusted input. The API validates types and clamps timestamps, but never executes device content.

## 9. Testing a device without hardware

Use `mosquitto_pub`:

```bash
mosquitto_pub -h localhost -t "sunphora/CS-2026-AB12CD/sensors/TEMPERATURE" \
  -m '{"value": 9.5, "source": "HARDWARE"}'
```

Or call the HTTP endpoint:

```powershell
$body = @{
  installationId = "<id>"
  source = "HARDWARE"
  readings = @(@{ sensorType = "TEMPERATURE"; value = 9.5 })
} | ConvertTo-Json -Depth 4

Invoke-RestMethod -Method Post -Uri "http://localhost:4000/api/v1/telemetry/ingest" `
  -Headers @{ "x-service-key" = "<SIM_SERVICE_KEY>" } `
  -ContentType "application/json" -Body $body
```

Then check the alert feed and the installation status.

## 10. Labelling

Hardware readings carry `source: "HARDWARE"`. Simulated readings carry `source: "SIMULATED"` and `simulated: true`. The frontend must display this distinction so demonstrations are never mistaken for real equipment data.
