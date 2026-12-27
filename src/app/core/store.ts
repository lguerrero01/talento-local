import { Injectable, computed, signal } from '@angular/core';
import { RealtimeChannel, createClient } from '@supabase/supabase-js';
import { CANDIDATE_PLANS, COMPANY_PLANS, CONFIG, DEFAULT_COUNTRY, HOME_BY_ROLE, PlanKey } from './config';
import {
  AppNotification, AppStatus, Application, AtsResult, CandidatePlan, CandidateProfile, CompanyInfo, CompanyPlan, Db,
  Message, PayMethod, Payment, Role, User, Vacancy,
} from './models';

const GUEST_SCANS_KEY = 'tl-guest-scans';
/** Último resultado ATS de un visitante: pasa a su perfil cuando crea la cuenta o entra. */
const GUEST_ATS_KEY = 'tl-guest-ats';
const EMPTY: Db = { users: [], vacancies: [], applications: [], messages: [], notifications: [], payments: [] };

function readGuestAts(): AtsResult | undefined {
  try {
    return JSON.parse(localStorage.getItem(GUEST_ATS_KEY) ?? 'null') ?? undefined;
  } catch {
    return undefined;
  }
}

function guestScans(): number {
  try {
    return Number(localStorage.getItem(GUEST_SCANS_KEY)) || 0;
  } catch {
    return 0;
  }
}

/** Datos de negocio que el admin edita (tabla settings); arrancan con los de config.ts. */
export type Settings = {
  pagoMovil: typeof CONFIG.pagoMovil;
  /** Vacíos = ese medio no se ofrece. */
  zinli: { correo: string; titular: string };
  binance: { payId: string; usuario: string };
  /** usuario = el de paypal.me (sin el enlace). */
  paypal: { correo: string; usuario: string };
  whatsapp: string;
  tasaBcv: number;
};
const DEFAULT_SETTINGS: Settings = {
  pagoMovil: CONFIG.pagoMovil, zinli: { correo: '', titular: '' }, binance: { payId: '', usuario: '' },
  paypal: { correo: '', usuario: '' },
  whatsapp: CONFIG.whatsapp, tasaBcv: CONFIG.tasaBcv,
};

export type PlanTable = { candidate: typeof CANDIDATE_PLANS; company: typeof COMPANY_PLANS };
const lim = (v: number | null) => (v == null ? Infinity : v);
/** Filas de la tabla plans sobre los valores por defecto de config.ts. */
export function toPlans(rows: any[]): PlanTable {
  const c = structuredClone({ candidate: CANDIDATE_PLANS, company: COMPANY_PLANS });
  for (const r of rows) {
    const base = { name: r.name, price: Number(r.price) };
    if (r.key in c.candidate) Object.assign(c.candidate[r.key as keyof PlanTable['candidate']], base, { applications: lim(r.applications), scans: lim(r.scans) });
    if (r.key in c.company)
      Object.assign(c.company[r.key as keyof PlanTable['company']], base, {
        vacancies: lim(r.vacancies), days: r.days ?? 30, visible: lim(r.visible),
        advancedSort: r.advanced_sort, talentSearch: r.talent_search, featured: r.featured,
      });
  }
  return c;
}

// ---------- filas de Supabase → modelos de la app ----------
// effective_plan lo calcula la base (plan vencido → gratis de su rol).
const toUser = (r: any): User => ({
  id: r.id, name: r.name, email: r.email, phone: r.phone, role: r.role, plan: r.effective_plan,
  planUntil: r.plan_until ?? undefined, createdAt: r.created_at, profile: r.profile ?? undefined, avatarUrl: r.avatar_url ?? undefined,
  company: r.company ?? undefined, atsScans: r.ats_scans, ats: r.ats ?? undefined,
});
const toCompany = (r: any): User => ({
  id: r.id, name: r.company?.name ?? '', email: '', phone: '', role: 'empresa', plan: r.plan, createdAt: '',
  company: r.company ?? undefined, atsScans: 0, avatarUrl: r.avatar_url ?? undefined,
});
const toVacancy = (r: any): Vacancy => ({
  id: r.id, companyId: r.company_id ?? '', companyName: r.company_name, title: r.title, country: r.country ?? DEFAULT_COUNTRY,
  region: r.region ?? undefined, city: r.city, area: r.area,
  modality: r.modality, salaryMin: r.salary_min ?? undefined, salaryMax: r.salary_max ?? undefined, description: r.description,
  requirements: r.requirements, questions: r.questions, createdAt: r.created_at, expiresAt: r.expires_at,
  featured: r.featured, active: r.active,
});
const toApplication = (r: any): Application => ({
  id: r.id, vacancyId: r.vacancy_id, candidateId: r.candidate_id, status: r.status, answers: r.answers,
  createdAt: r.created_at, seenAt: r.seen_at ?? undefined, chatOpen: r.chat_open, feedback: r.feedback ?? undefined,
});
const toMessage = (r: any): Message => ({ id: r.id, applicationId: r.application_id, fromId: r.from_id, text: r.text, at: r.at });
const toNotification = (r: any): AppNotification => ({
  id: r.id, userId: r.user_id, text: r.text, link: r.link, at: r.at, visibleAt: r.visible_at, read: r.read,
});
const toPayment = (r: any): Payment => ({
  id: r.id, method: r.method ?? 'pagomovil', userId: r.user_id, plan: r.plan, months: r.months, amountUsd: Number(r.amount_usd), amountBs: Number(r.amount_bs),
  reference: r.reference, phone: r.phone, status: r.status, createdAt: r.created_at,
});

type SbError = { message: string; code?: string };
const ERRORS: Record<string, string> = {
  invalid_credentials: 'Correo o contraseña incorrectos.',
  user_already_exists: 'Ese correo ya tiene una cuenta.',
  weak_password: 'La contraseña debe tener al menos 6 caracteres.',
  same_password: 'La contraseña nueva debe ser distinta de la anterior.',
  captcha_failed: 'No pudimos verificar que eres humano. Marca la casilla de nuevo.',
  over_request_rate_limit: 'Demasiados intentos. Espera un momento e intenta de nuevo.',
  over_email_send_rate_limit: 'Demasiados intentos. Espera un momento e intenta de nuevo.',
  '23505': 'Ya te postulaste a esta vacante.', // única postulación por vacante
};
/** Traduce los errores por código; los de los triggers ya vienen en español. */
const friendly = (e: SbError) =>
  ERRORS[e.code ?? ''] ?? (/fetch|load failed|network|abort/i.test(e.message) ? 'La conexión falló o está muy lenta. Revisa tu internet e intenta de nuevo.' : e.message);

const TIMEOUT_MS = 20_000;
/** fetch con límite de tiempo: en una red móvil colgada la app avisa en vez de esperar para siempre. Los archivos (storage) van sin límite. */
const timedFetch: typeof fetch = (input, init) => {
  if (String(input instanceof Request ? input.url : input).includes('/storage/v1/')) return fetch(input, init);
  const ctl = new AbortController();
  setTimeout(() => ctl.abort(), TIMEOUT_MS);
  return fetch(input, { ...init, signal: ctl.signal });
};

/**
 * Datos de la app sobre Supabase. Las reglas de negocio sensibles (límites de plan,
 * notificaciones, activación de planes) viven en triggers de la base: ver supabase/schema.sql.
 */
@Injectable({ providedIn: 'root' })
export class Store {
  // El lock por Navigator LockManager falla con zone.js; una sola pestaña de app no lo necesita.
  private readonly sb = createClient(CONFIG.supabaseUrl, CONFIG.supabaseKey, {
    auth: { lock: async (_name, _timeout, fn) => fn() },
    global: { fetch: timedFetch },
  });
  readonly db = signal<Db>(EMPTY);
  private readonly sessionId = signal<string | null>(null);
  readonly toast = signal<{ text: string; kind: 'ok' | 'error' } | null>(null);
  /** Se resuelve cuando ya se conoce la sesión y se cargaron los datos iniciales. */
  readonly ready: Promise<void>;
  /** true mientras se carga una sesión y sus datos (primera carga, entrar, salir): la UI muestra skeletons. */
  readonly loading = signal(true);
  /** Precios y límites vigentes (tabla plans); arranca con los valores de config.ts. */
  readonly plans = signal<PlanTable>({ candidate: CANDIDATE_PLANS, company: COMPANY_PLANS });
  readonly proPrice = computed(() => this.plans().candidate.pro.price);
  readonly settings = signal<Settings>(DEFAULT_SETTINGS);
  /** Pago Móvil siempre; Zinli y Binance solo si el admin cargó sus datos. */
  readonly payMethods = computed(() => {
    const st = this.settings();
    const on: Record<PayMethod, unknown> = { pagomovil: true, zinli: st.zinli.correo, binance: st.binance.payId, paypal: st.paypal.correo || st.paypal.usuario };
    return (Object.keys(on) as PayMethod[]).filter((k) => on[k]);
  });
  /** Postulaciones totales por vacante propia, incluidas las que el plan oculta. */
  readonly vacancyTotals = signal(new Map<string, number>());
  private refreshTimer?: ReturnType<typeof setTimeout>;
  private pending?: Promise<void>;
  private channel?: RealtimeChannel;
  /** CV que subió el visitante: no entra en localStorage, solo sobrevive en esta pestaña. */
  private guestFile?: File;
  private readonly guestAts = signal(readGuestAts());

  private readonly usersById = computed(() => new Map(this.db().users.map((u) => [u.id, u])));
  private readonly vacanciesById = computed(() => new Map(this.db().vacancies.map((v) => [v.id, v])));

  readonly user = computed(() => this.usersById().get(this.sessionId() ?? '') ?? null);
  readonly isPro = computed(() => this.user()?.plan === 'pro');
  readonly homeUrl = computed(() => {
    const u = this.user();
    if (!u) return '/';
    return u.role === 'candidato' && !u.profile ? '/perfil' : HOME_BY_ROLE[u.role];
  });

  readonly myNotifications = computed(() => {
    const id = this.sessionId();
    return this.db().notifications.filter((n) => n.userId === id).sort((a, b) => b.at.localeCompare(a.at));
  });
  readonly unread = computed(() => this.myNotifications().filter((n) => !n.read).length);

  constructor() {
    this.ready = this.sb.auth.getSession().then(({ data }) => this.setSession(data.session?.user.id ?? null));
    this.sb.auth.onAuthStateChange((_event, session) => void this.setSession(session?.user.id ?? null));
    void this.loadSettings();
  }

  /** Datos de cobro: cambian muy rara vez, se leen una vez por visita (y al guardarlos). */
  private async loadSettings() {
    const { data } = await this.sb.from('settings').select('key, value');
    this.settings.set({ ...DEFAULT_SETTINGS, ...Object.fromEntries((data ?? []).map((r) => [r.key, r.value])) });
  }

  /** Única vía para cambiar de sesión: recarga una vez aunque lleguen varios avisos con el mismo usuario. */
  private setSession(id: string | null): Promise<void> {
    if (this.pending && id === this.sessionId()) return this.pending;
    this.sessionId.set(id);
    this.listen(id);
    this.loading.set(true);
    // Al empezar cualquier sesión (contraseña, confirmación por correo, OAuth) se reclama el escaneo de visitante.
    // Va aparte: subir ese CV puede tardar y no debe frenar el registro ni la entrada.
    const pending = (this.pending = this.refresh().then(() => { if (id) void this.claimGuestAts(); }).finally(() => {
      if (this.pending === pending) this.loading.set(false);
    }));
    return pending;
  }

  /** Tiempo real solo con sesión: cualquier cambio visible para este usuario recarga los datos. */
  private listen(id: string | null) {
    if (this.channel) this.sb.removeChannel(this.channel);
    this.channel = undefined;
    if (!id) return;
    this.channel = this.sb.channel(`app-${id}`);
    for (const table of ['messages', 'notifications', 'applications']) {
      this.channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => this.scheduleRefresh());
    }
    this.channel.subscribe();
  }

  private scheduleRefresh() {
    clearTimeout(this.refreshTimer);
    this.refreshTimer = setTimeout(() => this.refresh(), 150);
  }

  /** Carga todo lo que las políticas RLS dejan ver a este usuario (volumen chico en el MVP). */
  async refresh() {
    const all = <T>(q: PromiseLike<{ data: any[] | null }>, map: (r: any) => T) => Promise.resolve(q).then((r) => (r.data ?? []).map(map));
    const logged = !!this.sessionId();
    const none = Promise.resolve([] as any[]);
    const [plans, totals, profiles, companies, vacancies, applications, messages, notifications, payments] = await Promise.all([
      Promise.resolve(this.sb.from('plans').select('*')).then((r) => r.data ?? []),
      logged ? all(this.sb.rpc('my_vacancy_totals') as any, (r): [string, number] => [r.vacancy_id, Number(r.total)]) : none,
      logged ? all(this.sb.from('profiles').select('*, effective_plan'), toUser) : none,
      all(this.sb.from('public_companies').select('*'), toCompany),
      all(this.sb.from('vacancies').select('*'), toVacancy),
      logged ? all(this.sb.from('applications').select('*'), toApplication) : none,
      logged ? all(this.sb.from('messages').select('*'), toMessage) : none,
      logged ? all(this.sb.from('notifications').select('*'), toNotification) : none,
      logged ? all(this.sb.from('payments').select('*'), toPayment) : none,
    ]);
    const known = new Set(profiles.map((p: User) => p.id));
    const logos = new Map([...companies, ...profiles].map((u) => [u.id, u.avatarUrl]));
    if (plans.length) this.plans.set(toPlans(plans));
    this.vacancyTotals.set(new Map(totals));
    this.db.set({
      users: [...profiles, ...companies.filter((c) => !known.has(c.id))],
      vacancies: vacancies.map((v) => ({ ...v, companyAvatar: logos.get(v.companyId) })),
      applications, messages, notifications, payments,
    });
  }

  /** Ejecuta una escritura, recarga y devuelve el error en español (o null). */
  private async write(op: PromiseLike<{ error: SbError | null }>): Promise<string | null> {
    const { error } = await op;
    if (error) return friendly(error);
    await this.refresh();
    return null;
  }

  /** Para acciones sin pantalla de error propia: muestra el error como aviso. */
  private async act(op: PromiseLike<{ error: SbError | null }>, ok?: string) {
    const err = await this.write(op);
    if (err) this.notify(err, 'error');
    else if (ok) this.notify(ok);
    return err;
  }

  notify(text: string, kind: 'ok' | 'error' = 'ok') {
    this.toast.set({ text, kind });
    setTimeout(() => this.toast.set(null), 3500);
  }

  planInfo(key: string): { name: string; price: number } | undefined {
    const { candidate, company } = this.plans();
    return { ...candidate, ...company }[key as PlanKey];
  }

  userById(id: string) {
    return this.usersById().get(id);
  }

  // ---------- Auth ----------
  async login(email: string, password: string, captchaToken?: string): Promise<string | null> {
    const { data, error } = await this.sb.auth.signInWithPassword({ email: email.trim(), password, options: { captchaToken } });
    if (error) return friendly(error);
    await this.setSession(data.user.id);
    return null;
  }

  async logout() {
    await this.sb.auth.signOut();
    await this.setSession(null);
  }

  async register(
    data: { name: string; email: string; phone: string; password: string; role: Role; company?: Omit<CompanyInfo, 'verified'> },
    captchaToken?: string,
  ): Promise<string | null> {
    const { data: res, error } = await this.sb.auth.signUp({
      email: data.email.trim(),
      password: data.password,
      options: {
        captchaToken,
        data: {
          name: data.name, phone: data.phone, role: data.role,
          company_name: data.company?.name, rif: data.company?.rif, city: data.company?.city,
          country: data.company?.country, region: data.company?.region,
        },
      },
    });
    if (error) return friendly(error);
    if (!res.session) return 'Revisa tu correo para confirmar la cuenta y luego entra.';
    await this.setSession(res.session.user.id);
    return this.user() ? null : 'Tu cuenta ya está creada, pero la conexión falló al abrirla. Recarga la página para continuar.';
  }

  /** Manda el enlace para elegir una contraseña nueva: abre /restablecer con una sesión de recuperación. */
  async sendPasswordReset(email: string, captchaToken?: string): Promise<string | null> {
    const redirectTo = new URL('restablecer', document.baseURI).href;
    const { error } = await this.sb.auth.resetPasswordForEmail(email.trim(), { redirectTo, captchaToken });
    return error ? friendly(error) : null;
  }

  /** Solo con sesión: la que abre el enlace del correo o la normal. */
  async updatePassword(password: string): Promise<string | null> {
    const { error } = await this.sb.auth.updateUser({ password });
    return error ? friendly(error) : null;
  }

  /** Logo de la empresa o foto del candidato, en el bucket público "avatars" (carpeta del usuario). */
  async uploadAvatar(file: File): Promise<string | null> {
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return 'Sube una imagen PNG, JPG o WebP.';
    if (file.size > 2 * 1024 * 1024) return 'La imagen debe pesar menos de 2 MB.';
    const id = this.sessionId()!;
    // Nombre nuevo en cada subida: la URL cambia y nadie ve la imagen vieja en caché.
    const path = `${id}/${Date.now()}.${file.type.split('/')[1]}`;
    const bucket = this.sb.storage.from('avatars');
    const { error } = await bucket.upload(path, file, { contentType: file.type, cacheControl: '31536000' });
    if (error) return friendly(error);
    const old = this.user()?.avatarUrl?.split('/avatars/')[1];
    const err = await this.write(this.sb.from('profiles').update({ avatar_url: bucket.getPublicUrl(path).data.publicUrl }).eq('id', id));
    if (!err && old) void bucket.remove([decodeURIComponent(old)]);
    return err;
  }

  saveProfile(profile: CandidateProfile) {
    return this.write(this.sb.from('profiles').update({ profile }).eq('id', this.sessionId()!));
  }

  // ---------- Vacantes ----------
  vacancy(id: string) {
    return this.vacanciesById().get(id);
  }

  readonly activeVacancies = computed(() => {
    const t = Date.now();
    return this.db()
      .vacancies.filter((v) => v.active && Date.parse(v.expiresAt) > t)
      .sort((a, b) => Number(b.featured) - Number(a.featured) || b.createdAt.localeCompare(a.createdAt));
  });

  readonly companyPlan = computed(() => this.plans().company[this.user()?.plan as CompanyPlan] ?? this.plans().company.emprendedor);

  readonly myVacancies = computed(() => this.activeVacancies().filter((v) => v.companyId === this.sessionId()));

  /** Total y sin ver por vacante, en una sola pasada. */
  readonly applicationCounts = computed(() => {
    const map = new Map<string, { total: number; fresh: number }>();
    for (const a of this.db().applications) {
      const c = map.get(a.vacancyId) ?? { total: 0, fresh: 0 };
      c.total++;
      if (a.status === 'enviado') c.fresh++;
      map.set(a.vacancyId, c);
    }
    for (const [id, total] of this.vacancyTotals()) (map.get(id) ?? map.set(id, { total: 0, fresh: 0 }).get(id)!).total = total;
    return map;
  });

  /** El trigger before_vacancy aplica el límite del plan, la duración y el destacado. */
  publishVacancy(data: Pick<Vacancy, 'title' | 'country' | 'region' | 'city' | 'area' | 'modality' | 'description' | 'requirements' | 'questions' | 'salaryMin' | 'salaryMax'>) {
    return this.write(
      this.sb.from('vacancies').insert({
        company_id: this.sessionId(), title: data.title, country: data.country, region: data.region || null, city: data.city,
        area: data.area, modality: data.modality,
        description: data.description, requirements: data.requirements, questions: data.questions,
        salary_min: data.salaryMin ?? null, salary_max: data.salaryMax ?? null,
      }),
    );
  }

  closeVacancy(id: string) {
    return this.setVacancyActive(id, false);
  }

  /** Empresa dueña o admin (moderación). */
  setVacancyActive(id: string, active: boolean) {
    return this.act(this.sb.from('vacancies').update({ active }).eq('id', id), active ? 'Vacante reactivada.' : 'Vacante cerrada.');
  }

  /** Solo admin (política vacancies_delete). Borra también sus postulaciones y mensajes. */
  deleteVacancies(ids: string[]): Promise<string | null> {
    const s = ids.length === 1 ? '' : 's';
    // Sin la política de borrado, RLS no da error: simplemente no borra nada.
    const op = this.sb.from('vacancies').delete().in('id', ids).select('id')
      .then(({ data, error }) => ({ error: error ?? (data?.length ? null : { message: 'No se borró ninguna vacante.' }) }));
    return this.act(op, `${ids.length} vacante${s} borrada${s}.`);
  }

  /** Solo admin: protect_profile impide que la empresa se verifique sola. */
  setCompanyVerified(id: string, verified: boolean) {
    const company = this.userById(id)?.company;
    if (!company) return Promise.resolve(null);
    return this.act(
      this.sb.from('profiles').update({ company: { ...company, verified } }).eq('id', id),
      verified ? 'Empresa verificada.' : 'Verificación retirada.',
    );
  }

  // ---------- Postulaciones ----------
  readonly myApplications = computed(() => {
    const id = this.sessionId();
    return this.db()
      .applications.filter((a) => a.candidateId === id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  });

  readonly applicationsThisMonth = computed(() => {
    const month = new Date().toISOString().slice(0, 7);
    return this.myApplications().filter((a) => a.createdAt.startsWith(month)).length;
  });

  readonly applicationLimit = computed(() => (this.plans().candidate[this.user()?.plan as CandidatePlan] ?? this.plans().candidate.free).applications);
  readonly applicationsLeft = computed(() => Math.max(0, this.applicationLimit() - this.applicationsThisMonth()));

  /** El trigger before_application aplica el límite mensual del plan gratis. */
  apply(vacancyId: string, answers: string[]) {
    return this.write(this.sb.from('applications').insert({ vacancy_id: vacancyId, candidate_id: this.sessionId(), answers }));
  }

  applicantsFor(vacancyId: string) {
    return this.db()
      .applications.filter((a) => a.vacancyId === vacancyId)
      .map((a) => ({ app: a, user: this.userById(a.candidateId) }))
      .filter((r): r is { app: Application; user: User } => !!r.user);
  }

  /** Búsqueda activa (Plan Corporativo), ordenada por puntaje ATS. */
  searchCandidates(city: string, area: string) {
    return this.db()
      .users.filter((u) => u.role === 'candidato' && u.profile && (!city || u.profile.city === city) && (!area || u.profile.area === area))
      .sort((a, b) => (b.ats?.total ?? 0) - (a.ats?.total ?? 0));
  }

  /** El trigger marca visto, abre el chat en entrevista y notifica al candidato. */
  setStatus(appId: string, status: AppStatus, ok?: string) {
    return this.act(this.sb.from('applications').update({ status }).eq('id', appId), ok);
  }

  /** La empresa abre el CV: se marca como visto si estaba enviado. */
  markSeen(appId: string) {
    const a = this.db().applications.find((x) => x.id === appId);
    if (a?.status === 'enviado') this.setStatus(appId, 'visto');
  }

  setFeedback(appId: string, feedback: string) {
    return this.act(this.sb.from('applications').update({ feedback }).eq('id', appId), 'Feedback guardado.');
  }

  openChat(appId: string) {
    return this.act(this.sb.from('applications').update({ chat_open: true }).eq('id', appId));
  }

  messagesFor(appId: string) {
    return this.db().messages.filter((m) => m.applicationId === appId).sort((a, b) => a.at.localeCompare(b.at));
  }

  sendMessage(appId: string, text: string) {
    return this.act(this.sb.from('messages').insert({ application_id: appId, from_id: this.sessionId(), text }));
  }

  markNotificationsRead() {
    if (!this.unread()) return;
    this.act(this.sb.from('notifications').update({ read: true }).eq('user_id', this.sessionId()!).eq('read', false));
  }

  // ---------- ATS ----------
  canScan(): boolean {
    const u = this.user();
    if (!u) return guestScans() < this.plans().candidate.free.scans;
    return u.atsScans < (this.plans().candidate[u.plan as CandidatePlan] ?? this.plans().candidate.free).scans;
  }

  /** Guarda el resultado y, si hay archivo, sube el CV al bucket privado para que la empresa lo vea. */
  async saveAts(result: AtsResult, file?: File) {
    const u = this.user();
    if (!u) {
      this.guestFile = file;
      try {
        localStorage.setItem(GUEST_SCANS_KEY, String(guestScans() + 1));
        localStorage.setItem(GUEST_ATS_KEY, JSON.stringify(result));
      } catch {}
      this.guestAts.set(result);
      return;
    }
    if (file) {
      const path = `${u.id}/cv.${file.name.split('.').pop()?.toLowerCase()}`;
      const { error } = await this.sb.storage.from('cvs').upload(path, file, { upsert: true, contentType: file.type || undefined });
      if (!error) result = { ...result, cvPath: path };
    }
    await this.act(this.sb.from('profiles').update({ ats: result, ats_scans: u.atsScans + 1 }).eq('id', u.id));
  }

  /** El resultado del usuario o, sin sesión, el del visitante en este navegador. */
  readonly lastAts = computed(() => (this.sessionId() ? this.user()?.ats : this.guestAts()));

  /** El candidato nuevo no pierde el escaneo que hizo como visitante (ni el CV, si sigue en esta pestaña). */
  private async claimGuestAts() {
    const r = this.guestAts();
    if (!r) return;
    const file = this.guestFile;
    // Se limpia antes de guardar: setSession puede repetirse y el escaneo se reclama una sola vez.
    this.guestAts.set(undefined);
    this.guestFile = undefined;
    localStorage.removeItem(GUEST_ATS_KEY);
    const u = this.user();
    if (u?.role === 'candidato' && !u.ats) await this.saveAts(r, file);
  }

  async openCv(path: string) {
    const { data, error } = await this.sb.storage.from('cvs').createSignedUrl(path, 300);
    if (error || !data) return this.notify('No se pudo abrir el CV.', 'error');
    window.open(data.signedUrl, '_blank', 'noopener');
  }

  // ---------- Avisos push ----------
  /** unsupported: el navegador no puede (iPhone fuera de la app instalada, por ejemplo). */
  readonly pushState = signal<'unsupported' | 'off' | 'on' | 'denied'>(
    'PushManager' in window && 'serviceWorker' in navigator ? 'off' : 'unsupported',
  );

  /** Mira si este navegador ya está suscrito (al abrir el panel). */
  async checkPush() {
    if (this.pushState() === 'unsupported') return;
    if (Notification.permission === 'denied') return this.pushState.set('denied');
    const reg = await navigator.serviceWorker.ready;
    this.pushState.set((await reg.pushManager.getSubscription()) ? 'on' : 'off');
  }

  /** Pide permiso, suscribe este navegador y guarda la suscripción para la Edge Function send-push. */
  async enablePush(): Promise<string | null> {
    if (this.pushState() === 'unsupported') return 'Tu navegador no admite avisos. En iPhone, primero agrega la app a la pantalla de inicio.';
    if ((await Notification.requestPermission()) !== 'granted') {
      this.pushState.set('denied');
      return 'Bloqueaste los avisos. Actívalos en los permisos del sitio de tu navegador.';
    }
    try {
      // La clave pública VAPID la da send-push (la genera ella misma la primera vez).
      const [reg, { data: key }] = await Promise.all([
        navigator.serviceWorker.ready,
        this.sb.functions.invoke<{ publicKey: string }>('send-push', { method: 'GET' }),
      ]);
      if (!key?.publicKey) return 'Los avisos todavía no están disponibles. Intenta más tarde.';
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key.publicKey });
      const { endpoint, keys } = sub.toJSON();
      const { error } = await this.sb.rpc('save_push_subscription', { sub_endpoint: endpoint, sub_p256dh: keys?.['p256dh'], sub_auth: keys?.['auth'] });
      if (error) {
        await sub.unsubscribe();
        return friendly(error);
      }
      this.pushState.set('on');
      return null;
    } catch {
      return 'No se pudieron activar los avisos en este navegador.';
    }
  }

  async disablePush() {
    const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (sub) {
      await this.sb.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
      await sub.unsubscribe();
    }
    this.pushState.set('off');
  }

  // ---------- Pagos ----------
  bs(usd: number) {
    return Math.round(usd * this.settings().tasaBcv * 100) / 100;
  }

  /** Solo admin (política settings_write). */
  async saveSettings(s: Partial<Settings>) {
    const rows = Object.entries(s).map(([key, value]) => ({ key, value }));
    // Settings no vive en db: no hace falta recargar todo.
    const { error } = await this.sb.from('settings').upsert(rows);
    const err = error ? friendly(error) : null;
    if (err) this.notify(err, 'error');
    else {
      this.settings.update((cur) => ({ ...cur, ...s }));
      this.notify('Datos guardados.');
    }
    return err;
  }

  requestPayment(p: Pick<Payment, 'method' | 'plan' | 'months' | 'amountUsd' | 'reference' | 'phone'>) {
    return this.write(
      this.sb.from('payments').insert({
        // Pago Móvil sin method: la columna tiene ese default (y así funciona aunque la base no esté migrada).
        user_id: this.sessionId(), ...(p.method !== 'pagomovil' && { method: p.method }), plan: p.plan, months: p.months, amount_usd: p.amountUsd, amount_bs: this.bs(p.amountUsd),
        reference: p.reference, phone: p.phone,
      }),
    );
  }

  readonly myPendingPayment = computed(() =>
    this.db().payments.find((p) => p.userId === this.sessionId() && p.status === 'pendiente'),
  );

  /** El trigger on_payment_update activa el plan y avisa al usuario. */
  resolvePayment(id: string, approve: boolean) {
    return this.act(
      this.sb.from('payments').update({ status: approve ? 'aprobado' : 'rechazado' }).eq('id', id),
      approve ? 'Pago aprobado: plan activado.' : 'Pago rechazado.',
    );
  }

  invite(candidateId: string, vacancyId: string) {
    return this.act(this.sb.rpc('invite_candidate', { candidate: candidateId, vacancy: vacancyId }), 'Invitación enviada.');
  }
}
