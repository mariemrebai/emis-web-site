import { Routes } from '@angular/router';
import { adminGuard } from './core/auth.service';
import { HomeComponent } from './public/home.component';
import { PublicLayoutComponent } from './public/layout.component';

const SITE = 'EMIS – Électricité, Maintenance, Installations, Services | Sfax, Tunisie';

export const routes: Routes = [
  {
    path: '',
    component: PublicLayoutComponent,
    children: [
      { path: '', component: HomeComponent, title: SITE },
      { path: 'offres', loadComponent: () => import('./public/offres-page.component').then((m) => m.OffresPageComponent), title: 'Stages et emplois | EMIS' },
      { path: 'contact', loadComponent: () => import('./public/contact-page.component').then((m) => m.ContactPageComponent), title: 'Contact | EMIS' },
      { path: 'devis', loadComponent: () => import('./public/devis-page.component').then((m) => m.DevisPageComponent), title: 'Demande de devis gratuit | EMIS' },
    ],
  },
  { path: 'admin/connexion', loadComponent: () => import('./admin/login.component').then((m) => m.LoginComponent), title: 'Connexion | Admin EMIS' },
  {
    path: 'admin',
    canActivate: [adminGuard],
    loadComponent: () => import('./admin/admin-layout.component').then((m) => m.AdminLayoutComponent),
    children: [
      { path: '', loadComponent: () => import('./admin/dashboard.component').then((m) => m.DashboardComponent), title: 'Tableau de bord | Admin EMIS' },
      { path: 'offres', loadComponent: () => import('./admin/offers-admin.component').then((m) => m.OffersAdminComponent), title: 'Offres | Admin EMIS' },
      { path: 'candidatures', loadComponent: () => import('./admin/applications-admin.component').then((m) => m.ApplicationsAdminComponent), title: 'Candidatures | Admin EMIS' },
      { path: 'devis', loadComponent: () => import('./admin/quotes-admin.component').then((m) => m.QuotesAdminComponent), title: 'Devis | Admin EMIS' },
      { path: 'references', loadComponent: () => import('./admin/references-admin.component').then((m) => m.ReferencesAdminComponent), title: 'Références | Admin EMIS' },
      { path: 'secteurs', loadComponent: () => import('./admin/sectors-admin.component').then((m) => m.SectorsAdminComponent), title: 'Secteurs | Admin EMIS' },
      { path: 'coordonnees', loadComponent: () => import('./admin/contact-admin.component').then((m) => m.ContactAdminComponent), title: 'Coordonnées et logo | Admin EMIS' },
    ],
  },
  { path: '**', redirectTo: '' },
];
