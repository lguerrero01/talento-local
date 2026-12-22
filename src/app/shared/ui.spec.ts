import { AREA_NAMES, CITIES, CITY_REGION, COUNTRIES, REGIONS, quoteUsd } from '../core/config';
import { Vacancy } from '../core/models';
import { CV_LINK, bsFmt, fromSlug, initials, placeLabel, salary, scoreTone, slug, timeAgo } from './ui';

describe('helpers de UI', () => {
  it('scoreTone: 70+ alto, 60-69 medio, <60 bajo (umbral del CTA a WhatsApp)', () => {
    expect(scoreTone(70)).toBe('good');
    expect(scoreTone(69)).toBe('mid');
    expect(scoreTone(60)).toBe('mid');
    expect(scoreTone(59)).toBe('low');
    expect(scoreTone(undefined)).toBe('');
    expect(scoreTone(8, 10)).toBe('good');
  });

  it('salary: rango, mínimo solo y a convenir', () => {
    const v = (min?: number, max?: number) => ({ salaryMin: min, salaryMax: max }) as Vacancy;
    expect(salary(v(300, 400))).toBe('$300 – $400 / mes');
    expect(salary(v(300))).toBe('$300 / mes');
    expect(salary(v())).toBe('Salario a convenir');
  });

  it('initials toma 2 palabras en mayúscula', () => {
    expect(initials('farmacia santa rosa')).toBe('FS');
  });

  it('timeAgo en español', () => {
    const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
    expect(timeAgo(ago(10_000))).toBe('ahora');
    expect(timeAgo(ago(5 * 60_000))).toBe('hace 5 min');
    expect(timeAgo(ago(3 * 3_600_000))).toBe('hace 3 h');
    expect(timeAgo(ago(26 * 3_600_000))).toBe('ayer');
  });

  it('bsFmt usa prefijo Bs.', () => {
    expect(bsFmt(1234.5)).toMatch(/^Bs\. 1\.?234,50$/);
  });

  it('quoteUsd: trimestral cobra 2 meses', () => {
    expect(quoteUsd(2.99, 1)).toBe(2.99);
    expect(quoteUsd(2.99, 3)).toBe(5.98);
  });

  it('slug: sin tildes ni espacios, y fromSlug lo revierte', () => {
    expect(slug('Puerto La Cruz')).toBe('puerto-la-cruz');
    expect(slug('Maturín')).toBe('maturin');
    expect(slug('Logística y Transporte')).toBe('logistica-y-transporte');
    expect(fromSlug(CITIES, 'maturin')).toBe('Maturín');
    expect(fromSlug(CITIES, 'no-existe')).toBe('');
  });

  it('slug no repite valores en ciudades ni áreas', () => {
    for (const list of [CITIES, AREA_NAMES]) expect(new Set(list.map(slug)).size).toBe(list.length);
  });

  it('ciudades y áreas solo usan letras que también conoce slug() de deploy/cpanel/seo.php', () => {
    const odd = [...CITIES, ...AREA_NAMES].join('').toLowerCase().replace(/[a-z0-9 áéíóúüñ]/g, '');
    expect(odd).toBe('');
  });

  it('placeLabel: el país solo se muestra fuera de Venezuela', () => {
    expect(placeLabel({ city: 'Valencia', country: 'Venezuela' })).toBe('Valencia');
    expect(placeLabel({ city: 'Valencia' })).toBe('Valencia');
    expect(placeLabel({ city: 'Bogotá', country: 'Colombia' })).toBe('Bogotá, Colombia');
  });

  it('países: cada uno con estados sin repetir, y cada ciudad venezolana con su estado', () => {
    expect(COUNTRIES.length).toBe(20);
    for (const c of COUNTRIES) expect(new Set(REGIONS[c]).size).withContext(c).toBe(REGIONS[c].length);
    for (const city of CITIES) expect(REGIONS['Venezuela']).withContext(city).toContain(CITY_REGION[city]);
  });
});

describe('CV_LINK', () => {
  it('abre el WhatsApp de Curriculum Digitales Ve con el mensaje listo', () => {
    expect(CV_LINK).toMatch(/^https:\/\/wa\.me\/584244577160\?text=Hola/);
  });
});
