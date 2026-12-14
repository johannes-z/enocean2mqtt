# EnOcean2MQTT

> [!NOTE]
> This project was developed with AI coding assistants under human direction. Every change was reviewed and tested by the maintainer before release. It still comes without warranty; see [License](#license).

EnOcean2MQTT bridges EnOcean devices to MQTT, much like Zigbee2MQTT does for Zigbee. It connects to an
EnOcean transceiver such as the EnOcean USB 300, pairs devices through a web UI, decodes and encodes
their telegrams, and exposes them over MQTT with optional Home Assistant discovery.

![EnOcean2MQTT devices page](docs/images/devices.png)

## Features

- **Web UI** to manage devices, pair new ones, inspect traffic, and change settings.
- **Pairing** through Universal Teach-In (UTE), 4BS teach-in, and passive discovery of
  receive-only sensors and switches.
- **MQTT** state publishing and commands, usable with or without Home Assistant.
- **Home Assistant MQTT discovery** with per-device entities, plus bridge controls to permit
  joining and restart.
- **Packet Listener** that shows every received and transmitted telegram, including ones it
  cannot decode.
- **Local or remote transceivers**: a USB/serial dongle, or a serial bridge over TCP such as `ser2net`.
- **Portable configuration** in a single `configuration.yaml`, with credentials kept in `secrets.yaml`.

## Supported devices

| EEP        | Device type                                    | Direction     | Example                    |
| ---------- | ---------------------------------------------- | ------------- | -------------------------- |
| `D2-50-00` | Heat-recovery ventilation                      | Bidirectional | AEROline vent              |
| `A5-20-06` | Heating valve actuator                         | Bidirectional | Micropelt MVA005           |
| `A5-04-01` | Temperature and humidity sensor (0 to 40 °C)   | Receive only  |                            |
| `A5-04-02` | Temperature and humidity sensor (-20 to 60 °C) | Receive only  |                            |
| `D5-00-01` | Single input contact                           | Receive only  | Door and window contacts   |
| `F6-02-01` | Two-rocker switch                              | Receive only  | PTM200-based wall switches |

See [docs/devices.md](docs/devices.md) for each profile's state, commands, MQTT topics, and Home
Assistant entities.

## Requirements

- An EnOcean transceiver speaking ESP3, such as the EnOcean USB 300, connected locally or exposed
  over TCP (for example with `ser2net`).
- An MQTT broker, if you want MQTT or Home Assistant integration. The web UI works without one.

## Installation

The web UI listens on port `3000`. It has no built-in authentication: keep it on a trusted network
or put it behind an authenticated reverse proxy (see [Security](#security)).

### Docker

Build the image from a clone of this repository:

```sh
git clone https://github.com/johannes-z/enocean2mqtt.git
cd enocean2mqtt
docker build -t enocean2mqtt .
```

Run it with a persistent volume for configuration and state. For a USB transceiver, pass the device
into the container and point `TRANSPORT_PATH` at it:

```sh
docker run -d --name enocean2mqtt --restart unless-stopped \
  -p 3000:3000 \
  -v enocean2mqtt-data:/data \
  --device /dev/ttyUSB0 \
  -e TRANSPORT_PATH=/dev/ttyUSB0 \
  enocean2mqtt
```

For a transceiver behind a TCP serial bridge, omit `--device` and use
`-e TRANSPORT_PATH=tcp://192.168.1.10:2000` instead.

With Docker Compose, save this as `compose.yaml` in the repository root and run
`docker compose up -d --build`:

```yaml
services:
  enocean2mqtt:
    build: .
    restart: unless-stopped
    ports:
      - '3000:3000'
    volumes:
      - enocean2mqtt-data:/data
    devices:
      - /dev/ttyUSB0:/dev/ttyUSB0
    environment:
      TRANSPORT_PATH: /dev/ttyUSB0

volumes:
  enocean2mqtt-data:
```

Open `http://<host>:3000`. To update, run `git pull`, rebuild the image, and recreate the container;
the `enocean2mqtt-data` volume keeps your devices and settings.

### Bare metal (Linux with systemd)

Each release provides standalone binaries that need no runtime: `enocean2mqtt-linux-x64` and
`enocean2mqtt-linux-arm64` (for example a Raspberry Pi running a 64-bit OS).

1. Install the binary:

   ```sh
   sudo curl -fL -o /usr/local/bin/enocean2mqtt \
     https://github.com/johannes-z/enocean2mqtt/releases/latest/download/enocean2mqtt-linux-x64
   sudo chmod +x /usr/local/bin/enocean2mqtt
   ```

2. Create `/etc/systemd/system/enocean2mqtt.service`:

   ```ini
   [Unit]
   Description=EnOcean2MQTT
   Wants=network-online.target
   After=network-online.target

   [Service]
   ExecStart=/usr/local/bin/enocean2mqtt
   Environment=HOST=0.0.0.0
   Environment=PORT=3000
   Environment=DATA_DIR=/var/lib/enocean2mqtt
   Environment=TRANSPORT_PATH=/dev/ttyUSB0
   DynamicUser=yes
   StateDirectory=enocean2mqtt
   SupplementaryGroups=dialout
   Restart=on-failure

   [Install]
   WantedBy=multi-user.target
   ```

   `DynamicUser` runs the service as an unprivileged user, and `StateDirectory` provides the
   writable `/var/lib/enocean2mqtt` for configuration and state. `DATA_DIR` is required for the standalone
   binaries. The serial group is `dialout` on Debian, Ubuntu, and Raspberry Pi OS, and `uucp` on
   Arch Linux; check yours with `ls -l /dev/ttyUSB0`. For a TCP bridge, set
   `TRANSPORT_PATH=tcp://<host>:<port>` and drop `SupplementaryGroups`.

3. Start the service and follow its log:

   ```sh
   sudo systemctl daemon-reload
   sudo systemctl enable --now enocean2mqtt
   journalctl -u enocean2mqtt -f
   ```

To update, download the new binary to the same path and run `sudo systemctl restart enocean2mqtt`.

Binaries for macOS (`enocean2mqtt-darwin-x64`, `enocean2mqtt-darwin-arm64`) and Windows
(`enocean2mqtt-windows-x64.exe`) run the same way with `DATA_DIR` set to a writable directory. The
Windows binary supports TCP transports only.

### Home Assistant add-on

The repository contains a local Home Assistant add-on. Build it with [Bun](https://bun.com):

```sh
bun install
bun run build:addon
```

Copy the contents of `dist/addon` into a new folder under the `/addons` share of your Home
Assistant installation, then install **EnOcean2MQTT** from **Settings → Add-ons → Add-on Store →
Local add-ons** (choose **Check for updates** in the store menu if it does not appear yet). Set the
transport type and path in the add-on options. If the Mosquitto broker add-on is installed, the
add-on connects to it automatically; otherwise configure MQTT in the web UI on port `3000`.

## Configuration

Settings come from three sources, in this order of precedence:

1. `configuration.yaml` in the data directory, which the web UI writes when you save settings.
2. Environment variables, used until a setting is saved in the web UI.
3. Built-in defaults.

### Environment variables

| Variable                           | Default         | Description                                                         |
| ---------------------------------- | --------------- | ------------------------------------------------------------------- |
| `HOST`                             | `127.0.0.1`     | HTTP bind address; the Docker image uses `0.0.0.0`.                 |
| `PORT`                             | `3000`          | HTTP port.                                                          |
| `DATA_DIR`                         |                 | Directory for `configuration.yaml`, `secrets.yaml`, and `state.db`. |
| `TRANSPORT_PATH`                   |                 | Serial device path or `tcp://host:port`.                            |
| `TRANSPORT_TYPE`                   | from path       | `none`, `serial`, or `tcp`; inferred from `TRANSPORT_PATH`.         |
| `BAUD_RATE`                        | `57600`         | Serial baud rate.                                                   |
| `RTSCTS`                           | `false`         | Serial hardware flow control.                                       |
| `START_ID`                         | base ID + 1     | First sender ID for automatic channel allocation.                   |
| `MQTT_URL`                         |                 | Broker URL, for example `mqtt://broker:1883`.                       |
| `MQTT_HOST`                        |                 | Broker host, as an alternative to `MQTT_URL`.                       |
| `MQTT_PORT`                        | `1883`          | Broker port when `MQTT_HOST` is used.                               |
| `MQTT_TLS`                         | `false`         | Connect with TLS (`mqtts`).                                         |
| `MQTT_USERNAME`, `MQTT_PASSWORD`   |                 | Broker credentials.                                                 |
| `MQTT_BASE_TOPIC`                  | `eep`           | Prefix for all state and command topics.                            |
| `MQTT_CLIENT_ID`                   |                 | MQTT client identifier.                                             |
| `MQTT_KEEPALIVE`                   | `60`            | Keepalive interval in seconds.                                      |
| `MQTT_VERSION`                     | `4`             | MQTT protocol version (`3`, `4`, or `5`).                           |
| `MQTT_CA`, `MQTT_CERT`, `MQTT_KEY` |                 | TLS material as file paths or inline PEM.                           |
| `MQTT_REJECT_UNAUTHORIZED`         | `true`          | Verify the broker certificate.                                      |
| `HA_ENABLED`                       | `true`          | Publish Home Assistant discovery.                                   |
| `HA_DISCOVERY_TOPIC`               | `homeassistant` | Home Assistant discovery prefix.                                    |
| `HA_STATUS_TOPIC`                  | `eep/status`    | Bridge availability topic.                                          |

### configuration.yaml

All settings can be managed in the web UI. The file is portable: copy `configuration.yaml` and
`secrets.yaml` to move an installation. Runtime state such as last-seen times and reported values
lives in `state.db` and is not needed for a move.

```yaml
version: 1
mqtt:
  url: mqtt://broker.local:1883
  baseTopic: eep
  username: !secret mqtt_username
  password: !secret mqtt_password
transport:
  type: serial
  path: /dev/ttyUSB0
homeassistant:
  enabled: true
  discoveryTopic: homeassistant
devices:
  ffe76681:
    name: Living Room vent
    profileId: D2-50-00
    targetId: '0a000003'
    capabilities:
      - off
      - level1
      - level2
      - level3
      - automatic
      - supplyOnly
      - exhaustOnly
```

MQTT credentials saved in the web UI are written to `secrets.yaml` next to `configuration.yaml` and
referenced with `!secret` tags:

```yaml
mqtt_username: my-user
mqtt_password: my-password
```

TLS file paths are resolved from the server's working directory, so prefer absolute paths.

### Transceiver connection

An unavailable transceiver does not stop the server. Lost connections retry in the background with
exponential backoff from one to thirty seconds, and the web UI shows the connection state. The
transport settings page shows the dongle's base ID and firmware information. Changing transport settings replaces the connection; if the new connection fails, the
previous one stays active.

## Usage

The web UI has four areas:

- **Devices**: search, control, rename, and remove paired devices, and inspect their state.
- **Pairing**: pair a device on a free sender channel, and add discovered receive-only devices.
  See [docs/pairing.md](docs/pairing.md).
- **Packet Listener**: inspect received (RX) and transmitted (TX) telegrams.
- **Settings**: transport and dongle, MQTT, and Home Assistant.

### MQTT

Each device publishes under `<base_topic>/<component>/<sourceId>/`, where `component` is the Home
Assistant entity type, such as `fan`, `climate`, `sensor`, or `binary_sensor`:

| Topic                 | Content                                           |
| --------------------- | ------------------------------------------------- |
| `.../state`           | Current state as JSON, or `ON`/`OFF` for contacts |
| `.../availability`    | `online` or `offline`                             |
| `.../command`         | Commands for writable devices                     |
| `<base_topic>/status` | Bridge availability                               |

With Home Assistant discovery enabled, devices appear automatically. The bridge device also provides
a **Permit join** switch and a **Restart** button.

## Security

The HTTP API and web UI have no authentication. To expose them beyond a trusted network, use a
reverse proxy with authentication. The proxy must forward WebSocket upgrades on `/api/events` and
preserve the original `Host` header and scheme.

## Development

See [docs/development.md](docs/development.md).

## License

[MIT](LICENSE)
