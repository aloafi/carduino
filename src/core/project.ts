// ومضة — نموذج المشروع الموحّد: ملف واحد يصف كل شي، يُحفظ ويُفتح ويُشارك برابط
// الإصدار 1 يحمل حمولتين (المختبر أو طاولة العمل) داخل غلاف واحد؛ الدمج الكامل يأتي مع المحرك الموحّد.

export const FORMAT = 'wamda-project';
export const VERSION = 1;

export interface LabPayload {
  components: unknown[];
  battery?: { v: number };
  light?: number;
  code?: { arduino?: string; python?: string };
}
export interface BenchPayload {
  board: string;
  modules: { id: string; type: string; props: Record<string, unknown>; pos: [number, number] }[];
  wires: { a: string; b: string; color?: string }[];
  code?: string;
}
export interface Project {
  format: typeof FORMAT;
  version: number;
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  kind: 'lab' | 'bench';
  lab?: LabPayload;
  bench?: BenchPayload;
}

export class ProjectError extends Error {}

const uid = () => (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36));

export function newProject(kind: Project['kind'], name: string, payload: LabPayload | BenchPayload): Project {
  const now = new Date().toISOString();
  return { format: FORMAT, version: VERSION, id: uid(), name, createdAt: now, updatedAt: now, kind, ...(kind === 'lab' ? { lab: payload as LabPayload } : { bench: payload as BenchPayload }) };
}

/** يتحقق من الملف ويرقّيه لآخر إصدار، أو يرمي ProjectError برسالة عربية */
export function parseProject(input: unknown): Project {
  let p = input as Partial<Project> & Record<string, unknown>;
  if (typeof input === 'string') { try { p = JSON.parse(input); } catch { throw new ProjectError('الملف تالف أو مو ملف ومضة'); } }
  if (!p || typeof p !== 'object') throw new ProjectError('الملف فاضي');
  if (p.format !== FORMAT) throw new ProjectError('هذا مو ملف مشروع ومضة');
  if (typeof p.version !== 'number' || p.version > VERSION) throw new ProjectError('الملف من إصدار أحدث من الموقع — حدّث الصفحة');
  if (p.kind !== 'lab' && p.kind !== 'bench') throw new ProjectError('نوع المشروع غير معروف');
  if (p.kind === 'lab' && !Array.isArray(p.lab?.components)) throw new ProjectError('بيانات المختبر ناقصة');
  if (p.kind === 'bench' && (typeof p.bench?.board !== 'string' || !Array.isArray(p.bench?.modules) || !Array.isArray(p.bench?.wires))) throw new ProjectError('بيانات طاولة العمل ناقصة');
  // ترقيات الإصدارات القادمة تُضاف هنا: if (p.version === 1) { … p.version = 2 }
  return { name: 'مشروع بدون اسم', id: uid(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), ...p } as Project;
}

// —— الضغط والترميز للروابط (deflate-raw + base64url، بدون مكتبات)
async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream as unknown as ReadableWritablePair<Uint8Array, Uint8Array>);
  return new Uint8Array(await new Response(out).arrayBuffer());
}
const b64url = (b: Uint8Array) => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64url = (s: string) => { const t = atob(s.replace(/-/g, '+').replace(/_/g, '/')); const b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return b; };

export async function encodeShare(p: Project): Promise<string> {
  const json = JSON.stringify({ ...p, id: undefined });
  return b64url(await pipe(new TextEncoder().encode(json), new CompressionStream('deflate-raw')));
}
export async function decodeShare(token: string): Promise<Project> {
  let text: string;
  try { text = new TextDecoder().decode(await pipe(unb64url(token), new DecompressionStream('deflate-raw'))); } catch { throw new ProjectError('الرابط ناقص أو تالف — انسخه كامل'); }
  return parseProject(text);
}
export async function shareUrl(p: Project): Promise<string> {
  return `${location.origin}${location.pathname}#p=${await encodeShare(p)}`;
}

// —— الملفات
export function downloadProject(p: Project): void {
  const blob = new Blob([JSON.stringify(p, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${(p.name || 'wamda').replace(/[\\/:*?"<>|]+/g, '-')}.wamda.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export function pickProjectFile(): Promise<Project> {
  return new Promise((resolve, reject) => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.json,.wamda,application/json';
    inp.onchange = async () => {
      const f = inp.files?.[0]; if (!f) return reject(new ProjectError('ما اخترتِ ملف'));
      if (f.size > 5_000_000) return reject(new ProjectError('الملف كبير جداً (أكثر من 5MB)'));
      try { resolve(parseProject(await f.text())); } catch (e) { reject(e); }
    };
    inp.click();
  });
}
