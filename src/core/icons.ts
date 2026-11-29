// ومضة — أيقونات خطية بسيطة (Lucide، ترخيص ISC). نستورد فقط ما نستخدمه.
import {
  Flame, Cpu, GraduationCap, CodeXml, Sparkles, Plug, MousePointer2, Cable, Zap, Lightbulb, CircleDot, Volume2, SlidersHorizontal, Sun, Gauge,
  Undo2, Redo2, Trash2, Save, FolderOpen, Share2, Waves, VolumeX, Map, Package, Hand, Droplet, Scissors, ZoomIn, Wind, Glasses, Thermometer,
  BatteryFull, Play, Square, X, ChevronDown, RotateCcw, WandSparkles, Send, Eye, Box, Bot, House, BookOpen, Target, Monitor, Paintbrush, Syringe,
  Ribbon, CircleCheck, TriangleAlert, Info, Minus, Plus, Power, Microscope, ArrowLeft, Check, Wrench, Radar, Activity, Fan, Bell, Ruler, Component,
  ToggleLeft, Footprints, Layers,
} from 'lucide-static';

const SET: Record<string, string> = {
  flame: Flame, cpu: Cpu, learn: GraduationCap, code: CodeXml, sparkles: Sparkles, plug: Plug, pointer: MousePointer2, cable: Cable, zap: Zap,
  led: Lightbulb, button: CircleDot, buzzer: Volume2, pot: SlidersHorizontal, ldr: Sun, meter: Gauge, undo: Undo2, redo: Redo2, trash: Trash2,
  save: Save, open: FolderOpen, share: Share2, flow: Waves, mute: VolumeX, sound: Volume2, map: Map, tray: Package, hand: Hand, flux: Droplet,
  cutter: Scissors, inspect: ZoomIn, wind: Wind, glasses: Glasses, temp: Thermometer, battery: BatteryFull, play: Play, stop: Square, x: X,
  down: ChevronDown, reset: RotateCcw, wand: WandSparkles, send: Send, eye: Eye, box: Box, bot: Bot, home: House, book: BookOpen, target: Target,
  monitor: Monitor, brush: Paintbrush, pump: Syringe, wick: Ribbon, ok: CircleCheck, warn: TriangleAlert, info: Info, minus: Minus, plus: Plus,
  power: Power, microscope: Microscope, back: ArrowLeft, check: Check, wrench: Wrench, radar: Radar, activity: Activity, servo: Fan, bell: Bell,
  ruler: Ruler, chip: Component, toggle: ToggleLeft, motion: Footprints, layers: Layers,
};

const CUSTOM: Record<string, string> = {
  resistor: '<svg class="ic lucide" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12h4l1.5-4 3 8 3-8 3 8 1.5-4h4"/></svg>',
};
/** يعيد SVG كنص مع الصنف ic */
export function icon(name: string, cls = ''): string {
  const s = SET[name] || CUSTOM[name];
  if (!s) return '';
  return s.replace('class="lucide', `class="ic ${cls} lucide`).replace(/\n\s*/g, ' ');
}
/** يملأ كل عنصر فيه data-ic بأيقونته (مرة واحدة) */
export function applyIcons(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>('[data-ic]').forEach((el) => {
    if (el.dataset.icDone) return;
    el.insertAdjacentHTML('afterbegin', icon(el.dataset.ic!));
    el.dataset.icDone = '1';
  });
}
