import { Application, Db, User, Vacancy } from './models';

const day = 86_400_000;
const ago = (d: number) => new Date(Date.now() - d * day).toISOString();
const ahead = (d: number) => new Date(Date.now() + d * day).toISOString();

const companies: User[] = [
  ['c1', 'Farmacia La Esquina', 'Valencia', 'pyme', true],
  ['c2', 'Distribuidora Andina', 'Mérida', 'corporativo', true],
  ['c3', 'Café Pilón Maracay', 'Maracay', 'emprendedor', false],
  ['c4', 'TecnoServicios Zulia', 'Maracaibo', 'pyme', true],
  ['c5', 'Grupo Ávila Retail', 'Caracas', 'corporativo', true],
].map(([id, name, city, plan, verified]) => ({
  id: id as string,
  name: `RR.HH. ${name}`,
  email: id === 'c5' ? 'empresa@talento.local' : `${id}@talento.local`,
  phone: '0414-000-0000',
  password: 'demo123',
  role: 'empresa',
  plan: plan as any,
  createdAt: ago(60),
  atsScans: 0,
  company: { name: name as string, rif: 'J-12345678-9', city: city as string, verified: verified as boolean },
}));

const candidates: User[] = [
  {
    id: 'u1', name: 'María Fernanda Rojas', email: 'demo@talento.local', phone: '0412-555-1020',
    password: 'demo123', role: 'candidato', plan: 'free', createdAt: ago(20), atsScans: 0,
    profile: { city: 'Caracas', area: 'Ventas y Comercial', years: 3, modality: 'Presencial', availability: 'Inmediata', headline: 'Ejecutiva de ventas B2B' },
  },
  ...[
    ['u2', 'José Gregorio Pérez', 'Caracas', 'Ventas y Comercial', 6, 'pro', 78],
    ['u3', 'Andreína Castillo', 'Caracas', 'Atención al Cliente', 2, 'free', 51],
    ['u4', 'Luis Miguel Ortega', 'Caracas', 'Ventas y Comercial', 1, 'free', 38],
    ['u5', 'Daniela Suárez', 'Valencia', 'Salud', 4, 'pro', 82],
    ['u6', 'Carlos Medina', 'Maracaibo', 'Tecnología', 5, 'pro', 71],
    ['u7', 'Gabriela Torres', 'Caracas', 'Marketing y Diseño', 3, 'free', 64],
  ].map(([id, name, city, area, years, plan, score]) => ({
    id: id as string, name: name as string, email: `${id}@talento.local`, phone: '0424-000-0000',
    password: 'demo123', role: 'candidato' as const, plan: plan as any, createdAt: ago(30), atsScans: 1,
    profile: { city: city as string, area: area as string, years: years as number, modality: 'Presencial' as const, availability: 'Inmediata' as const },
    ats: { total: score as number, max: 90, criteria: [], fileName: 'cv.pdf', words: 520, pages: 1, area: area as string, at: ago(10) },
  })),
];

const admin: User = {
  id: 'a1', name: 'Administración', email: 'admin@talento.local', phone: '', password: 'admin123',
  role: 'admin', plan: 'free', createdAt: ago(90), atsScans: 0,
};

const v = (
  id: string, companyId: string, title: string, city: string, area: string, modality: any,
  salary: [number, number] | null, daysAgo: number, featured: boolean, description: string,
  requirements: string[], questions: string[] = ['¿Tienes disponibilidad inmediata?'],
): Vacancy => ({
  id, companyId, companyName: companies.find((c) => c.id === companyId)!.company!.name, title, city, area, modality,
  salaryMin: salary?.[0], salaryMax: salary?.[1], description, requirements, questions,
  createdAt: ago(daysAgo), expiresAt: ahead(30 - daysAgo), featured, active: true,
});

const vacancies: Vacancy[] = [
  v('v1', 'c5', 'Ejecutivo(a) de Ventas Corporativas', 'Caracas', 'Ventas y Comercial', 'Presencial', [450, 700], 1, true,
    'Buscamos ejecutivo(a) para atender cartera de clientes corporativos en Chacao y Las Mercedes. Comisiones atractivas.',
    ['2+ años en ventas B2B', 'Manejo de CRM', 'Vehículo propio (deseable)'], ['¿Tienes disponibilidad inmediata?', '¿Cuentas con vehículo propio?']),
  v('v2', 'c5', 'Cajero(a) – Tienda Sambil', 'Caracas', 'Atención al Cliente', 'Presencial', [250, 320], 2, false,
    'Atención en caja y punto de venta en tienda por departamento. Turnos rotativos.',
    ['Experiencia en caja', 'Manejo de punto de venta', 'Bachiller']),
  v('v3', 'c5', 'Community Manager', 'Caracas', 'Marketing y Diseño', 'Híbrido', [400, 550], 4, false,
    'Gestión de redes sociales de 3 marcas del grupo. Planificación de contenido y reportes mensuales.',
    ['Portafolio de redes', 'Canva / Photoshop', 'Meta Ads']),
  v('v4', 'c1', 'Auxiliar de Farmacia', 'Valencia', 'Salud', 'Presencial', [280, 350], 1, true,
    'Despacho de medicamentos, control de inventario y atención al público en sede San Diego.',
    ['Curso de auxiliar de farmacia', '1 año de experiencia', 'Disponibilidad fines de semana']),
  v('v5', 'c1', 'Analista Contable', 'Valencia', 'Administración y Finanzas', 'Presencial', [500, 650], 6, false,
    'Registro contable, conciliaciones bancarias y declaraciones de IVA e ISLR.',
    ['Lic. en Contaduría', 'Dominio de Excel', 'Experiencia con SENIAT']),
  v('v6', 'c2', 'Chofer Repartidor (Licencia 4ta)', 'Mérida', 'Logística y Transporte', 'Presencial', [300, 400], 3, false,
    'Distribución de mercancía a comercios del estado Mérida. Ruta fija de lunes a sábado.',
    ['Licencia de 4to grado', 'Certificado médico vigente', 'Conocer rutas de Mérida'], ['¿Tienes licencia de 4to grado vigente?']),
  v('v7', 'c2', 'Jefe(a) de Almacén', 'Mérida', 'Logística y Transporte', 'Presencial', [600, 800], 8, true,
    'Liderar equipo de 6 personas, control de kardex, recepción y despacho.',
    ['3+ años en almacén', 'Manejo de kardex', 'Liderazgo de equipos']),
  v('v8', 'c3', 'Barista', 'Maracay', 'Gastronomía y Turismo', 'Presencial', [220, 300], 2, false,
    'Preparación de bebidas de café de especialidad y atención en barra.',
    ['Experiencia como barista', 'Certificado de manipulación de alimentos']),
  v('v9', 'c4', 'Técnico(a) de Soporte IT', 'Maracaibo', 'Tecnología', 'Presencial', [450, 600], 1, false,
    'Soporte a usuarios, redes y mantenimiento de equipos en clientes corporativos.',
    ['TSU en Informática', 'Redes y cableado', 'Windows / Linux']),
  v('v10', 'c4', 'Desarrollador(a) Angular', 'Maracaibo', 'Tecnología', 'Remoto', [900, 1300], 5, true,
    'Desarrollo de aplicaciones web para clientes de la región. Equipo ágil.',
    ['2+ años con Angular y TypeScript', 'Git', 'Consumo de APIs REST']),
  v('v11', 'c5', 'Supervisor(a) de Tienda', 'Barquisimeto', 'Ventas y Comercial', 'Presencial', [550, 700], 3, false,
    'Supervisar equipo de ventas, inventario y cumplimiento de metas en tienda Barquisimeto.',
    ['Experiencia en retail', 'Manejo de personal', 'Metas comerciales']),
  v('v12', 'c1', 'Enfermero(a) Turno Noche', 'Valencia', 'Salud', 'Presencial', null, 9, false,
    'Atención de pacientes en área de emergencia. Turno 7pm a 7am.',
    ['Lic. o TSU en Enfermería', 'Bioseguridad', 'Disponibilidad nocturna']),
];

const applications: Application[] = [
  { id: 'p1', vacancyId: 'v1', candidateId: 'u1', status: 'entrevista', answers: ['Sí', 'No'], createdAt: ago(1), seenAt: ago(0.8), chatOpen: true },
  { id: 'p2', vacancyId: 'v3', candidateId: 'u1', status: 'visto', answers: ['Sí'], createdAt: ago(3), seenAt: ago(2.5), chatOpen: false },
  { id: 'p3', vacancyId: 'v1', candidateId: 'u2', status: 'revision', answers: ['Sí', 'Sí'], createdAt: ago(1), seenAt: ago(0.5), chatOpen: false },
  { id: 'p4', vacancyId: 'v1', candidateId: 'u4', status: 'enviado', answers: ['Sí', 'No'], createdAt: ago(0.6), chatOpen: false },
  { id: 'p5', vacancyId: 'v1', candidateId: 'u7', status: 'enviado', answers: ['No', 'Sí'], createdAt: ago(0.4), chatOpen: false },
  { id: 'p6', vacancyId: 'v2', candidateId: 'u3', status: 'visto', answers: ['Sí'], createdAt: ago(2), seenAt: ago(1), chatOpen: false },
  { id: 'p7', vacancyId: 'v3', candidateId: 'u7', status: 'revision', answers: ['Sí'], createdAt: ago(3), seenAt: ago(2), chatOpen: false },
];

export function seedDb(): Db {
  return {
    users: [...candidates, ...companies, admin],
    vacancies,
    applications,
    messages: [
      { id: 'm1', applicationId: 'p1', fromId: 'c5', text: 'Hola María Fernanda, nos gustó tu perfil. ¿Puedes venir a entrevista el jueves a las 10am en nuestra sede de Chacao?', at: ago(0.3) },
    ],
    notifications: [
      { id: 'n1', userId: 'u1', text: 'Grupo Ávila Retail te invitó a entrevista: Ejecutivo(a) de Ventas Corporativas', link: '/panel', at: ago(0.3), visibleAt: ago(0.3), read: false },
      { id: 'n2', userId: 'u1', text: 'Nueva vacante en Caracas: Cajero(a) – Tienda Sambil', link: '/empleos/v2', at: ago(2), visibleAt: ago(1), read: true },
    ],
    payments: [
      { id: 'pay1', userId: 'u3', plan: 'pro', months: 1, amountUsd: 2.99, amountBs: 360.3, reference: '458812', phone: '0424-000-0000', status: 'pendiente', createdAt: ago(0.1) },
    ],
  };
}
