import { createTemperatureHumidityProfile } from '../A5-04/temperatureHumidity';

export const a5TemperatureHumidityExtendedProfile = createTemperatureHumidityProfile({
  id: 'A5-04-02',
  description: 'Temperature and Humidity Sensor (-20...60 degC, 0...100 % RH)',
  temperatureRange: { min: -20, max: 60 },
  decodeTemperature: (db1) => Math.round(((db1 * 80) / 250 - 20) * 100) / 100,
  requireZeroDb3: false,
});
