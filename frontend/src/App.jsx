import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { ConfirmProvider } from './contexts/ConfirmContext';
import i18n from './i18n';
import translateDom, { observeDom } from './i18n/translateDom';

import Landing from './pages/Landing';
import Catalog from './pages/Catalog';
import VehicleDetail from './pages/VehicleDetail';
import HowItWorks from './pages/HowItWorks';
import Pricing from './pages/Pricing';
import Help from './pages/Help';
import BecomeOwner from './pages/BecomeOwner';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import SearchVehicles from './pages/client/SearchVehicles';
import OwnerDashboard from './pages/owner/OwnerDashboard';
import MyVehicles from './pages/owner/MyVehicles';
import AddVehicle from './pages/owner/AddVehicle';
import OwnerRequests from './pages/owner/OwnerRequests';
import OwnerRevenue from './pages/owner/OwnerRevenue';
import OwnerMessages from './pages/owner/OwnerMessages';
import AdminMessages from './pages/admin/AdminMessages';
import AdminNotifications from './pages/admin/AdminNotifications';
import OwnerNotifications from './pages/owner/OwnerNotifications';
import OwnerVehicleDetail from './pages/owner/OwnerVehicleDetail';

import VehicleAudit from './pages/owner/VehicleAudit';

import AdminDashboard from './pages/admin/AdminDashboard';
import AdminBookings from './pages/admin/AdminBookings';
import AdminBookingDetail from './pages/admin/AdminBookingDetail';
import AdminVehicleDetail from './pages/admin/AdminVehicleDetail';
import AdminPartners from './pages/admin/AdminPartners';
import AdminPartnerDetail from './pages/admin/AdminPartnerDetail';
import AdminDisputes from './pages/admin/AdminDisputes';
import AdminClients from './pages/admin/AdminClients';
import AdminClientDetail from './pages/admin/AdminClientDetail';
import AdminSettings from './pages/admin/AdminSettings';

import Finance from './pages/admin/Finance';
import AdminProfile from './pages/admin/AdminProfile';
import VehicleInspection from './pages/admin/VehicleInspection';
import ManageUsers from './pages/admin/ManageUsers';
import AdminControllers from './pages/admin/AdminControllers';
import AdminKyc from './pages/admin/AdminKyc';
import ControllerDashboard from './pages/controller/ControllerDashboard';
import ControllerInspections from './pages/controller/ControllerInspections';
import ControllerMessages from './pages/controller/ControllerMessages';
import ControllerNotifications from './pages/controller/ControllerNotifications';
import ControllerProfile from './pages/controller/ControllerProfile';
import CatalogManager from './pages/admin/CatalogManager';
import AgentsManager from './pages/admin/AgentsManager';
import AgentDetail from './pages/admin/AgentDetail';
import Profile from './pages/Profile';
import OP from './design/owner_profile';
import Settings from './pages/Settings';
import NotFound from './pages/NotFound';
import Disputes from './pages/admin/Disputes';
import ContactMessages from './pages/admin/ContactMessages';
import Newsletter from './pages/admin/Newsletter';
import NewsletterUnsubscribe from './pages/NewsletterUnsubscribe';
import LegalPages from './pages/LegalPages';
import BookingDetail from './pages/client/BookingDetail';
import Messaging from './pages/Messaging';
import Notifications from './pages/Notifications';
import ClientDashboard from './pages/client/ClientDashboard';
import MyBookings from './pages/client/MyBookings';
import Wallet from './pages/client/Wallet';
import Favorites from './pages/client/Favorites';
// VehicleDetailClient (ancienne fiche mock) n'est plus routée — voir Alias ci-dessous.
import D8 from './design/c8_notifications';
import DP from './design/driver_profile';
import Parametres from './design/Parametres';
import Revenue from './pages/Revenue';
import RentalRequests from './pages/owner/RentalRequests';
import AdminOwners from './pages/admin/AdminOwners';
import PlatformSettings from './pages/admin/PlatformSettings';
import MaintenanceBanner from './components/MaintenanceBanner';
import D1 from './design/c1_tableau_de_bord_client';
import D2s1 from './design/c2_tunnel_tape_1_r_capitulatif';
import D2s2i from './design/c2_tunnel_tape_2_paiement_solde_insuffisant';
import D2s2s from './design/c2_tunnel_tape_2_paiement_solde_suffisant';
import D2s3 from './design/c2_tunnel_tape_3_confirmation';
import D3 from './design/c3_mes_r_servations';
import D4 from './design/c4_d_tail_d_une_r_servation';
import D4mod from './design/c4_modification_reservation';
import D5 from './design/c5_portefeuille_et_caution';
import D6 from './design/c6_favoris';
import D7 from './design/c7_messagerie';
import D9 from './design/c9_profil_et_param_tres';
import D10 from './design/c10_aide';
import D11 from './design/c11_vehicule_detail';
import Referrals from './design/Referrals';
import DesignIndex from './design/DesignIndex';

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { isAuthenticated, user, isLoading } = useAuth();
  if (isLoading) return <div className="min-h-screen flex items-center justify-center"><div className="w-10 h-10 border-4 border-primary-600 border-t-transparent rounded-full animate-spin" /></div>;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user?.role)) return <Navigate to="/" replace />;
  return children;
};

// Rend la bonne interface selon le rôle : yves pour CLIENT,
// driver pour DRIVER (fallback yves), moko pour OWNER/ADMIN/CONTROLLER/INTERMEDIARY.
const RolePage = ({ yves, moko, driver }) => {
  const { user } = useAuth();
  if (user?.role === 'DRIVER') return driver || yves;
  if (user?.role === 'OWNER') return moko || yves;
  return yves;
};

const Guard = ({ roles, children }) => <ProtectedRoute allowedRoles={roles}>{children}</ProtectedRoute>;

// Anciennes URL (signets, emails déjà envoyés) -> chemin actuel, en conservant :id et la query string.
const Alias = ({ to }) => {
  const { search, hash } = useLocation();
  const params = useParams();
  const target = to.replace(/:(\w+)/g, (_, k) => params[k] || '');
  return <Navigate to={`${target}${search}${hash}`} replace />;
};
const LEGACY_ROUTES = [
  ['/catalog', '/Nos-vehicules'], ['/catalogue', '/Nos-vehicules'], ['/vehicules', '/Nos-vehicules'],
  ['/vehicle/:id', '/vehicule/:id'], ['/vehicles/:id', '/vehicule/:id'], ['/client/vehicle/:id', '/client/vehicule/:id'],
  ['/how-it-works', '/comment-ca-marche'], ['/pricing', '/tarifs'], ['/become-owner', '/devenir-proprietaire'],
  ['/contact', '/aide'], ['/cgu', '/terms'], ['/confidentialite', '/privacy'],
  ['/admin/bookings', '/admin/reservations'], ['/admin/bookings/:id', '/admin/reservations/:id'],
  ['/admin/disputes', '/admin/litiges'], ['/admin/owners', '/admin/partenaires'], ['/admin/drivers', '/admin/users'],
  ['/client/booking/:id', '/client/bookings/:id'], ['/client/vehicles', '/client/search'],
  ['/dashboard', '/client/dashboard'], ['/wallet', '/client/wallet'],
  ['/driver/*', '/'],
];

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/Nos-vehicules" element={<Catalog />} />
      <Route path="/catalog" element={<Catalog />} />
      <Route path="/how-it-works" element={<HowItWorks />} />
      <Route path="/pricing" element={<Pricing />} />
      <Route path="/become-owner" element={<BecomeOwner />} />
      <Route path="/vehicule/:id" element={<VehicleDetail />} />
      <Route path="/client/vehicule/:id" element={<Guard roles={['CLIENT']}><D11 /></Guard>} />
      <Route path="/comment-ca-marche" element={<HowItWorks />} />
      <Route path="/tarifs" element={<Pricing />} />
      <Route path="/aide" element={<Help />} />
      <Route path="/help" element={<Help />} />
      <Route path="/devenir-proprietaire" element={<BecomeOwner />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/terms" element={<LegalPages />} />
      <Route path="/privacy" element={<LegalPages />} />
      <Route path="/cookies" element={<LegalPages />} />

      <Route path="/client/dashboard" element={<Guard roles={['CLIENT']}><D1 /></Guard>} />
      <Route path="/client/search" element={<Guard roles={['CLIENT']}><SearchVehicles /></Guard>} />
      <Route path="/client/bookings" element={<Guard roles={['CLIENT']}><D3 /></Guard>} />
      <Route path="/client/booking/recap" element={<Guard roles={['CLIENT']}><D2s1 /></Guard>} />
      <Route path="/client/booking/paiement" element={<Guard roles={['CLIENT']}><D2s2s /></Guard>} />
      <Route path="/client/booking/paiement-insuffisant" element={<Guard roles={['CLIENT']}><D2s2i /></Guard>} />
      <Route path="/client/booking/confirmation" element={<Guard roles={['CLIENT']}><D2s3 /></Guard>} />
      <Route path="/client/settings" element={<Guard roles={['CLIENT']}><Parametres /></Guard>} />
      <Route path="/client/referrals" element={<Guard roles={['CLIENT']}><Referrals /></Guard>} />
      <Route path="/client/bookings/:id" element={<Guard roles={['CLIENT']}><D4 /></Guard>} />
      <Route path="/client/bookings/:id/modifier" element={<Guard roles={['CLIENT']}><D4mod /></Guard>} />
      <Route path="/client/bookings/:id/edit" element={<Guard roles={['CLIENT']}><D4mod /></Guard>} />
      <Route path="/client/favorites" element={<Guard roles={['CLIENT']}><D6 /></Guard>} />
      <Route path="/client/help" element={<Guard roles={['CLIENT']}><D10 /></Guard>} />
      <Route path="/client/wallet" element={<Guard roles={['CLIENT']}><D5 /></Guard>} />
      <Route path="/client/vehicle/:id" element={<Alias to="/client/vehicule/:id" />} />
      <Route path="/vehicles/:id" element={<Alias to="/vehicule/:id" />} />

      <Route path="/owner/dashboard" element={<Guard roles={['OWNER']}><OwnerDashboard /></Guard>} />
      <Route path="/owner/vehicles" element={<Guard roles={['OWNER']}><MyVehicles /></Guard>} />
      <Route path="/owner/vehicles/:id" element={<Guard roles={['OWNER']}><OwnerVehicleDetail /></Guard>} />
      <Route path="/owner/add-vehicle" element={<Guard roles={['OWNER']}><AddVehicle /></Guard>} />
      <Route path="/owner/edit-vehicle/:id" element={<Guard roles={['OWNER']}><AddVehicle /></Guard>} />
      <Route path="/owner/requests" element={<Guard roles={['OWNER']}><OwnerRequests /></Guard>} />
      <Route path="/owner/messages" element={<Guard roles={['OWNER']}><OwnerMessages /></Guard>} />
      <Route path="/owner/notifications" element={<Guard roles={['OWNER']}><OwnerNotifications /></Guard>} />
      <Route path="/owner/revenue" element={<Guard roles={['OWNER']}><OwnerRevenue /></Guard>} />
      <Route path="/owner/bookings/:id" element={<Guard roles={['OWNER']}><BookingDetail /></Guard>} />

      {/* Espace chauffeur masqué : les véhicules sont loués avec chauffeur,
          les chauffeurs sont gérés en interne (admin). */}
      {/* <Route path="/driver/dashboard" element={<Guard roles={['DRIVER']}><DD /></Guard>} />
      <Route path="/driver/courses/:id" element={<Guard roles={['DRIVER']}><DC /></Guard>} />
      <Route path="/driver/revenue" element={<Guard roles={['DRIVER']}><DR /></Guard>} />
      <Route path="/driver/application" element={<Guard><DriverApplicationForm /></Guard>} />
      <Route path="/driver/notifications" element={<Guard roles={['DRIVER']}><DDN /></Guard>} />
      <Route path="/driver/messages" element={<Guard roles={['DRIVER']}><D7 role="driver" /></Guard>} />
      <Route path="/driver/profile" element={<Guard roles={['DRIVER']}><DP /></Guard>} />
      <Route path="/driver/settings" element={<Guard roles={['DRIVER']}><Parametres role="driver" /></Guard>} /> */}

      <Route path="/admin/dashboard" element={<Guard roles={['ADMIN']}><AdminDashboard /></Guard>} />
      <Route path="/admin/bookings" element={<Guard roles={['ADMIN']}><AdminBookings /></Guard>} />
      <Route path="/admin/bookings/:id" element={<Guard roles={['ADMIN']}><AdminBookingDetail /></Guard>} />
      <Route path="/admin/owners" element={<Guard roles={['ADMIN']}><AdminPartners /></Guard>} />
      <Route path="/admin/disputes" element={<Guard roles={['ADMIN']}><AdminDisputes /></Guard>} />
      <Route path="/admin/newsletter" element={<Guard roles={['ADMIN']}><Newsletter /></Guard>} />
      <Route path="/admin/reservations" element={<Guard roles={['ADMIN']}><AdminBookings /></Guard>} />
      <Route path="/admin/reservations/:id" element={<Guard roles={['ADMIN']}><AdminBookingDetail /></Guard>} />
      <Route path="/admin/vehicles/:id" element={<Guard roles={['ADMIN']}><AdminVehicleDetail /></Guard>} />
      <Route path="/admin/partenaires" element={<Guard roles={['ADMIN']}><AdminPartners /></Guard>} />
      <Route path="/admin/partenaires/:id" element={<Guard roles={['ADMIN']}><AdminPartnerDetail /></Guard>} />
      <Route path="/admin/litiges" element={<Guard roles={['ADMIN']}><AdminDisputes /></Guard>} />
      <Route path="/admin/messages" element={<Guard roles={['ADMIN']}><AdminMessages /></Guard>} />
      <Route path="/admin/notifications" element={<Guard roles={['ADMIN']}><AdminNotifications /></Guard>} />
      <Route path="/admin/clients" element={<Guard roles={['ADMIN']}><AdminClients /></Guard>} />
      <Route path="/admin/clients/:id" element={<Guard roles={['ADMIN']}><AdminClientDetail /></Guard>} />
      {/* <Route path="/admin/drivers" element={<Guard roles={['ADMIN']}><DriverRecruitment /></Guard>} /> — masqué : recrutement chauffeur désactivé */}
      <Route path="/admin/kyc" element={<Guard roles={['ADMIN']}><AdminKyc /></Guard>} />
      <Route path="/admin/finance" element={<Guard roles={['ADMIN']}><Finance /></Guard>} />
      <Route path="/admin/profile" element={<Guard roles={['ADMIN']}><AdminProfile /></Guard>} />
      <Route path="/admin/inspections" element={<Guard roles={['ADMIN', 'CONTROLLER']}><VehicleInspection /></Guard>} />
      <Route path="/admin/users" element={<Guard roles={['ADMIN']}><ManageUsers /></Guard>} />
      <Route path="/admin/controleurs" element={<Guard roles={['ADMIN']}><AdminControllers /></Guard>} />
      <Route path="/admin/catalog" element={<Guard roles={['ADMIN']}><CatalogManager /></Guard>} />
      <Route path="/admin/agents" element={<Guard roles={['ADMIN']}><AgentsManager /></Guard>} />
      <Route path="/admin/agents/:id" element={<Guard roles={['ADMIN']}><AgentDetail /></Guard>} />
      <Route path="/admin/settings" element={<Guard roles={['ADMIN']}><AdminSettings /></Guard>} />
      <Route path="/admin/newsletter" element={<Guard roles={['ADMIN']}><Newsletter /></Guard>} />

      <Route path="/controller/dashboard" element={<Guard roles={['ADMIN', 'CONTROLLER']}><ControllerDashboard /></Guard>} />
      <Route path="/controller/inspections" element={<Guard roles={['ADMIN', 'CONTROLLER']}><ControllerInspections /></Guard>} />
      <Route path="/controller/messages" element={<Guard roles={['ADMIN', 'CONTROLLER']}><ControllerMessages /></Guard>} />
      <Route path="/controller/notifications" element={<Guard roles={['ADMIN', 'CONTROLLER']}><ControllerNotifications /></Guard>} />
      <Route path="/controller/settings" element={<Guard roles={['ADMIN', 'CONTROLLER']}><Parametres role="controller" /></Guard>} />
      <Route path="/controller/profile" element={<Guard roles={['ADMIN', 'CONTROLLER']}><ControllerProfile /></Guard>} />

      {/* Pages communes à tous les rôles connectés */}
      <Route path="/owner/profile" element={<Guard roles={['OWNER']}><OP /></Guard>} />
      <Route path="/owner/settings" element={<Guard roles={['OWNER']}><Parametres role="owner" /></Guard>} />

      {/* Pages communes à tous les rôles connectés */}
      <Route path="/profile" element={<Guard><RolePage yves={<D9 />} driver={<DP />} moko={<OP />} /></Guard>} />
      <Route path="/settings" element={<Guard><RolePage yves={<Parametres />} driver={<Parametres role="driver" />} moko={<Parametres role="owner" />} /></Guard>} />
      <Route path="/messages" element={<Guard roles={['CLIENT', 'DRIVER']}><D7 /></Guard>} />
      <Route path="/notifications" element={<Guard roles={['CLIENT', 'DRIVER']}><D8 /></Guard>} />

      <Route path="/newsletter/unsubscribe" element={<NewsletterUnsubscribe />} />
      {LEGACY_ROUTES.map(([from, to]) => <Route key={from} path={from} element={<Alias to={to} />} />)}

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

// Liens avec ancre (/aide#contact, /terms#annulation…) : défilement vers la section après rendu.
function ScrollToHash() {
  const { pathname, hash } = useLocation();
  React.useEffect(() => {
    if (!hash) return undefined;
    const id = setTimeout(() => {
      try { document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth' }); } catch { /* sélecteur invalide */ }
    }, 200);
    return () => clearTimeout(id);
  }, [pathname, hash]);
  return null;
}

function GlobalTranslate() {
  const { pathname, hash } = useLocation();
  React.useEffect(() => {
    if (!hash) return undefined;
    const timer = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }), 150);
    return () => clearTimeout(timer);
  }, [pathname, hash]);
  React.useEffect(() => {
    translateDom(document.body);
    const stop = observeDom(document.body);
    return stop;
  }, [pathname]);
  React.useEffect(() => {
    const onLang = () => translateDom(document.body);
    i18n.on('languageChanged', onLang);
    return () => i18n.off('languageChanged', onLang);
  }, []);
  return null;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ConfirmProvider>
          <Router>
            <GlobalTranslate />
            <ScrollToHash />
            <AppRoutes />
          </Router>
        </ConfirmProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
