import type { MqttClientLike } from '../../mqtt';

export const publishOptions = { qos: 1 as const, retain: true };
const subscribeOptions = { qos: 1 as const };
const acknowledgementTimeoutMs = 5000;

function acknowledged(
  client: MqttClientLike,
  operation: string,
  send: (callback: (error?: Error) => void) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (client.connected === false) return reject(new Error('MQTT is disconnected'));
    const timer = setTimeout(
      () => reject(new Error(`MQTT ${operation} acknowledgement timed out`)),
      acknowledgementTimeoutMs,
    );
    timer.unref();
    try {
      send((error) => {
        clearTimeout(timer);
        if (error) reject(error);
        else resolve();
      });
    } catch (error) {
      clearTimeout(timer);
      reject(error);
    }
  });
}

export function publish(
  client: MqttClientLike,
  topic: string,
  payload: string,
  options = publishOptions,
): Promise<void> {
  return acknowledged(client, 'publish', (callback) =>
    client.publish(topic, payload, options, callback),
  );
}

export function subscribe(client: MqttClientLike, topic: string): Promise<void> {
  return acknowledged(client, 'subscribe', (callback) =>
    client.subscribe(topic, subscribeOptions, callback),
  );
}
