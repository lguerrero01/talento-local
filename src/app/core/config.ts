import type { AppStatus, Role } from './models';
import places from './places.json';
import supabase from './supabase.json';

/** Datos de negocio editables. Cambiar aquí antes de salir a producción. */
export const CONFIG = {
  /** Proyecto Supabase (en JSON porque también lo lee deploy/cpanel/seo.php). La publishable key es pública: la seguridad la dan las políticas RLS. */
  supabaseUrl: supabase.url,
  supabaseKey: supabase.key,
  /** WhatsApp de Curriculum Digitales Ve, formato internacional sin "+". */
  whatsapp: '584120000000',
  /** Tasa BCV de referencia para la demo (Bs por USD). En producción viene de una API. */
  tasaBcv: 120.5,
  /** Puntaje bajo el cual se sugiere optimizar el CV. */
  atsThreshold: 60,
  pagoMovil: {
    banco: 'Banco de Venezuela (0102)',
    rif: 'J-00000000-0',
    telefono: '0412-000-0000',
    titular: 'Talento Local C.A.',
  },
};

/** Ciudades y áreas (con sus palabras clave ATS). En JSON porque también las lee deploy/cpanel/index.php. */
export const CITIES: string[] = places.cities;
export const AREAS: Record<string, string[]> = places.areas;

export const AREA_NAMES = Object.keys(AREAS);

export const MODALITIES = ['Presencial', 'Híbrido', 'Remoto'] as const;

export const STATUS_LABEL: Record<AppStatus, string> = {
  enviado: 'Enviado',
  visto: 'CV visto',
  revision: 'En revisión',
  entrevista: 'Entrevista',
  finalizado: 'Finalizado',
};

export const STATUS_ORDER = ['enviado', 'visto', 'revision', 'entrevista', 'finalizado'] as const;

/** Valores iniciales; la fuente real es la tabla plans (Store.plans). */
export const CANDIDATE_PLANS = {
  free: { name: 'Básico', price: 0, applications: 5, scans: 1 },
  pro: { name: 'Candidato Pro', price: 2.99, applications: Infinity, scans: Infinity },
};

export const COMPANY_PLANS = {
  emprendedor: { name: 'Emprendedor', price: 0, vacancies: 1, days: 15, visible: 15, advancedSort: false, talentSearch: false, featured: false },
  pyme: { name: 'Pyme / Comercio', price: 14.99, vacancies: 5, days: 30, visible: Infinity, advancedSort: true, talentSearch: false, featured: false },
  corporativo: { name: 'Corporativo / Agencia', price: 39.99, vacancies: Infinity, days: 30, visible: Infinity, advancedSort: true, talentSearch: true, featured: true },
};

export type PlanKey = keyof typeof CANDIDATE_PLANS | keyof typeof COMPANY_PLANS;


export const HOME_BY_ROLE: Record<Role, string> = { candidato: '/panel', empresa: '/empresa', admin: '/admin' };

/** Trimestral: 3 meses por el precio de 2. */
export const quoteUsd = (price: number, months: number) => price * (months === 3 ? 2 : months);
