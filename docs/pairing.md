# Pairing and teach-in

Receive-only F6-02-01 switches and D5-00-01 contacts appear under **Discovered devices**
whenever supported telegrams arrive, including outside pairing mode. Select the EEP and
choose **Add device** to register one explicitly; discovery alone does not pair a device.
No USB 300 sender channel or outgoing telegram is needed. Paired devices are not listed
again. Cancelling channel pairing preserves passive discoveries. The passive list retains
at most 128 senders and expires entries after five minutes without another telegram.

**Dismiss** removes a candidate until its next telegram. **Ignore device** removes it
from discovery and suppresses future candidates from that address, including during channel
pairing. The **Ignored devices** list provides **Allow discovery** to clear an entry;
the device can appear again when its next supported telegram arrives. Ignoring does not
pair or control the device, and raw packets remain visible in the Packet Listener.

Ignored physical sender addresses are stored in the portable `configuration.yaml` and
survive restarts, for example:

```yaml
ignoredDevices:
  - '05010203'
```

For devices requiring outgoing communication, pairing starts with `Pair` on a specific sender-channel row. There is no global
permit-join control in the web UI; `Cancel pairing` is available while a session is active.
When MQTT/Home Assistant is enabled, the integration exposes the discovered `Permit join`
switch with the `mdi:access-point-network` icon. The bridge also exposes a
`Restart` button with the `mdi:restart` icon. Both controls are attached to the bridge device.

`Restart` gracefully closes and reinitializes the application in the same process, reloading
configuration and persisted device state. HTTP/WebSocket and MQTT connections are briefly
interrupted and then reconnect. No external process supervisor is required. `SIGINT` and
`SIGTERM` still shut down the server without restarting it.

Automatic joining uses the EEP Universal Teach-In (UTE) D4 telegram format. The server accepts
valid UTE teach-in queries for profiles present in its profile registry. Queries that expect a
response are accepted and persisted automatically during permit-join before a positive reply
is sent. Replies preserve the query's direction and echo its channel, manufacturer, and EEP.
They are not sent after the 500 ms response deadline; slow storage or failed transmission may
require repeating teach-in. Queries that request no response are never answered.
Unsupported EEPs receive `EEP not supported` when a response is requested. Teach-out,
unspecified teach-in/deletion, malformed, and reserved requests are not paired. Re-teaching
a known sender with a conflicting EEP is rejected without changing its existing profile.

D5-00-01 sensors are discovered from ordinary contact reports or their 1BS learn button.
Telegram DB0.3 is zero for teach-in and one for data. The sender appears as a candidate
without an EEP, independently of channel pairing. Select
`D5-00-01` and add the device explicitly: a 1BS learn telegram contains neither an EEP nor a
manufacturer ID (EEP 2.6.8, appendix 3.2). No teach-in response is sent, and no manufacturer or
channel metadata is inferred. Learn telegrams never update contact state.

For F6-02-01 switches such as PTM200, press a rocker. RPS switches do not
send a dedicated teach-in telegram: a valid ordinary RPS telegram creates a passive candidate
without starting pairing. Select `F6-02-01` explicitly and add the device, since the telegram
does not identify its EEP. No UTE response is sent and no manufacturer or channel metadata
is inferred. Alternatively, configure the sender ID as `targetId` with `profileId: F6-02-01`
in the device configuration. Subsequent press and release telegrams update device state.

For receiver-driven devices such as the AEROline vent, activate its local learn mode, then select
a free sender channel on the Pairing page and choose `Pair` in its row while the receiver's learning
window is open. Alternatively, use the Home Assistant permit-join switch.
The server broadcasts a D4 UTE query using the first free sender ID at or above `startId`; an
explicit channel selection takes precedence. A response must be addressed to that sender ID,
echo the outstanding query, and arrive within 700 ms. Because its EEP and manufacturer describe
the requester rather than the responding device, select the responding device's EEP explicitly
on the Pairing page before adding it; echoed manufacturer/channel data is not stored as device
metadata. Incoming supported queries on a selected channel can be accepted automatically.
Untargeted no-response queries remain candidates for manual acceptance. Pairing expires
after sixty seconds. Stopping or expiring a session clears pending channel-pairing candidates and channel targeting;
a failed transmission closes the session. A persistence operation already in progress may still
complete after cancellation, but it cannot send a late reply or close a newer session.
The USB 300 base ID is
read from the transport and shown read-only in Transport & dongle settings. It is not used as the last-used
allocation cursor and is not persisted in `configuration.yaml`.

Candidate sender IDs are reserved before acknowledgement and retained through acceptance, including
when several devices are discovered together. Configure `START_ID` or select an available channel
appropriate for the transceiver. Without an explicit start ID, allocation starts at the dongle's
base ID plus one when available, otherwise at one; it is never inferred from an existing device.
