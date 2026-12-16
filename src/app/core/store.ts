import { Injectable, computed, signal } from '@angular/core';
import { CANDIDATE_PLANS, COMPANY_PLANS, CONFIG, FREE_APPLICATIONS, HOME_BY_ROLE, STATUS_LABEL } from './config';
import {
  AppStatus, AtsResult, CandidatePlan, CandidateProfile, CompanyInfo, CompanyPlan, Db, Payment, Role, User, Vacancy,
} from './models';
import { seedDb } from './seed';

const DB_KEY = 'tl-db-v2';
const SESSION_KEY = 'tl-session';
const GUEST_SCANS_KEY = 'tl-guest-scans';
const day = 86_400_000;
/** Alertas de vacantes: Pro al instante, gratis 24 h después. */
const FREE_ALERT_DELAY = day;

const uid = () => Math.random().toString(36).slice(2, 10);
const now = () => new Date().toISOString();

function load<T>(key: string, fallback: () => T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw) as T;
  } catch {}
  return fallback();
}

function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

function pushNotification(db: Db, userId: string, text: string, link: string, delayMs = 0) {
  db.notifications.push({
    id: uid(), userId, text, link, at: now(), visibleAt: new Date(Date.now() + delayMs).toISOString(), read: false,
  });
}

/** Un plan pago vencido vuelve al plan gratis de su rol. */
function expirePlans(db: Db): Db {
  const t = Date.now();
  for (const u of db.users) {
    if (u.planUntil && Date.parse(u.planUntil) < t) {
      u.plan = u.role === 'empresa' ? 'emprendedor' : 'free';
      u.planUntil = undefined;
    }
  }
  return db;
}

/**
 * Backend simulado en localStorage. La interfaz pública es la que tendrá
 * el servicio real (Supabase/Firebase) cuando exista.
 */
@Injectable({ providedIn: 'root' })
export class Store {
  readonly db = signal<Db>(expirePlans(load(DB_KEY, seedDb)));
  private readonly sessionId = signal<string | null>(load(SESSION_KEY, () => null));
  readonly toast = signal<{ text: string; kind: 'ok' | 'error' } | null>(null);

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
    const u = this.user();
    if (!u) return [];
    const t = Date.now();
    return this.db()
      .notifications.filter((n) => n.userId === u.id && Date.parse(n.visibleAt) <= t)
      .sort((a, b) => b.at.localeCompare(a.at));
  });
  readonly unread = computed(() => this.myNotifications().filter((n) => !n.read).length);

  private update(fn: (db: Db) => void) {
    const copy = structuredClone(this.db());
    fn(copy);
    this.db.set(copy);
    save(DB_KEY, copy);
  }

  notify(text: string, kind: 'ok' | 'error' = 'ok') {
    this.toast.set({ text, kind });
    setTimeout(() => this.toast.set(null), 3500);
  }

  resetDemo() {
    localStorage.removeItem(DB_KEY);
    this.db.set(seedDb());
    this.setSession(null);
  }

  userById(id: string) {
    return this.usersById().get(id);
  }

  // ---------- Auth ----------
  private setSession(id: string | null) {
    this.sessionId.set(id);
    save(SESSION_KEY, id);
  }

  login(email: string, password: string): User | null {
    const u = this.db().users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase() && x.password === password);
    if (u) this.setSession(u.id);
    return u ?? null;
  }

  logout() {
    this.setSession(null);
  }

  register(data: { name: string; email: string; phone: string; password: string; role: Role; company?: Omit<CompanyInfo, 'verified'> }): string | null {
    if (this.db().users.some((u) => u.email.toLowerCase() === data.email.toLowerCase())) {
      return 'Ese correo ya tiene una cuenta.';
    }
    const user: User = {
      id: uid(), name: data.name, email: data.email.trim(), phone: data.phone, password: data.password,
      role: data.role, plan: data.role === 'empresa' ? 'emprendedor' : 'free', createdAt: now(), atsScans: 0,
      company: data.company ? { ...data.company, verified: false } : undefined,
    };
    this.update((db) => db.users.push(user));
    this.setSession(user.id);
    return null;
  }

  saveProfile(profile: CandidateProfile) {
    const id = this.user()!.id;
    this.update((db) => (db.users.find((u) => u.id === id)!.profile = profile));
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

  readonly companyPlan = computed(() => COMPANY_PLANS[this.user()?.plan as CompanyPlan] ?? COMPANY_PLANS.emprendedor);

  readonly myVacancies = computed(() => this.activeVacancies().filter((v) => v.companyId === this.user()?.id));

  /** Total y sin ver por vacante, en una sola pasada. */
  readonly applicationCounts = computed(() => {
    const map = new Map<string, { total: number; fresh: number }>();
    for (const a of this.db().applications) {
      const c = map.get(a.vacancyId) ?? { total: 0, fresh: 0 };
      c.total++;
      if (a.status === 'enviado') c.fresh++;
      map.set(a.vacancyId, c);
    }
    return map;
  });

  publishVacancy(data: Omit<Vacancy, 'id' | 'companyId' | 'companyName' | 'createdAt' | 'expiresAt' | 'featured' | 'active'>): string | null {
    const u = this.user()!;
    const plan = this.companyPlan();
    if (this.myVacancies().length >= plan.vacancies) {
      return `Tu plan ${plan.name} permite ${plan.vacancies} vacante(s) activa(s). Mejora tu plan para publicar más.`;
    }
    const vac: Vacancy = {
      ...data, id: uid(), companyId: u.id, companyName: u.company!.name, createdAt: now(),
      expiresAt: new Date(Date.now() + plan.days * day).toISOString(), featured: plan.featured, active: true,
    };
    this.update((db) => {
      db.vacancies.push(vac);
      for (const c of db.users) {
        if (c.role !== 'candidato' || c.profile?.city !== vac.city || c.profile?.area !== vac.area) continue;
        pushNotification(db, c.id, `Nueva vacante en ${vac.city}: ${vac.title}`, `/empleos/${vac.id}`, c.plan === 'pro' ? 0 : FREE_ALERT_DELAY);
      }
    });
    return null;
  }

  closeVacancy(id: string) {
    this.update((db) => (db.vacancies.find((v) => v.id === id)!.active = false));
  }

  // ---------- Postulaciones ----------
  readonly myApplications = computed(() => {
    const u = this.user();
    if (!u) return [];
    return this.db()
      .applications.filter((a) => a.candidateId === u.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  });

  readonly applicationsThisMonth = computed(() => {
    const month = new Date().toISOString().slice(0, 7);
    return this.myApplications().filter((a) => a.createdAt.startsWith(month)).length;
  });

  readonly applicationLimit = computed(() => CANDIDATE_PLANS[(this.user()?.plan as CandidatePlan) ?? 'free']?.applications ?? FREE_APPLICATIONS);
  readonly applicationsLeft = computed(() => Math.max(0, this.applicationLimit() - this.applicationsThisMonth()));

  apply(vacancyId: string, answers: string[]): string | null {
    const u = this.user()!;
    if (this.myApplications().some((a) => a.vacancyId === vacancyId)) return 'Ya te postulaste a esta vacante.';
    if (this.applicationsLeft() <= 0) return `Llegaste al límite de ${FREE_APPLICATIONS} postulaciones del mes. Hazte Pro para postularte sin límite.`;
    this.update((db) =>
      db.applications.push({ id: uid(), vacancyId, candidateId: u.id, status: 'enviado', answers, createdAt: now(), chatOpen: false }),
    );
    return null;
  }

  applicantsFor(vacancyId: string) {
    return this.db()
      .applications.filter((a) => a.vacancyId === vacancyId)
      .map((a) => ({ app: a, user: this.userById(a.candidateId)! }));
  }

  /** Búsqueda activa (Plan Corporativo), ordenada por puntaje ATS. */
  searchCandidates(city: string, area: string) {
    return this.db()
      .users.filter((u) => u.role === 'candidato' && u.profile && (!city || u.profile.city === city) && (!area || u.profile.area === area))
      .sort((a, b) => (b.ats?.total ?? 0) - (a.ats?.total ?? 0));
  }

  setStatus(appId: string, status: AppStatus) {
    this.update((db) => {
      const a = db.applications.find((x) => x.id === appId)!;
      if (a.status === status) return;
      a.status = status;
      if (status !== 'enviado' && !a.seenAt) a.seenAt = now();
      if (status === 'entrevista') a.chatOpen = true;
      const vac = db.vacancies.find((v) => v.id === a.vacancyId)!;
      pushNotification(db, a.candidateId, `${vac.companyName}: tu postulación a "${vac.title}" pasó a ${STATUS_LABEL[status]}`, '/panel');
    });
  }

  /** La empresa abre el CV: se marca como visto si estaba enviado. */
  markSeen(appId: string) {
    const a = this.db().applications.find((x) => x.id === appId);
    if (a?.status === 'enviado') this.setStatus(appId, 'visto');
  }

  setFeedback(appId: string, feedback: string) {
    this.update((db) => (db.applications.find((x) => x.id === appId)!.feedback = feedback));
  }

  openChat(appId: string) {
    this.update((db) => (db.applications.find((x) => x.id === appId)!.chatOpen = true));
  }

  messagesFor(appId: string) {
    return this.db().messages.filter((m) => m.applicationId === appId).sort((a, b) => a.at.localeCompare(b.at));
  }

  sendMessage(appId: string, text: string) {
    const u = this.user()!;
    this.update((db) => {
      db.messages.push({ id: uid(), applicationId: appId, fromId: u.id, text, at: now() });
      const a = db.applications.find((x) => x.id === appId)!;
      const vac = db.vacancies.find((v) => v.id === a.vacancyId)!;
      const fromCompany = u.role === 'empresa';
      pushNotification(db, fromCompany ? a.candidateId : vac.companyId, `Nuevo mensaje de ${fromCompany ? vac.companyName : u.name}`,
        fromCompany ? '/panel' : `/empresa/vacante/${vac.id}`);
    });
  }

  markNotificationsRead() {
    if (!this.unread()) return;
    const id = this.user()?.id;
    this.update((db) => db.notifications.forEach((n) => n.userId === id && (n.read = true)));
  }

  // ---------- ATS ----------
  canScan(): boolean {
    const u = this.user();
    if (!u) return load(GUEST_SCANS_KEY, () => 0) < CANDIDATE_PLANS.free.scans;
    return u.atsScans < CANDIDATE_PLANS[(u.plan as CandidatePlan) ?? 'free'].scans;
  }

  saveAts(result: AtsResult) {
    const u = this.user();
    if (!u) {
      save(GUEST_SCANS_KEY, load(GUEST_SCANS_KEY, () => 0) + 1);
      return;
    }
    this.update((db) => {
      const x = db.users.find((y) => y.id === u.id)!;
      x.atsScans++;
      x.ats = result;
    });
  }

  // ---------- Pagos ----------
  bs(usd: number) {
    return Math.round(usd * CONFIG.tasaBcv * 100) / 100;
  }

  requestPayment(p: Pick<Payment, 'plan' | 'months' | 'amountUsd' | 'reference' | 'phone'>) {
    const u = this.user()!;
    this.update((db) =>
      db.payments.push({ ...p, id: uid(), userId: u.id, amountBs: this.bs(p.amountUsd), status: 'pendiente', createdAt: now() }),
    );
  }

  readonly myPendingPayment = computed(() =>
    this.db().payments.find((p) => p.userId === this.user()?.id && p.status === 'pendiente'),
  );

  resolvePayment(id: string, approve: boolean) {
    this.update((db) => {
      const p = db.payments.find((x) => x.id === id)!;
      p.status = approve ? 'aprobado' : 'rechazado';
      const u = db.users.find((x) => x.id === p.userId)!;
      if (approve) {
        u.plan = p.plan;
        u.planUntil = new Date(Date.now() + p.months * 30 * day).toISOString();
      }
      pushNotification(db, u.id, approve ? '¡Pago confirmado! Tu plan ya está activo.' : 'No pudimos verificar tu Pago Móvil. Revisa la referencia e intenta de nuevo.', '/planes');
    });
  }

  invite(candidateId: string, vacancyId: string) {
    const vac = this.vacancy(vacancyId)!;
    this.update((db) => pushNotification(db, candidateId, `${vac.companyName} te invita a postularte: ${vac.title}`, `/empleos/${vac.id}`));
  }
}
