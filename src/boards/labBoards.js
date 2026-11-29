// ومضة — لوحات المختبر من بنّاء اللوحات الموحّد (بدل النماذج المكررة القديمة)
// المختبر يتكلم بمفاتيح ثابتة (ard:D13، ard:GND2، pi:11…) فنربطها هنا بدبابيس البنّاء.
import * as THREE from 'three';
import { buildBoard } from './build.js';
import { BOARD } from './defs.js';
import { PM, mesh } from './parts3d.js';
import { mergeStatic } from '../core/merge.js';

const STANDOFF = 1.2;

function mount(def) {
  const b = buildBoard(def);
  const g = new THREE.Group();
  b.group.position.y = STANDOFF;
  g.add(b.group);
  for (const [x, z] of def.holes || []) {
    g.add(mesh(new THREE.CylinderGeometry(0.45, 0.45, STANDOFF, 12), PM.brushed(), x, STANDOFF / 2, z));
  }
  b.setPower(true);
  // المختبر ما يحتاج اختيار قطع اللوحة منفردة: ندمجها (أقل نداءات رسم بكثير)
  g.userData.merged = mergeStatic(g, (o) => o.isSprite || o.material?.transparent || o.userData?.dynamic);
  g.userData.board = b;
  return { g, b };
}
const ledMat = (b, id) => b.parts.get(id)?.obj.userData.led?.mat || new THREE.MeshStandardMaterial();
function pinLocal(b, header, name, nth = 0) {
  const list = b.pins.filter((p) => p.header.id === header && p.name === name);
  const p = list[nth];
  if (!p) throw new Error(`pin ${header}:${name}#${nth} missing`);
  return b.pinPos.get(p.id).clone().add(new THREE.Vector3(0, STANDOFF, 0));
}

// مفتاح المختبر ← [الهيدر، اسم الدبوس، الترتيب]
const UNO_KEYS = {
  GND1: ['H1', 'GND'], AREF: ['H1', 'AREF'], SDA: ['H1', 'SDA'], SCL: ['H1', 'SCL'],
  IOREF: ['H3', 'IOREF'], RESET: ['H3', 'RESET'], '3V3': ['H3', '3V3'], '5V': ['H3', '5V'], GND2: ['H3', 'GND', 0], GND3: ['H3', 'GND', 1], VIN: ['H3', 'VIN'],
};
for (let i = 0; i <= 13; i++) UNO_KEYS['D' + i] = [i <= 7 ? 'H2' : 'H1', 'D' + i];
for (let i = 0; i <= 5; i++) UNO_KEYS['A' + i] = ['H4', 'A' + i];
export const LAB_ARD_DIGITAL = ['D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9', 'D10', 'D11', 'D12', 'D13', 'GND1', 'AREF', 'SDA', 'SCL'];
export const LAB_ARD_POWER = ['IOREF', 'RESET', '3V3', '5V', 'GND2', 'GND3', 'VIN', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5'];

export function makeLabArduino() {
  const { g, b } = mount(BOARD.uno);
  g.userData.ledL = ledMat(b, 'ledL');
  g.userData.ledOn = ledMat(b, 'ledON');
  g.userData.ledTX = ledMat(b, 'ledTX');
  g.userData.pin = (k) => { const [h, n, i] = UNO_KEYS[k]; return pinLocal(b, h, n, i || 0); };
  return g;
}

export function makeLabPi() {
  const { g, b } = mount(BOARD.pi4);
  g.userData.ledPwr = ledMat(b, 'leds');
  g.userData.ledAct = ledMat(b, 'act');
  g.userData.pin = (n) => { const p = b.pins.find((q) => q.header.id === 'GPIO' && q.num === n); return b.pinPos.get(p.id).clone().add(new THREE.Vector3(0, STANDOFF, 0)); };
  return g;
}
