import { AtsService, SAMPLE_CV } from './ats';

describe('AtsService.evaluate', () => {
  const ats = new AtsService();

  it('da 51/90 al CV de ejemplo (el que ve el visitante)', () => {
    const r = ats.evaluate(SAMPLE_CV, 1, 'Ventas y Comercial', 'cv-ejemplo.pdf');
    expect(r.total).toBe(51);
    expect(r.max).toBe(90);
  });

  it('tiene 8 criterios que suman 90 y el total es la suma de puntajes', () => {
    const r = ats.evaluate(SAMPLE_CV, 1, 'Ventas y Comercial', 'cv.pdf');
    expect(r.criteria.length).toBe(8);
    expect(r.criteria.reduce((s, c) => s + c.max, 0)).toBe(90);
    expect(r.total).toBe(r.criteria.reduce((s, c) => s + c.score, 0));
    for (const c of r.criteria) {
      expect(c.score).toBeGreaterThanOrEqual(0);
      expect(c.score).toBeLessThanOrEqual(c.max);
    }
  });

  it('un CV vacío puntúa bajo y pide arreglos en cada criterio', () => {
    const r = ats.evaluate('', 1, 'Tecnología', 'vacio.pdf');
    expect(r.total).toBeLessThan(20);
    expect(r.criteria.every((c) => c.fix.length > 0)).toBeTrue();
  });

  it('las palabras clave del área suben el puntaje', () => {
    const base = ats.evaluate(SAMPLE_CV, 1, 'Tecnología', 'cv.pdf');
    const extra = ats.evaluate(SAMPLE_CV + '\nangular typescript node sql git docker api scrum python linux', 1, 'Tecnología', 'cv.pdf');
    const kw = (r: typeof base) => r.criteria.find((c) => /clave/i.test(c.label))!.score;
    expect(kw(extra)).toBeGreaterThan(kw(base));
  });

  it('rechaza formatos que no son PDF ni DOCX', async () => {
    await expectAsync(ats.extract(new File(['x'], 'cv.txt'))).toBeRejectedWithError(/Formato no soportado/);
  });
});
