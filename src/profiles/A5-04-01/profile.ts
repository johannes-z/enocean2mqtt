import { createTemperatureHumidityProfile } from '../A5-04/temperatureHumidity';

export const a5TemperatureHumidityProfile = createTemperatureHumidityProfile({
  id: 'A5-04-01',
  description: 'Temperature and Humidity Sensor (0...40 degC, 0...100 % RH)',
  temperatureRange: { min: 0, max: 40 },
  decodeTemperature: (db1) => (db1 * 40) / 250,
  requireZeroDb3: true,
});
