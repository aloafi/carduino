import { describe, it, expect } from 'vitest';
// @ts-expect-error ملف JavaScript
import { lintArduino, transpileArduino, ArduinoRuntime } from '../../src/arduino.js';
// @ts-expect-error ملف JavaScript
import { PROFILES } from '../../src/boards/profiles.js';

const hooks = (extra = {}) => { const log: string[] = []; return { log, h: { onPins() {}, readPin: () => ({ v: 0, floating: false }), serial: (t: string) => log.push(t), onError: (e: unknown) => log.push('ERR ' + JSON.stringify(e)), onState() {}, ...extra } }; };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('مترجم أردوينو', () => {
  it('يكتشف الفاصلة المنقوطة الناقصة برقم السطر', () => {
    const errs = lintArduino('void setup() {\n  pinMode(13, OUTPUT)\n}\nvoid loop() {}');
    expect(errs.length).toBeGreaterThan(0);
    expect(errs[0].line).toBe(2);
  });
  it('يحوّل كائنات Servo و LiquidCrystal_I2C', () => {
    const { js } = transpileArduino('Servo s;\nLiquidCrystal_I2C lcd(0x27, 16, 2);\nvoid setup(){ s.attach(9); }\nvoid loop(){}');
    expect(js).toContain('new Servo()');
    expect(js).toContain('new LiquidCrystal_I2C(0x27, 16, 2)');
  });
  it('Blink يقلب المنفذ 13', async () => {
    const { h } = hooks(); const rt = new ArduinoRuntime(h);
    await rt.start('void setup(){ pinMode(13, OUTPUT); }\nvoid loop(){ digitalWrite(13, HIGH); delay(30); digitalWrite(13, LOW); delay(30); }');
    const seen = new Set<number>();
    for (let i = 0; i < 12; i++) { seen.add(rt.pins[13].value); await wait(10); }
    rt.stop();
    expect(seen).toEqual(new Set([0, 1]));
  });
  it('Serial.println يوصل للشاشة', async () => {
    const { h, log } = hooks(); const rt = new ArduinoRuntime(h);
    await rt.start('void setup(){ Serial.begin(9600); Serial.println("مرحبا"); }\nvoid loop(){ delay(1000); }');
    await wait(40); rt.stop();
    expect(log.join('')).toContain('مرحبا');
  });
  it('ESP32: المنفذ 34 إدخال فقط', async () => {
    const { h, log } = hooks(); const rt = new ArduinoRuntime(h, PROFILES.esp32);
    await rt.start('void setup(){ pinMode(34, OUTPUT); }\nvoid loop(){}');
    await wait(30); rt.stop();
    expect(log.join('')).toContain('إدخال فقط');
  });
  it('NodeMCU: الثابت D5 = GPIO14 و analogRead(A0) 10-bit', async () => {
    const { h, log } = hooks({ readPin: () => ({ v: 3.3, floating: false }) }); const rt = new ArduinoRuntime(h, PROFILES.esp8266);
    await rt.start('void setup(){ Serial.begin(115200); Serial.println(D5); Serial.println(analogRead(A0)); }\nvoid loop(){ delay(1000); }');
    await wait(40); rt.stop();
    expect(log.join('')).toMatch(/14\s*\n?\s*1023/);
  });
});
