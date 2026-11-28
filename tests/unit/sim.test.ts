import { describe, it, expect } from 'vitest';
// @ts-expect-error ملف JavaScript
import { simulate } from '../../src/sim.js';

const net = (t: string) => t;
describe('محاكي الدوائر', () => {
  it('LED أحمر + 470Ω على 9V ≈ 14.7mA (قانون أوم)', () => {
    const comps = [
      { id: 'R1', type: 'resistor', t: ['bat:+', 'a'], props: { ohms: 470 } },
      { id: 'LED1', type: 'led', t: ['a', 'bat:-'], props: { color: 'red' } },
    ];
    const r = simulate(comps, net, [{ id: 'bat', p: 'bat:+', n: 'bat:-', v: 9, r: 1.5, kind: 'battery', label: 'bat', limit: 1.2 }]);
    const i = Math.abs(r.comp.LED1.i);
    expect(i).toBeGreaterThan(0.013);
    expect(i).toBeLessThan(0.016);
    expect(r.comp.LED1.active).toBe(true);
  });
  it('LED مقلوب ما يمر فيه تيار', () => {
    const comps = [
      { id: 'R1', type: 'resistor', t: ['bat:+', 'a'], props: { ohms: 470 } },
      { id: 'LED1', type: 'led', t: ['bat:-', 'a'], props: { color: 'red' } },
    ];
    const r = simulate(comps, net, [{ id: 'bat', p: 'bat:+', n: 'bat:-', v: 9, r: 1.5, kind: 'battery', label: 'bat', limit: 1.2 }]);
    expect(Math.abs(r.comp.LED1.i)).toBeLessThan(1e-5);
  });
  it('مقسّم جهد 10k/10k يعطي النصف', () => {
    const comps = [
      { id: 'R1', type: 'resistor', t: ['bat:+', 'm'], props: { ohms: 10000 } },
      { id: 'R2', type: 'resistor', t: ['m', 'bat:-'], props: { ohms: 10000 } },
    ];
    const r = simulate(comps, net, [{ id: 'bat', p: 'bat:+', n: 'bat:-', v: 5, r: 0.01, kind: 'battery', label: 'bat', limit: 1 }]);
    const vm = r.V.get('m') - r.V.get('bat:-');
    expect(vm).toBeCloseTo(2.5, 2);
  });
});
