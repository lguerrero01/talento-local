import { CANDIDATE_PLANS, COMPANY_PLANS } from './config';
import { toPlans } from './store';

describe('toPlans (tabla plans → límites de la app)', () => {
  it('sin filas conserva los valores por defecto', () => {
    const p = toPlans([]);
    expect(p.candidate).toEqual(CANDIDATE_PLANS);
    expect(p.company).toEqual(COMPANY_PLANS);
  });

  it('aplica precios y límites; null significa ilimitado', () => {
    const p = toPlans([
      { key: 'pro', name: 'Pro', price: '3.49', applications: null, scans: null },
      { key: 'free', name: 'Básico', price: '0', applications: 3, scans: 2 },
      { key: 'pyme', name: 'Pyme', price: '19.99', vacancies: 8, days: 45, visible: null, advanced_sort: true, talent_search: false, featured: false },
    ]);
    expect(p.candidate.pro.price).toBe(3.49);
    expect(p.candidate.pro.applications).toBe(Infinity);
    expect(p.candidate.free.applications).toBe(3);
    expect(p.candidate.free.scans).toBe(2);
    expect(p.company.pyme.vacancies).toBe(8);
    expect(p.company.pyme.days).toBe(45);
    expect(p.company.pyme.visible).toBe(Infinity);
  });

  it('no modifica los valores por defecto de config.ts', () => {
    toPlans([{ key: 'pro', name: 'X', price: '99' }]);
    expect(CANDIDATE_PLANS.pro.price).toBe(2.99);
  });
});
