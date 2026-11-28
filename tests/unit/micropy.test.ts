import { describe, it, expect } from 'vitest';
// @ts-expect-error ملف JavaScript
import { transformMicroPython } from '../../src/boards/micropy.js';

describe('تحويل MicroPython', () => {
  it('micro:bit: sleep بالملي ثانية تصير انتظار غير متزامن', () => {
    const py = transformMicroPython('from microbit import *\nwhile True:\n    display.show(Image.HEART)\n    sleep(500)\n', 'microbit');
    expect(py).toContain('await __sleep_ms(500)');
    expect(py).toContain('await display.show(');
  });
  it('Pico: import time تصير utime و sleep_ms مدعومة', () => {
    const py = transformMicroPython('import time\ntime.sleep_ms(20)\ntime.sleep(1)\n', 'pico');
    expect(py).toContain('import utime as time');
    expect(py).toContain('await __sleep_ms(20)');
    expect(py).toContain('await __sleep(1)');
  });
});
