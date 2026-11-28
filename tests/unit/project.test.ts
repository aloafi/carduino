import { describe, it, expect } from 'vitest';
import { newProject, parseProject, encodeShare, decodeShare, ProjectError } from '../../src/core/project';

const bench = { board: 'esp32', modules: [{ id: 'led1', type: 'led', props: { color: 'red' }, pos: [16, -10] as [number, number] }], wires: [{ a: 'M:led1:S', b: 'B:JR:14', color: 'yellow' }], code: 'void setup(){}\nvoid loop(){}' };

describe('نموذج المشروع', () => {
  it('ينشئ مشروعاً صالحاً ويقرؤه', () => {
    const p = newProject('bench', 'تجربة', bench);
    expect(parseProject(JSON.stringify(p)).bench?.board).toBe('esp32');
  });
  it('يرفض الملفات الغريبة برسالة عربية', () => {
    expect(() => parseProject('{"x":1}')).toThrow(ProjectError);
    expect(() => parseProject('not json')).toThrow('الملف تالف');
    expect(() => parseProject({ format: 'wamda-project', version: 99, kind: 'lab', lab: { components: [] } })).toThrow('إصدار أحدث');
    expect(() => parseProject({ format: 'wamda-project', version: 1, kind: 'bench', bench: { board: 'uno' } })).toThrow('طاولة العمل');
  });
  it('رابط المشاركة يرجّع نفس المشروع بالضبط', async () => {
    const p = newProject('bench', 'مشروع بالعربي ✨', bench);
    const token = await encodeShare(p);
    expect(token).toMatch(/^[\w-]+$/);
    const back = await decodeShare(token);
    expect(back.name).toBe('مشروع بالعربي ✨');
    expect(back.bench).toEqual(bench);
  });
  it('رابط تالف يعطي رسالة واضحة', async () => {
    await expect(decodeShare('abc')).rejects.toThrow(ProjectError);
  });
});
