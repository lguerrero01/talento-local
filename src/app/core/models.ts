import type { CANDIDATE_PLANS, COMPANY_PLANS, MODALITIES, STATUS_ORDER } from './config';

export type Role = 'candidato' | 'empresa' | 'admin';
export type CandidatePlan = keyof typeof CANDIDATE_PLANS;
export type CompanyPlan = keyof typeof COMPANY_PLANS;
export type Modality = (typeof MODALITIES)[number];
export type AppStatus = (typeof STATUS_ORDER)[number];

/** Ubicación: país, estado / provincia y ciudad (texto libre fuera de la lista venezolana). */
export interface Place {
  country?: string;
  region?: string;
  city: string;
}

export interface CandidateProfile extends Place {
  area: string;
  years: number;
  modality: Modality;
  availability: 'Inmediata' | '15 días' | '30 días';
  headline?: string;
}

export interface CompanyInfo extends Place {
  name: string;
  rif: string;
  verified: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: Role;
  plan: CandidatePlan | CompanyPlan;
  planUntil?: string;
  /** Foto del candidato o logo de la empresa (bucket público "avatars"). */
  avatarUrl?: string;
  createdAt: string;
  profile?: CandidateProfile;
  company?: CompanyInfo;
  atsScans: number;
  ats?: AtsResult;
}

export interface Vacancy {
  id: string;
  companyId: string;
  companyName: string;
  /** Logo de la empresa (se completa al cargar, desde public_companies). */
  companyAvatar?: string;
  title: string;
  country: string;
  region?: string;
  city: string;
  area: string;
  modality: Modality;
  salaryMin?: number;
  salaryMax?: number;
  description: string;
  requirements: string[];
  questions: string[];
  createdAt: string;
  expiresAt: string;
  featured: boolean;
  active: boolean;
}

export interface Application {
  id: string;
  vacancyId: string;
  candidateId: string;
  status: AppStatus;
  answers: string[];
  createdAt: string;
  seenAt?: string;
  chatOpen: boolean;
  feedback?: string;
}

export interface Message {
  id: string;
  applicationId: string;
  fromId: string;
  text: string;
  at: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  text: string;
  link: string;
  at: string;
  /** Free users get job alerts 24h later. */
  visibleAt: string;
  read: boolean;
}

export type PayMethod = 'pagomovil' | 'zinli' | 'binance' | 'paypal';

export interface Payment {
  id: string;
  method: PayMethod;
  userId: string;
  plan: CandidatePlan | CompanyPlan;
  months: number;
  amountUsd: number;
  amountBs: number;
  reference: string;
  phone: string;
  status: 'pendiente' | 'aprobado' | 'rechazado';
  createdAt: string;
}

export interface AtsCriterion {
  key: string;
  label: string;
  score: number;
  max: number;
  good: string[];
  fix: string[];
}

export interface AtsResult {
  total: number;
  max: number;
  criteria: AtsCriterion[];
  fileName: string;
  /** Ruta del CV en el bucket privado "cvs". */
  cvPath?: string;
  words: number;
  pages: number;
  area: string;
  at: string;
}

export interface Db {
  users: User[];
  vacancies: Vacancy[];
  applications: Application[];
  messages: Message[];
  notifications: AppNotification[];
  payments: Payment[];
}
