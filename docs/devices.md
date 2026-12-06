# Devices

This guide describes how each supported EnOcean Equipment Profile (EEP) behaves in EnOcean2MQTT: its configuration, state, commands, MQTT topics, and Home Assistant entities. For the underlying telegram formats, see the per-EEP reference documents in this folder.

## Device configuration

Each paired device is stored in `DATA_DIR/configuration.yaml` under its `sourceId`. Device entries contain the friendly `name` and protocol configuration. Availability, last-seen time, and reported or desired state are runtime values persisted in `DATA_DIR/state.db`, not YAML. For a `D2-50-00` vent, configure the `capabilities` array with IDs from the protocol matrix, for example:

```yaml
devices:
  ffe76681:
    targetId: '0a000003'
    name: Living Room vent
    profileId: D2-50-00
    capabilities:
      - off
      - level1
      - level2
      - level3
      - automatic
      - supplyOnly
      - exhaustOnly
```

Omit `level4` or `automaticOnDemand` when the device does not support them. Home Assistant discovery, web controls, command validation, and percentage-to-speed mapping all use this list. Runtime state is stored in SQLite and is independent of the user-editable YAML configuration.

The configuration key (`sourceId` in the API) is the stable application/MQTT identity;
`targetId` is the physical device address. For legacy transmitting devices the key also
supplies the transmit address unless `transmitId` overrides it. Receive-only profiles
automatically use `transmitId: null` and never reserve a USB 300 channel. Newly discovered
receive-only devices use their physical address as their configuration key. Existing
devices keep their key and MQTT/Home Assistant identities while their old channel becomes
available for reuse. If that channel is reused, the new device can have a separate stable
key and an explicit `transmitId`.

Outgoing commands use the device's `transmitId`, falling back to its legacy `sourceId`
when omitted. `transmitId: null` means no transmit channel. MQTT fan speed commands use the integer
range advertised by discovery (for example, 0 for off and 1 through 4 for four speeds), not a
second 0-100 percentage format. HTTP/UI percentage commands remain normalized percentages.

## D2-50-00 ventilation

Heat-recovery ventilation units such as the AEROline vent are bidirectional. Fan commands use
the six-byte control message (MT=1) to select the direct operating mode, optionally with CO2,
humidity, and air-quality thresholds. Fan reports require a complete 14-byte basic-status
message (MT=2); requests, controls, reserved modes, and truncated telegrams cannot change device
state. Reported operating modes are accepted independently of the configured command
capabilities and clear pending desired state.

Home Assistant discovers these entities under the device:

| Entity                                 | Meaning                                                            |
| -------------------------------------- | ------------------------------------------------------------------ |
| Fan                                    | Power, speed levels, and presets from `capabilities`               |
| Air quality                            | Reported air quality in %                                          |
| Outdoor / supply air temperature       | Reported temperatures in °C                                        |
| Supply / exhaust air flow              | Reported air flow in m³/h                                          |
| Supply / exhaust fan speed             | Reported fan speeds in rpm                                         |
| Filter maintenance                     | Diagnostic binary sensor for the filter maintenance flag           |
| CO2 / humidity / air quality threshold | Writable thresholds, 0..100 %                                      |
| Operation mode control                 | Select for the direct operating mode                               |
| Start timer operation                  | Button starting the unit's timer operation                         |
| Reset thresholds                       | Button clearing all three thresholds without changing the fan mode |

Extended-status telemetry and remote status-request commands are not supported. All received
telegrams remain available in the Packet Listener. These formats follow EEP 2.6.8, D2-50-00
(pages 309-318); short vendor-specific status formats are not accepted. Telegram details:
[D2-50-00](d2-50-00.md).

Home Assistant entities require both the bridge and device to be online. Reassigning a sender
channel clears the old discovery entries before publishing the replacement.

## D5-00-01 contacts

Single Input Contact sensors use the receive-only `D5-00-01` profile with `capabilities: [contact]`
(also the default when omitted). DB0.0 is zero for open and one for closed; reports expose
`reportedState.open` as a boolean. The web UI shows Open/Closed, and Home Assistant discovers an
`opening` binary sensor. MQTT publishes `ON` for open and `OFF` for closed on
`<base_topic>/binary_sensor/<sourceId>/state`, including when Home Assistant is disabled.
No state is published until the first data telegram arrives. Commands are not supported.

## F6-02-01 rocker switches

Two-rocker switches using Application Style 1 use the receive-only `F6-02-01` profile with
`capabilities: [rocker]` (also the default when omitted). The RPS status byte distinguishes
N-messages from U-messages. N-messages expose `messageType: "N"`, the boolean `pressed`, and
one or two `buttons` in action order: `AI`, `A0`, `BI`, or `B0`. The second action is included
only when SA is set. U-messages expose `messageType: "U"`, `pressed`, and `buttonCount: 0`
or `"3_or_4"`; they do not identify individual buttons. A normal release is a U-message with
`pressed: false` and `buttonCount: 0`. Malformed payloads and missing or invalid RPS status
cannot update state. Commands are not supported.

Decoded fields are available in the web UI's reported state. MQTT publishes JSON on
`<base_topic>/binary_sensor/<sourceId>/state`, for example:

```json
{ "messageType": "N", "pressed": true, "buttons": ["AI", "BI"], "state": "ON" }
```

The aggregate `state` field is `ON` while pressed and `OFF` when released. Home Assistant
discovers four momentary binary sensors, AI, A0, BI, and B0, sharing this JSON topic.
Only identified pressed buttons turn On; release or unidentified U-messages leave all four
Off. The initial payload is `{"state":"OFF"}` and server startup clears saved button
presses. MQTT reconnects preserve live state. MQTT works independently of Home Assistant.

## A5-04-01 and A5-04-02 temperature and humidity sensors

Receive-only temperature and humidity sensors use `A5-04-01` (0 to 40 °C) or `A5-04-02`
(-20 to 60 °C), both with 0 to 100 % relative humidity and `capabilities: [temperature, humidity]`.
Reports expose `reportedState.temperature`, `reportedState.humidity`, and the T-Sensor bit
`db0_1` (`true` when the temperature sensor is available). Only data telegrams update state;
teach-in telegrams, reserved raw values, and malformed payloads are ignored. Commands are not
supported.

To pair, press the sensor's learn button. Its 4BS teach-in telegram, which carries the EEP, adds
the sender under **Discovered devices**; add it from there. Ordinary measurement telegrams do not
create a candidate, and no teach-in response is sent.

MQTT publishes JSON on `<base_topic>/sensor/<sourceId>/state`. Home Assistant discovers a
Temperature sensor, a Humidity sensor, and a diagnostic T-Sensor binary sensor.

Telegram details: [A5-04-01](A5-04-01.md), [A5-04-02](A5-04-02.md).

## A5-20-06 heating actuators (Micropelt MVA005)

The Micropelt MVA005 is supported using the field definitions in
[A5-20-06](A5-20-06.md). Support includes both control modes, status and
diagnostic decoding, cyclic replies, and manual 4BS variation 3 teach-in.
Remote commissioning (ReMan/ReCom), security-code changes, and link-table editing
are not implemented.

To pair, select an unused sender channel on the Pairing page, then hold the MVA005
wheel at either end stop until the first green flash after about five seconds.
The next action depends on the device revision:

- **REV1.5 (July 2020 manual):** turn to the **opposite end stop and immediately
  release**. Releasing alone does not complete the documented gesture. See
  [section 6.1](https://www.manualslib.de/manual/1106929/Micropelt-Mva005-Rev1-5-Enocean.html?page=11#manual).
- **March 2019 manual:** release at the first green flash, as shown in its
  [teach-in flowchart](https://www.manualslib.com/manual/1603033/Micropelt-Itrv-Mva-005.html?page=16#manual).

The first flash is not pairing confirmation: a subsequent green flash confirms
success; three red flashes indicate failure. Do not keep holding for ten seconds,
which is part of the manual reset sequence.
The server identifies `A5-20-06` and the manufacturer from the 4BS query
and automatically sends the variation 3 acknowledgement from the selected channel.
For Micropelt manufacturer `0049`, `80 30 49 80` is answered with `80 30 49 F0`,
not a UTE response. Mount the actuator and trigger its reference run as described
in the device manual. A failed radio write does not create a paired device. The
time-critical acknowledgement precedes pairing persistence; if persistence fails,
repeat pairing after resolving the storage error.

Commands update persistent desired state and are transmitted when the actuator
next reports, not immediately while it sleeps. Apply saves these settings even
while the transceiver is disconnected; they survive page reloads and server restarts.
The control form distinguishes unsaved edits, a successful save for delivery on
the next device telegram, and validation or storage errors. A save confirmation
does not mean the actuator has received the command. Devices requiring immediate
transmission still require a connected transport.
Every valid report receives a reply
from its assigned channel. Reported valve position and requested setpoint remain
separate. A reference-run request is cleared after a successful transport write;
this is not confirmation of physical execution. A failed write retains the request.
Without prior desired settings, the first reply preserves the reported absolute
setpoint or valve position where available, otherwise it uses 21 C. Later local
wheel adjustments are reported but do not override an explicit controller setpoint.

Device details expose control settings and reference-run. HTTP commands use
`POST /api/devices/<sourceId>/command`; MQTT JSON commands use
`<baseTopic>/climate/<sourceId>/command`. For example:

```json
{
  "mode": "temperature",
  "setpoint": 21.5,
  "roomTemperature": null,
  "communicationInterval": 0,
  "temperatureSensor": "ambient",
  "summerMode": false,
  "standby": false
}
```

- `mode`: `temperature` (0..40 C, 0.5 C steps) or `valvePosition` (0..100%, integer).
  Changing mode requires an explicit `setpoint`.
- `roomTemperature`: external measurement in 0.25 C steps, or `null` for the
  internal sensor. Zero cannot represent an external temperature in temperature mode.
- `communicationInterval`: `0` (automatic), `2`, `5`, `10`, `20`, `30`, `60`, or
  `120` minutes. Firmware `MVA005_V5.26.a.7` does not support 120 minutes.
- `temperatureSensor`: `ambient` or `flow`; requests the corresponding reading.
- `summerMode`: eight-hour communication interval. `standby` requires local wake-up.
- `referenceRun`: `true` queues a one-shot reference run.

MQTT additionally accepts numeric temperatures at `.../temperature/set` and
`heat`/`off` at `.../mode/set`. Off requests a closed valve, not hardware standby;
heat restores the last temperature-control setpoint (21 C if none was saved).
The persisted `temperatureSetpoint` retains that value while `setpoint` represents
a valve percentage. Selecting heat or a temperature through MQTT clears summer
mode and standby. The climate entity shows off during direct valve control: the
internal temperature controller is inactive, even if the valve is open.

The persisted `valveSetpoint` likewise retains the last direct valve target when
switching to heat. The `Valve target` number stays visible in heat mode, but is
inactive until a new valve command selects direct control. Before any valve
target is known, it remains unknown rather than assuming a measured position.
An explicit climate off command sets the valve target to 0%; a subsequent
`Valve target` command overrides that request and can open the valve even while
the climate entity still displays off. Climate off is not a global lockout.
Only the latest selected control mode and its setpoint are transmitted on wake;
the remembered target for the other mode is not transmitted.

Home Assistant discovers the following entities under the same device:

| Entity                   | Meaning                                                                               |
| ------------------------ | ------------------------------------------------------------------------------------- |
| Climate                  | Internal temperature control, target 0..40 C in 0.5 C steps                           |
| Valve target             | Direct valve control, 0..100%; a command selects valve mode and clears summer/standby |
| Valve position           | Actual reported valve opening, independent of the requested target                    |
| Ambient temperature      | Reported room-side temperature, also used by the climate entity                       |
| Flow temperature         | Reported heating-flow temperature, never treated as room temperature                  |
| Local temperature offset | Reported relative wheel adjustment in K, not an absolute target or writable setting   |
| Energy storage low       | Binary low-energy indication, equivalent to the ETS low-battery object                |
| Summer mode              | Switch for the desired summer-mode setting                                            |

This separates the functions often exposed as ETS objects (valve percentage,
actual temperature, low battery, relative setpoint, summer mode). ETS group
addresses are not MQTT identifiers; no KNX routing is implemented here.
Only the requested ambient or flow sensor is present in each telegram. The
other temperature entity is unknown. In absolute local-offset mode the relative
offset entity is also unknown; `localOffset` and `localOffsetMode` remain in the
JSON attributes.

JSON state at `.../state` includes diagnostics, desired settings,
`currentTemperature`, `flowTemperature`, `targetTemperature`, `valvePosition`,
and `requestedValvePosition`. The remembered temperature target is published
even before the first status report and in valve mode so HA can offer temperature
control. It is not an acknowledgement from the actuator. Measurements remain
`null` until reported. After teach-in the MVA005 stays in mounting position;
activate it locally with a brief end-stop turn and release, as described in the
manual, to start its reference run and periodic reports. A queued MQTT reference
run cannot wake an inactive actuator.

If all reported sensors remain unknown and no normal A5 telegram arrives after
teach-in, first verify local activation, not the HA target values. On a mounted
MVA005 REV1.5, turn the wheel briefly to either end stop and immediately release
(do not hold for the five-second teach-in gesture). Section 6.1 of the
[REV1.5 manual](https://www.manualslib.de/manual/1106929/Micropelt-Mva005-Rev1-5-Enocean.html?page=11#manual)
describes a reference run, one green flash for success or three red flashes for
failure, and two-minute radio intervals during the first 30 minutes. An
unmounted actuator returns to mounting position. If activation fails or RX is
still absent, inspect the current installation's logs; changing desired settings
cannot create sensor readings or confirm physical execution.

Reserved readings and sensor faults produce `null` readings rather than misleading
temperatures; `temperatureError` distinguishes the explicit sensor-error code.
MQTT remains usable with Home Assistant disabled.
