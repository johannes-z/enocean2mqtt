// ESP3 uses CRC-8 with polynomial 0x07 and initial value 0.
const crc8Table = Array.from({ length: 256 }, (_, index) => {
  let crc = index;
  for (let bit = 0; bit < 8; bit += 1) crc = crc & 0x80 ? ((crc << 1) ^ 0x07) & 0xff : crc << 1;
  return crc & 0xff;
});

export function getChecksum(payload: ReadonlyArray<number | readonly number[]>): number {
  let crc = 0;
  for (const byte of payload.flat()) crc = crc8Table[(crc ^ byte) & 0xff];
  return crc;
}
