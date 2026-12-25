/**
 * Parsing da característica Heart Rate Measurement (0x2A37) do perfil padrão
 * Bluetooth Heart Rate (serviço 0x180D). Funciona com qualquer cinta BLE padrão.
 *
 * Byte 0 = flags:
 *  bit 0   formato do valor: 0 = UINT8, 1 = UINT16 (little-endian)
 *  bit 1-2 contato do sensor: bit 2 = suportado, bit 1 = contato detectado
 *  bit 3   Energy Expended presente (UINT16, kJ)
 *  bit 4   intervalos RR presentes (UINT16 cada, em 1/1024 s)
 */

export type SensorContact = 'unsupported' | 'contact' | 'no-contact';

export interface HeartRateMeasurement {
  bpm: number;
  sensorContact: SensorContact;
  energyExpendedKj: number | null;
  rrIntervalsMs: number[];
}

export function parseHeartRateMeasurement(bytes: Uint8Array): HeartRateMeasurement | null {
  const flags = bytes[0];
  if (flags === undefined) return null;
  const isUint16 = (flags & 0x01) !== 0;
  const contactSupported = (flags & 0x04) !== 0;
  const contactDetected = (flags & 0x02) !== 0;
  const hasEnergy = (flags & 0x08) !== 0;
  const hasRr = (flags & 0x10) !== 0;

  const u16 = (i: number) => (bytes[i] ?? 0) | ((bytes[i + 1] ?? 0) << 8);

  let offset = 1;
  let bpm: number;
  if (isUint16) {
    if (bytes.length < 3) return null;
    bpm = u16(offset);
    offset += 2;
  } else {
    if (bytes.length < 2) return null;
    bpm = bytes[offset] ?? 0;
    offset += 1;
  }

  let energyExpendedKj: number | null = null;
  if (hasEnergy && offset + 1 < bytes.length) {
    energyExpendedKj = u16(offset);
    offset += 2;
  }

  const rrIntervalsMs: number[] = [];
  if (hasRr) {
    for (; offset + 1 < bytes.length; offset += 2) {
      rrIntervalsMs.push(Math.round((u16(offset) / 1024) * 1000));
    }
  }

  return {
    bpm,
    sensorContact: contactSupported ? (contactDetected ? 'contact' : 'no-contact') : 'unsupported',
    energyExpendedKj,
    rrIntervalsMs,
  };
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Decodifica base64 (formato em que o react-native-ble-plx entrega os valores). */
export function base64ToBytes(input: string): Uint8Array {
  const clean = input.replace(/[^A-Za-z0-9+/]/g, '');
  const out: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const ch of clean) {
    buffer = (buffer << 6) | B64.indexOf(ch);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((buffer >> bits) & 0xff);
    }
  }
  return Uint8Array.from(out);
}
