// ومضة — المهمات الموجّهة وأمثلة الكود لكل لوحة (بلغتها: C++ أو MicroPython أو Python)

// منافذ مقترحة لكل لوحة
export const PINS = {
  uno: { led: 'D9', pot: 'A0', vcc: '5V', in1: 'D7', in2: 'D8', ena: 'D5', btn: 'D2', servo: 'D6', trig: 'D10', echo: 'D11', buzz: 'D3' },
  nano: { led: 'D9', pot: 'A0', vcc: '5V', in1: 'D7', in2: 'D8', ena: 'D5', btn: 'D2', servo: 'D6', trig: 'D10', echo: 'D11', buzz: 'D3' },
  mega: { led: 'D9', pot: 'A0', vcc: '5V', in1: 'D7', in2: 'D8', ena: 'D5', btn: 'D2', servo: 'D6', trig: 'D10', echo: 'D11', buzz: 'D3' },
  esp32: { led: 'D23', pot: 'D34', vcc: '3V3', in1: 'D26', in2: 'D27', ena: 'D25', btn: 'D4', servo: 'D18', trig: 'D5', echo: 'D19', buzz: 'D15', v5: 'VIN' },
  esp8266: { led: 'D5', pot: 'A0', vcc: '3V3', in1: 'D1', in2: 'D2', ena: 'D6', btn: 'D7', servo: 'D6', trig: 'D5', echo: 'D7', buzz: 'D8', v5: 'Vin' },
  pico: { led: 'GP15', pot: 'GP26', vcc: '3V3', in1: 'GP16', in2: 'GP17', ena: 'GP18', btn: 'GP14', servo: 'GP13', trig: 'GP10', echo: 'GP11', buzz: 'GP12', v5: 'VBUS' },
  microbit: { led: 'P0', pot: 'P1', vcc: '3V', in1: 'P0', in2: 'P1', ena: 'P2', btn: 'P2', servo: 'P2', buzz: 'P0' },
  pi4: { led: 'GPIO17', pir: 'GPIO4', vcc: '5V', in1: 'GPIO23', in2: 'GPIO24', ena: 'GPIO18', btn: 'GPIO27', servo: 'GPIO12', trig: 'GPIO5', echo: 'GPIO6', buzz: 'GPIO22' },
};
const num = (b, name) => {
  if (b.id === 'esp8266') return name; // D5 / A0 ثوابت موجودة
  if (b.family === 'avr') return name.startsWith('A') ? name : name.replace('D', '');
  if (b.id === 'esp32') return name.replace('D', '');
  return name.replace(/\D/g, '');
};

// ———————————————————————————— الكود
const ARD = {
  blink: (b, P) => `// المهمة 1: وميض LED على المنفذ ${P.led}
const int ledPin = ${num(b, P.led)};

void setup() {
  pinMode(ledPin, OUTPUT);
}

void loop() {
  digitalWrite(ledPin, HIGH);   // شغّل الضوء
  delay(500);
  digitalWrite(ledPin, LOW);    // طفّه
  delay(500);
}
`,
  sensor: (b, P) => {
    const max = b.id === 'esp32' ? 4095 : 1023; const vref = b.logic === 5 ? '5.0' : '3.3';
    return `// المهمة 2: قراءة المقاومة المتغيرة على ${P.pot}
const int potPin = ${num(b, P.pot)};

void setup() {
  Serial.begin(${b.family === 'avr' ? 9600 : 115200});
}

void loop() {
  int value = analogRead(potPin);          // 0 – ${max}
  float volts = value * (${vref} / ${max}.0);
  Serial.print("القراءة: ");
  Serial.print(value);
  Serial.print("   الجهد: ");
  Serial.println(volts);
  delay(200);
}
`;
  },
  motor: (b, P) => `// المهمة 3: تشغيل محرك عبر درايفر L298N
const int IN1 = ${num(b, P.in1)};
const int IN2 = ${num(b, P.in2)};
const int ENA = ${num(b, P.ena)};   // منفذ PWM للسرعة

void setup() {
  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
  pinMode(ENA, OUTPUT);
  Serial.begin(${b.family === 'avr' ? 9600 : 115200});
}

void loop() {
  Serial.println("للأمام ⬆️");
  digitalWrite(IN1, HIGH);
  digitalWrite(IN2, LOW);
  analogWrite(ENA, 200);        // السرعة 0–255
  delay(2000);

  Serial.println("وقوف ⏸️");
  analogWrite(ENA, 0);
  delay(800);

  Serial.println("للخلف ⬇️");
  digitalWrite(IN1, LOW);
  digitalWrite(IN2, HIGH);
  analogWrite(ENA, 150);
  delay(2000);

  analogWrite(ENA, 0);
  delay(800);
}
`,
  button: (b, P) => `// زر يشغّل LED
const int buttonPin = ${num(b, P.btn)};
const int ledPin = ${num(b, P.led)};

void setup() {
  pinMode(buttonPin, INPUT);    // وحدة الزر فيها مقاومة سحب
  pinMode(ledPin, OUTPUT);
}

void loop() {
  if (digitalRead(buttonPin) == HIGH) {
    digitalWrite(ledPin, HIGH);
  } else {
    digitalWrite(ledPin, LOW);
  }
}
`,
  servo: (b, P) => `// سيرفو يتحرك من 0 إلى 180 درجة
#include <Servo.h>
Servo myServo;

void setup() {
  myServo.attach(${num(b, P.servo)});
}

void loop() {
  for (int a = 0; a <= 180; a += 10) {
    myServo.write(a);
    delay(60);
  }
  for (int a = 180; a >= 0; a -= 10) {
    myServo.write(a);
    delay(60);
  }
}
`,
  distance: (b, P) => `// قياس المسافة بحساس HC-SR04
const int trigPin = ${num(b, P.trig)};
const int echoPin = ${num(b, P.echo)};

void setup() {
  pinMode(trigPin, OUTPUT);
  pinMode(echoPin, INPUT);
  Serial.begin(${b.family === 'avr' ? 9600 : 115200});
}

void loop() {
  digitalWrite(trigPin, LOW);
  delayMicroseconds(2);
  digitalWrite(trigPin, HIGH);    // نبضة 10µs
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);
  long duration = pulseIn(echoPin, HIGH);
  float cm = duration / 58.0;
  Serial.print("المسافة: ");
  Serial.print(cm);
  Serial.println(" سم");
  delay(300);
}
`,
  lcd: (b) => `// كتابة على شاشة LCD 16x2 عبر I2C
#include <Wire.h>
#include <LiquidCrystal_I2C.h>
LiquidCrystal_I2C lcd(0x27, 16, 2);

int counter = 0;

void setup() {
  lcd.init();
  lcd.backlight();
  lcd.setCursor(0, 0);
  lcd.print("Hello Wamda!");
}

void loop() {
  lcd.setCursor(0, 1);
  lcd.print("Count: ");
  lcd.print(counter);
  counter++;
  delay(1000);
}
`,
  buzzer: (b, P) => `// لحن قصير بالطنّان
int notes[] = {262, 294, 330, 349, 392, 440, 494, 523};

void setup() {
}

void loop() {
  for (int i = 0; i < 8; i++) {
    tone(${num(b, P.buzz)}, notes[i], 200);
    delay(250);
  }
  noTone(${num(b, P.buzz)});
  delay(1000);
}
`,
};

const PICO = {
  blink: (b, P) => `# المهمة 1: وميض LED على ${P.led}
from machine import Pin
import time

led = Pin(${num(b, P.led)}, Pin.OUT)

while True:
    led.value(1)      # شغّل
    time.sleep(0.5)
    led.value(0)      # طفّ
    time.sleep(0.5)
`,
  sensor: (b, P) => `# المهمة 2: قراءة المقاومة المتغيرة على ${P.pot} (ADC0)
from machine import ADC
import time

pot = ADC(${num(b, P.pot)})

while True:
    value = pot.read_u16()            # 0 – 65535
    volts = value * 3.3 / 65535
    print("القراءة:", value, "  الجهد:", round(volts, 2))
    time.sleep(0.2)
`,
  motor: (b, P) => `# المهمة 3: تشغيل محرك عبر درايفر L298N
from machine import Pin, PWM
import time

in1 = Pin(${num(b, P.in1)}, Pin.OUT)
in2 = Pin(${num(b, P.in2)}, Pin.OUT)
ena = PWM(Pin(${num(b, P.ena)}))
ena.freq(1000)

while True:
    print("للأمام ⬆️")
    in1.value(1)
    in2.value(0)
    ena.duty_u16(50000)
    time.sleep(2)

    print("وقوف ⏸️")
    ena.duty_u16(0)
    time.sleep(0.8)

    print("للخلف ⬇️")
    in1.value(0)
    in2.value(1)
    ena.duty_u16(38000)
    time.sleep(2)

    ena.duty_u16(0)
    time.sleep(0.8)
`,
  button: (b, P) => `# زر يشغّل LED
from machine import Pin
import time

button = Pin(${num(b, P.btn)}, Pin.IN, Pin.PULL_DOWN)
led = Pin(${num(b, P.led)}, Pin.OUT)

while True:
    led.value(button.value())
    time.sleep(0.02)
`,
  servo: (b, P) => `# سيرفو: نبضة 0.5–2.5ms بتردد 50Hz
from machine import Pin, PWM
import time

servo = PWM(Pin(${num(b, P.servo)}))
servo.freq(50)

def angle(a):
    pulse_us = 500 + a * 2000 / 180
    servo.duty_u16(int(pulse_us * 65535 / 20000))

while True:
    for a in range(0, 181, 10):
        angle(a)
        time.sleep(0.06)
    for a in range(180, -1, -10):
        angle(a)
        time.sleep(0.06)
`,
  distance: (b, P) => `# قياس المسافة بحساس HC-SR04 (انتبه: ECHO يحتاج مقسّم جهد!)
from machine import Pin, time_pulse_us
import time

trig = Pin(${num(b, P.trig)}, Pin.OUT)
echo = Pin(${num(b, P.echo)}, Pin.IN)

while True:
    trig.value(0)
    time.sleep_us(2)
    trig.value(1)
    time.sleep_us(10)
    trig.value(0)
    t = time_pulse_us(echo, 1, 30000)
    print("المسافة:", round(t / 58, 1), "سم")
    time.sleep(0.3)
`,
  lcd: () => `# كتابة على شاشة LCD 16x2 عبر I2C (SDA=GP4، SCL=GP5)
from machine import Pin, I2C
from pico_i2c_lcd import I2cLcd
import time

i2c = I2C(0, sda=Pin(4), scl=Pin(5), freq=400000)
print("أجهزة I2C:", [hex(a) for a in i2c.scan()])
lcd = I2cLcd(i2c, 0x27, 2, 16)
lcd.putstr("Hello Wamda!")

n = 0
while True:
    lcd.move_to(0, 1)
    lcd.putstr("Count: " + str(n))
    n += 1
    time.sleep(1)
`,
  buzzer: (b, P) => `# لحن بالطنّان عبر PWM
from machine import Pin, PWM
import time

bz = PWM(Pin(${num(b, P.buzz)}))
for f in [262, 294, 330, 349, 392, 440, 494, 523]:
    bz.freq(f)
    bz.duty_u16(30000)
    time.sleep(0.2)
bz.duty_u16(0)
`,
};

const MB = {
  blink: () => `# المهمة 1: وميض LED على الحلقة 0 + قلب على الشاشة
from microbit import *

while True:
    pin0.write_digital(1)
    display.show(Image.HEART)
    sleep(500)
    pin0.write_digital(0)
    display.clear()
    sleep(500)
`,
  sensor: () => `# المهمة 2: قراءة المقاومة المتغيرة على الحلقة 1
from microbit import *

while True:
    value = pin1.read_analog()        # 0 – 1023
    print("القراءة:", value)
    level = value * 6 // 1024         # 0 – 5 صفوف
    for y in range(5):
        for x in range(5):
            display.set_pixel(x, 4 - y, 9 if y < level else 0)
    sleep(200)
`,
  motor: () => `# المهمة 3: محرك عبر L298N (IN1=0، IN2=1، ENA=2)
from microbit import *

while True:
    print("للأمام ⬆️")
    display.show(Image.ARROW_N)
    pin0.write_digital(1)
    pin1.write_digital(0)
    pin2.write_analog(800)
    sleep(2000)

    print("وقوف ⏸️")
    pin2.write_analog(0)
    sleep(800)

    print("للخلف ⬇️")
    display.show(Image.ARROW_S)
    pin0.write_digital(0)
    pin1.write_digital(1)
    pin2.write_analog(600)
    sleep(2000)

    pin2.write_analog(0)
    sleep(800)
`,
  button: () => `# الزرين المدمجين A و B
from microbit import *

while True:
    if button_a.is_pressed():
        display.show(Image.HAPPY)
    elif button_b.is_pressed():
        display.show(Image.SAD)
    else:
        display.show(Image.HEART_SMALL)
    sleep(50)
`,
  servo: () => `# سيرفو على الحلقة 2 (50Hz)
from microbit import *

pin2.set_analog_period(20)

def angle(a):
    pulse = 0.5 + a * 2 / 180          # ms
    pin2.write_analog(int(pulse / 20 * 1023))

while True:
    for a in range(0, 181, 15):
        angle(a)
        sleep(80)
    for a in range(180, -1, -15):
        angle(a)
        sleep(80)
`,
  buzzer: () => `# نغمة بالسماعة المدمجة
import music
from microbit import *

for f in [262, 330, 392, 523]:
    music.pitch(f, 200)
    sleep(250)
display.scroll("HI")
`,
};

const PI = {
  blink: (b, P) => `# المهمة 1: وميض LED على ${P.led} (الدبوس 11)
from gpiozero import LED
from time import sleep

led = LED(${num(b, P.led)})

while True:
    led.on()
    sleep(0.5)
    led.off()
    sleep(0.5)
`,
  sensor: (b, P) => `# المهمة 2: حساس الحركة PIR على ${P.pir} (الدبوس 7)
from gpiozero import MotionSensor
from time import sleep

pir = MotionSensor(${num(b, P.pir)})
print("جاهز… حرّك يدك قدّام الحساس 👋")

while True:
    if pir.motion_detected:
        print("🚶 فيه حركة!")
    else:
        print("… لا حركة")
    sleep(0.5)
`,
  motor: (b, P) => `# المهمة 3: محرك عبر L298N
from gpiozero import Motor
from time import sleep

motor = Motor(forward=${num(b, P.in1)}, backward=${num(b, P.in2)}, enable=${num(b, P.ena)})

while True:
    print("للأمام ⬆️")
    motor.forward(0.8)
    sleep(2)
    print("وقوف ⏸️")
    motor.stop()
    sleep(0.8)
    print("للخلف ⬇️")
    motor.backward(0.6)
    sleep(2)
    motor.stop()
    sleep(0.8)
`,
  button: (b, P) => `# زر يشغّل LED (وحدة الزر تطلع HIGH عند الضغط)
from gpiozero import LED, Button
from signal import pause

led = LED(${num(b, P.led)})
button = Button(${num(b, P.btn)}, pull_up=False)

button.when_pressed = led.on
button.when_released = led.off
pause()
`,
  servo: (b, P) => `# سيرفو على ${P.servo}
from gpiozero import AngularServo
from time import sleep

servo = AngularServo(${num(b, P.servo)}, min_angle=-90, max_angle=90)

while True:
    for a in range(-90, 91, 15):
        servo.angle = a
        sleep(0.08)
    for a in range(90, -91, -15):
        servo.angle = a
        sleep(0.08)
`,
  distance: (b, P) => `# HC-SR04 على الراسبيري (ECHO لازم يمر بمقسّم جهد!)
from gpiozero import DistanceSensor
from time import sleep

sensor = DistanceSensor(echo=${num(b, P.echo)}, trigger=${num(b, P.trig)})

while True:
    print("المسافة:", round(sensor.distance * 100, 1), "سم")
    sleep(0.3)
`,
  buzzer: (b, P) => `# طنّان
from gpiozero import Buzzer
from time import sleep

bz = Buzzer(${num(b, P.buzz)})
for i in range(5):
    bz.on()
    sleep(0.2)
    bz.off()
    sleep(0.2)
`,
};

const LANG = { arduino: ARD, micropython: PICO, microbit: MB, python: PI };
export function codeFor(board, key) { const L = LANG[board.lang]; const f = L[key]; return f ? f(board, PINS[board.id]) : null; }
export const EXAMPLE_NAMES = { blink: 'وميض LED', sensor: 'قراءة حساس', motor: 'محرك + L298N', button: 'زر + LED', servo: 'سيرفو', distance: 'حساس المسافة', lcd: 'شاشة LCD', buzzer: 'طنّان ولحن' };
export function examplesFor(board) { const L = LANG[board.lang]; return Object.keys(EXAMPLE_NAMES).filter((k) => L[k]).map((k) => ({ key: k, name: EXAMPLE_NAMES[k] })); }

// ———————————————————————————— المهمات
// كل خطوة: wire (طرف وحدة ↔ منفذ لوحة/طرف وحدة) أو check أو run أو observe
export function missionsFor(board) {
  const P = PINS[board.id]; const v = P.vcc; const isPi = board.id === 'pi4';
  const L = [];
  L.push({
    id: 'blink', emoji: '💡', title: 'وميض LED', desc: `وصّل وحدة LED على المنفذ ${P.led} وخلّها تومض كل نص ثانية.`,
    modules: [{ id: 'led1', type: 'led', props: { color: 'red' } }],
    steps: [
      { kind: 'wire', a: 'M:led1:S', b: P.led, text: `سلك من طرف S في وحدة الـLED إلى المنفذ ${P.led}`, why: 'S هو طرف الإشارة — اللوحة راح تعطيه HIGH و LOW.' },
      { kind: 'wire', a: 'M:led1:-', b: 'GND', text: 'سلك من طرف − في الوحدة إلى أي GND في اللوحة', why: 'بدون أرضي ما تكتمل الدائرة ولا يمر تيار.' },
      { kind: 'check', text: 'اضغط «🔍 افحص التوصيلات» — الطاولة تتأكد قبل ما تشغّل الكهرباء' },
      { kind: 'run', text: 'الكود جاهز في المحرر — اضغط «▶ تشغيل»' },
      { kind: 'observe', text: 'راقب الـLED: لازم يومض 💡', test: (bench) => (bench.modules.find((m) => m.id === 'led1')?.blinks || 0) >= 4 },
    ],
  });
  if (isPi) {
    L.push({
      id: 'sensor', emoji: '🚶', title: 'قراءة حساس حركة', desc: 'الراسبيري ما يقرأ تناظري، فنستخدم حساس PIR رقمي يطلع 3.3V — آمن على GPIO.',
      modules: [{ id: 'pir1', type: 'pir', props: {} }],
      steps: [
        { kind: 'wire', a: 'M:pir1:VCC', b: '5V', text: 'VCC الحساس إلى 5V (الدبوس 2)', why: 'HC-SR501 يحتاج 4.5V أو أكثر، ومخرجه 3.3V فقط فما يضر اللوحة.' },
        { kind: 'wire', a: 'M:pir1:GND', b: 'GND', text: 'GND الحساس إلى GND' },
        { kind: 'wire', a: 'M:pir1:OUT', b: P.pir, text: `OUT الحساس إلى ${P.pir} (الدبوس 7)` },
        { kind: 'check', text: 'افحص التوصيلات 🔍' },
        { kind: 'run', text: 'شغّل الكود ▶' },
        { kind: 'observe', text: 'اختر الحساس واضغط مطولاً على «🚶 حركة» في لوحة التحكم — شوف الرسالة في الشاشة', test: (bench) => bench.powered && Object.values(bench.inputs.motion || {}).some(Boolean) },
      ],
    });
  } else {
    L.push({
      id: 'sensor', emoji: '🎚️', title: 'قراءة حساس', desc: `اقرأ جهد المقاومة المتغيرة على ${P.pot} واطبعه في الشاشة التسلسلية.${board.logic < 4 ? ' انتبه: هذي لوحة 3.3V — غذّ الحساس من ' + v + ' مو 5V!' : ''}`,
      modules: [{ id: 'pot1', type: 'pot', props: { pos: 0.3 } }],
      steps: [
        { kind: 'wire', a: 'M:pot1:VCC', b: v, text: `VCC المقاومة المتغيرة إلى ${v}`, why: board.logic < 4 ? 'لو وصلته على 5V، الإشارة راح توصل 5V وتتلف منفذ لوحة 3.3V.' : 'الجهد على OUT راح يتراوح بين 0 وهذا الجهد.' },
        { kind: 'wire', a: 'M:pot1:GND', b: 'GND', text: 'GND إلى GND' },
        { kind: 'wire', a: 'M:pot1:OUT', b: P.pot, text: `OUT إلى ${P.pot} (منفذ تناظري)`, why: 'المنافذ التناظرية فيها محوّل ADC يحوّل الجهد لرقم.' },
        { kind: 'check', text: 'افحص التوصيلات 🔍' },
        { kind: 'run', text: 'شغّل الكود ▶ وافتح «الشاشة التسلسلية»' },
        { kind: 'observe', text: 'اختر المقاومة المتغيرة ولف المقبض (المنزلق) — شوف الأرقام تتغير', test: (bench, ctx) => bench.powered && ctx.potSpan >= 0.4 },
      ],
    });
  }
  const mid = (pin) => (pin === 'GND' ? 'GND' : pin);
  L.push({
    id: 'motor', emoji: '⚙️', title: 'تشغيل محرك', desc: 'المحرك يسحب تيار كبير، فنستخدم درايفر L298N وبطارية منفصلة، واللوحة بس تعطي الأوامر.',
    modules: [{ id: 'l298n1', type: 'l298n', props: {} }, { id: 'motor1', type: 'motor', props: {} }, { id: 'battery1', type: 'battery', props: {} }],
    steps: [
      { kind: 'wire', a: 'M:motor1:M+', b: 'M:l298n1:OUT1', text: 'طرف المحرك M+ إلى OUT1 في الدرايفر' },
      { kind: 'wire', a: 'M:motor1:M-', b: 'M:l298n1:OUT2', text: 'طرف المحرك M− إلى OUT2' },
      { kind: 'wire', a: 'M:battery1:+', b: 'M:l298n1:12V', text: 'موجب البطارية (+) إلى طرف 12V في الدرايفر', why: 'هذا مصدر طاقة المحرك — منفصل عن اللوحة.' },
      { kind: 'wire', a: 'M:battery1:-', b: 'M:l298n1:GND', text: 'سالب البطارية (−) إلى GND الدرايفر' },
      { kind: 'wire', a: 'M:l298n1:GND', b: mid('GND'), text: 'GND الدرايفر إلى GND اللوحة (أرضي مشترك!)', why: 'بدون أرضي مشترك، جهد HIGH من اللوحة ما له مرجع عند الدرايفر.' },
      { kind: 'wire', a: 'M:l298n1:IN1', b: P.in1, text: `IN1 إلى ${P.in1}` },
      { kind: 'wire', a: 'M:l298n1:IN2', b: P.in2, text: `IN2 إلى ${P.in2}` },
      { kind: 'wire', a: 'M:l298n1:ENA', b: P.ena, text: `ENA إلى ${P.ena} (PWM للسرعة)`, why: 'نشيل جمبر ENA ونتحكم بالسرعة بإشارة PWM.' },
      { kind: 'check', text: 'افحص التوصيلات 🔍' },
      { kind: 'run', text: 'شغّل ▶' },
      { kind: 'observe', text: 'راقب العجلة: تدور للأمام ثم للخلف ⚙️', test: (bench) => { const m = bench.modules.find((x) => x.id === 'motor1'); return !!(m?.fwd && m?.back); } },
    ],
  });
  for (const ms of L) ms.code = codeFor(board, ms.id === 'sensor' ? 'sensor' : ms.id);
  return L;
}
