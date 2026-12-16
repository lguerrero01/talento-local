import type { AppStatus, Role } from './models';

/** Datos de negocio editables. Cambiar aquí antes de salir a producción. */
export const CONFIG = {
  /** Proyecto Supabase. La publishable key es pública: la seguridad la dan las políticas RLS. */
  supabaseUrl: 'https://heydzivcdjxxtpuavbzw.supabase.co',
  supabaseKey: 'sb_publishable_OvDJ1AvV-rc6PRjH6ZybzQ_VL7ff3iD',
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

export const CITIES = [
  'Caracas', 'Maracaibo', 'Valencia', 'Barquisimeto', 'Maracay', 'Ciudad Guayana',
  'Barcelona', 'Puerto La Cruz', 'Maturín', 'Mérida', 'San Cristóbal', 'Cumaná',
  'Barinas', 'Punto Fijo', 'Los Teques', 'Ciudad Bolívar', 'Porlamar',
];

export const AREAS: Record<string, string[]> = {
  'Administración y Finanzas': ['contabilidad', 'conciliación', 'facturación', 'nómina', 'presupuesto', 'impuestos', 'iva', 'islr', 'excel', 'cuentas por pagar', 'cuentas por cobrar', 'estados financieros', 'auditoría', 'tesorería'],
  'Ventas y Comercial': ['ventas', 'clientes', 'cartera', 'prospección', 'cierre', 'metas', 'negociación', 'crm', 'cotizaciones', 'b2b', 'b2c', 'comisiones', 'postventa', 'kpi'],
  'Tecnología': ['javascript', 'typescript', 'angular', 'react', 'node', 'sql', 'python', 'git', 'api', 'scrum', 'cloud', 'docker', 'soporte técnico', 'redes', 'linux'],
  'Atención al Cliente': ['atención al cliente', 'call center', 'reclamos', 'servicio', 'satisfacción', 'caja', 'punto de venta', 'crm', 'comunicación', 'resolución', 'whatsapp business', 'fidelización'],
  'Salud': ['pacientes', 'enfermería', 'historia clínica', 'farmacia', 'primeros auxilios', 'bioseguridad', 'triaje', 'laboratorio', 'medicamentos', 'consulta', 'emergencia'],
  'Educación': ['docencia', 'planificación', 'evaluación', 'estudiantes', 'aula', 'didáctica', 'currículo', 'tutoría', 'pedagogía', 'clases', 'proyectos educativos'],
  'Logística y Transporte': ['inventario', 'almacén', 'despacho', 'distribución', 'rutas', 'flota', 'licencia', 'cadena de suministro', 'recepción', 'montacargas', 'kardex', 'compras'],
  'Gastronomía y Turismo': ['cocina', 'mesonero', 'barista', 'higiene', 'manipulación de alimentos', 'recetas', 'reservas', 'hotel', 'recepción', 'turismo', 'servicio', 'bar'],
  'Construcción y Mantenimiento': ['obra', 'mantenimiento', 'electricidad', 'plomería', 'soldadura', 'autocad', 'presupuestos', 'seguridad industrial', 'herramientas', 'planos', 'refrigeración'],
  'Marketing y Diseño': ['marketing', 'redes sociales', 'contenido', 'instagram', 'meta ads', 'seo', 'diseño gráfico', 'canva', 'photoshop', 'illustrator', 'branding', 'métricas', 'campañas'],
};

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

const ALL_PLANS: Record<PlanKey, { name: string; price: number }> = { ...CANDIDATE_PLANS, ...COMPANY_PLANS };

export function planInfo(plan: string): { name: string; price: number } | undefined {
  return ALL_PLANS[plan as PlanKey];
}

export const PRO_PRICE = CANDIDATE_PLANS.pro.price;
export const FREE_APPLICATIONS = CANDIDATE_PLANS.free.applications;

export const HOME_BY_ROLE: Record<Role, string> = { candidato: '/panel', empresa: '/empresa', admin: '/admin' };

/** Trimestral: 3 meses por el precio de 2. */
export const quoteUsd = (price: number, months: number) => price * (months === 3 ? 2 : months);
