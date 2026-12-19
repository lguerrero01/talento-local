import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { Role } from './core/models';
import { Store } from './core/store';

/** Espera a que Supabase restaure la sesión antes de decidir. */
const role = (...roles: Role[]): CanActivateFn => async () => {
  const store = inject(Store);
  const router = inject(Router);
  await store.ready;
  const user = store.user();
  if (!user) return router.parseUrl('/entrar');
  return roles.includes(user.role) || router.parseUrl('/');
};

export const routes: Routes = [
  { path: '', loadComponent: () => import('./pages/home').then((m) => m.Home), title: 'Talento Local · Empleo en tu ciudad' },
  { path: 'empleos', loadComponent: () => import('./pages/jobs').then((m) => m.Jobs) },
  { path: 'trabajo/:city', loadComponent: () => import('./pages/jobs').then((m) => m.Jobs) },
  { path: 'trabajo/:city/:area', loadComponent: () => import('./pages/jobs').then((m) => m.Jobs) },
  { path: 'empleos/:id', loadComponent: () => import('./pages/job-detail').then((m) => m.JobDetail) },
  { path: 'ats', loadComponent: () => import('./pages/ats-page').then((m) => m.AtsPage), title: 'Auditor ATS · Talento Local' },
  { path: 'planes', loadComponent: () => import('./pages/plans').then((m) => m.Plans), title: 'Planes · Talento Local' },
  { path: 'entrar', loadComponent: () => import('./pages/auth').then((m) => m.Auth), data: { mode: 'login' }, title: 'Entrar · Talento Local' },
  { path: 'registro', loadComponent: () => import('./pages/auth').then((m) => m.Auth), data: { mode: 'register' }, title: 'Crear cuenta · Talento Local' },
  { path: 'recuperar', loadComponent: () => import('./pages/auth').then((m) => m.Auth), data: { mode: 'forgot' }, title: 'Recuperar contraseña · Talento Local' },
  { path: 'restablecer', loadComponent: () => import('./pages/auth').then((m) => m.Auth), data: { mode: 'reset' }, title: 'Nueva contraseña · Talento Local' },
  { path: 'perfil', canActivate: [role('candidato')], loadComponent: () => import('./pages/onboarding').then((m) => m.Onboarding), title: 'Tu perfil · Talento Local' },
  { path: 'panel', canActivate: [role('candidato')], loadComponent: () => import('./pages/candidate-panel').then((m) => m.CandidatePanel), title: 'Mi panel · Talento Local' },
  { path: 'empresa', canActivate: [role('empresa')], loadComponent: () => import('./pages/company-panel').then((m) => m.CompanyPanel), title: 'Empresa · Talento Local' },
  { path: 'empresa/vacante/:id', canActivate: [role('empresa')], loadComponent: () => import('./pages/applicants').then((m) => m.Applicants), title: 'Postulantes · Talento Local' },
  { path: 'pago/:plan', canActivate: [role('candidato', 'empresa')], loadComponent: () => import('./pages/payment').then((m) => m.Payment), title: 'Pago Móvil · Talento Local' },
  { path: 'admin', canActivate: [role('admin')], loadComponent: () => import('./pages/admin').then((m) => m.Admin), title: 'Administración · Talento Local' },
  { path: '**', redirectTo: '' },
];
