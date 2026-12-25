import { base64ToBytes, parseHeartRateMeasurement } from '../engine/heartRateMeasurement';

describe('parseHeartRateMeasurement (0x2A37)', () => {
  it('lê BPM em UINT8', () => {
    expect(parseHeartRateMeasurement(Uint8Array.from([0x00, 72]))).toMatchObject({
      bpm: 72,
      sensorContact: 'unsupported',
      rrIntervalsMs: [],
    });
  });

  it('lê BPM em UINT16 little-endian', () => {
    // 0x012C = 300 (valor alto para garantir que o segundo byte é usado)
    expect(parseHeartRateMeasurement(Uint8Array.from([0x01, 0x2c, 0x01]))?.bpm).toBe(300);
    expect(parseHeartRateMeasurement(Uint8Array.from([0x01, 150, 0x00]))?.bpm).toBe(150);
  });

  it('interpreta o status de contato do sensor', () => {
    expect(parseHeartRateMeasurement(Uint8Array.from([0x06, 80]))?.sensorContact).toBe('contact');
    expect(parseHeartRateMeasurement(Uint8Array.from([0x04, 80]))?.sensorContact).toBe('no-contact');
  });

  it('pula Energy Expended e lê intervalos RR', () => {
    // flags: UINT8 + energia + RR; bpm 60; energia 0x0010; RR 1024 (=1000 ms) e 512 (=500 ms)
    const m = parseHeartRateMeasurement(Uint8Array.from([0x18, 60, 0x10, 0x00, 0x00, 0x04, 0x00, 0x02]));
    expect(m).toEqual({ bpm: 60, sensorContact: 'unsupported', energyExpendedKj: 16, rrIntervalsMs: [1000, 500] });
  });

  it('retorna null para payload incompleto', () => {
    expect(parseHeartRateMeasurement(new Uint8Array())).toBeNull();
    expect(parseHeartRateMeasurement(Uint8Array.from([0x00]))).toBeNull();
    expect(parseHeartRateMeasurement(Uint8Array.from([0x01, 0x50]))).toBeNull();
  });
});

describe('base64ToBytes', () => {
  it('decodifica valores conhecidos', () => {
    const cases: [string, number[]][] = [
      ['AEg=', [0x00, 72]],
      ['ASwB', [0x01, 0x2c, 0x01]],
      ['GDwQAAAEAAI=', [0x18, 60, 0x10, 0x00, 0x00, 0x04, 0x00, 0x02]],
      ['/w==', [255]],
    ];
    for (const [input, bytes] of cases) expect(Array.from(base64ToBytes(input))).toEqual(bytes);
  });
});
