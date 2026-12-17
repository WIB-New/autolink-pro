import {
  Search, Car, CreditCard, Route, ShieldCheck, BadgeCheck,
  Wallet, Headphones, Timer, FileCheck, Award,
} from 'lucide-react';
import { CATALOG_VEHICLES } from '../../utils/carImages';
import { normalizeVehicle } from '../../utils/vehicleMeta';

/* ────────────────────────────────────────────────
   IMAGES — Unsplash (libres, haute résolution)
──────────────────────────────────────────────── */
export const IMG = {
  hero:         'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1200&q=90',
  standConfort: 'https://images.unsplash.com/photo-1621007947382-bb3c3994e3fb?auto=format&fit=crop&w=600&q=80',
  standBusiness:'https://images.unsplash.com/photo-1555215695-3004980ad54e?auto=format&fit=crop&w=600&q=80',
  standPremium: 'https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?auto=format&fit=crop&w=600&q=80',
  standLuxe:    'https://images.unsplash.com/photo-1563720223185-11003d516935?auto=format&fit=crop&w=600&q=80',
};

/* ────────────────────────────────────────────────
   DONNÉES DE LA LANDING
──────────────────────────────────────────────── */
export const APK_URL = '/downloads/autolink-pro.apk';

export const NAV_LINKS = [
  { label: 'Accueil',             href: '/' },
  { label: 'Nos véhicules',           href: '/Nos-vehicules' },
  { label: 'Comment ça marche',   href: '/comment-ca-marche' },
  { label: 'Tarifs',              href: '/tarifs' },
  // { label: 'Devenir propriétaire',href: '/devenir-proprietaire' },
  { label: 'Aide',                href: '/aide' },
];

export const STANDINGS = [
  { id: 'basic',    img: IMG.standConfort,  name: 'Citadines Agiles',    price: '25 000', desc: 'Compactes et économiques : la solution maligne pour vos rendez-vous et courses en ville.' },
  { id: 'standard', img: IMG.standBusiness, name: 'Berlines Spacieuses', price: '35 000', desc: 'Confort haut de gamme et coffre généreux, au juste prix — la référence des trajets professionnels et familiaux.' },
  { id: 'premium',  img: IMG.standPremium,  name: 'SUV & 4x4 Confort',   price: '55 000', desc: 'Puissance, garde au sol et tenue de route : conçus pour l\'interurbain, les pistes et les longues distances.' },
  { id: 'gold',     img: IMG.standLuxe,     name: 'Prestige & Cortège',  price: '95 000', desc: 'Véhicules d\'exception, vitres teintées et chauffeur en tenue — pour vos mariages, réceptions et protocoles.' },
];

// Sélection mise en avant sur l'accueil (ids issus de CATALOG_VEHICLES)
const FEATURED_IDS = [25, 31, 57, 69, 34, 76, 51, 30];
export const FLEET = FEATURED_IDS
  .map(id => CATALOG_VEHICLES.find(v => v.id === id))
  .filter(Boolean)
  .map(normalizeVehicle);

export const FORMULES = [
  {
    name: '3H Express', price: '15 000', unit: 'FCFA',
    desc: 'Vos rendez-vous en ville, sans attendre',
    feats: ['3 heures de location', 'Chauffeur professionnel inclus', 'Carburant urbain inclus', 'Rendez-vous, courses et démarches'],
  },
  {
    name: '8H Journée', price: '25 000', unit: 'FCFA', popular: true,
    desc: 'Une journée entière, à votre rythme',
    feats: ['8 heures de location', 'Chauffeur professionnel inclus', 'Déplacements illimités en ville', 'La formule préférée de nos clients'],
  },
  {
    name: '24H+ Libre', price: '30 000', unit: 'FCFA',
    desc: 'Une à plusieurs journées, en toute liberté',
    feats: ['Chauffeur professionnel inclus', 'Urbain & interurbain', 'Kilométrage adapté à votre trajet', 'Tarif dégressif dès 3 jours'],
  },
  {
    name: 'Week-end', price: '50 000', unit: 'FCFA',
    desc: 'Du vendredi au dimanche, l\'esprit léger',
    feats: ['2 à 3 jours avec chauffeur', 'Idéal escapades & événements', 'Assistance 24/7 incluse', 'Assurance tous risques'],
  },
];

export const ETAPES = [
  { icon: Search,     title: 'Recherchez',   desc: 'Dates, lieux de départ et de retour : comparez en un clin d\'œil les véhicules vérifiés disponibles près de chez vous.' },
  { icon: Car,        title: 'Choisissez',   desc: 'Citadine, berline, SUV ou prestige : sélectionnez le véhicule et la formule qui correspondent à votre besoin et à votre budget.' },
  { icon: CreditCard, title: 'Réservez',     desc: 'Confirmez en ligne en 2 minutes et payez avec le mode qui vous arrange : Mobile Money, carte bancaire, espèces ou virement.' },
  { icon: Route,      title: 'Laissez-vous conduire', desc: 'Votre chauffeur certifié vous prend en charge à l\'heure et au lieu convenus — vous n\'avez plus qu\'à profiter du trajet.' },
];

export const AVANTAGES = [
  { icon: ShieldCheck, title: 'Véhicules inspectés',      desc: 'Chaque véhicule franchit une inspection technique complète avant d\'entrer dans notre catalogue — vous ne montez que dans des voitures fiables.' },
  { icon: BadgeCheck,  title: 'Chauffeurs certifiés',     desc: 'Professionnels formés, contrôlés et notés après chaque course. La discrétion et la courtoisie font partie du service.' },
  { icon: CreditCard,  title: 'Modes de paiement flexibles', desc: 'Mobile Money, carte bancaire, espèces, chèque ou virement : payez comme vous voulez — vos fonds sont sécurisés jusqu\'à la fin du trajet.' },
  { icon: Wallet,      title: 'Tarifs transparents',      desc: 'Le prix affiché est le prix payé : chauffeur, carburant urbain et assurance compris. Aucun frais caché, aucune surprise.' },
  { icon: Headphones,  title: 'Assistance 24/7',          desc: 'Une équipe locale joignable jour et nuit, avant, pendant et après votre location — en français comme en anglais.' },
  { icon: Timer,       title: 'Flexibilité totale',       desc: 'De 3 heures à plusieurs semaines : nos formules s\'adaptent à votre agenda, pas l\'inverse.' },
  { icon: FileCheck,   title: 'Assurance incluse',        desc: 'Passagers et véhicule sont couverts pendant toute la durée de la location, sans supplément.' },
  { icon: Award,       title: 'Excellence reconnue',      desc: '4,9/5 de moyenne sur plus de 3 400 locations réussies — la note de ceux qui nous font confiance chaque jour.' },
];

export const TEMOIGNAGES = [
  {
    name: 'Marlyse N.', city: 'Douala', initials: 'MN',
    text: 'Réservation bouclée en cinq minutes pour un mariage à Bonapriso. Chauffeur ponctuel, voiture impeccable, invités impressionnés. Je recommande sans réserve.',
  },
  {
    name: 'Jean-Paul E.', city: 'Yaoundé', initials: 'JP',
    text: 'AutoLink Pro est devenu mon réflexe pour tous mes déplacements professionnels. Le paiement par Orange Money simplifie tout, et je connais le prix avant de monter.',
  },
  {
    name: 'Sandrine K.', city: 'Douala', initials: 'SK',
    text: 'Un trajet interurbain parfait : véhicule confortable, chauffeur prudent et tarif annoncé respecté au centime près. On voyage enfin l\'esprit tranquille.',
  },
];

export const FAQS = [
  {
    q: 'Comment fonctionne la location de voiture avec chauffeur ?',
    a: 'Vous choisissez votre véhicule, vos dates et votre trajet en ligne. Un chauffeur professionnel certifié AutoLink Pro vous prend en charge à l\'heure convenue. Le chauffeur et le carburant urbain sont compris dans le tarif affiché — aucun supplément à prévoir.',
  },
  {
    q: 'Quels moyens de paiement acceptez-vous ?',
    a: 'Nos modes de paiement sont flexibles : MTN Mobile Money, Orange Money, carte bancaire, espèces, chèque ou virement. Votre paiement est sécurisé : les fonds sont conservés par la plateforme et ne sont reversés qu\'après la bonne fin de votre trajet.',
  },
  {
    q: 'Toutes les locations incluent-elles un chauffeur ?',
    a: 'Oui. Chaque véhicule AutoLink Pro est loué avec un chauffeur professionnel, pour votre sécurité et votre confort. Choisissez le véhicule et les dates, nous nous occupons de tout le reste.',
  },
  {
    q: 'Que se passe-t-il en cas de retard ou d\'imprévu ?',
    a: 'La modification est gratuite jusqu\'à 15 minutes avant le départ. En cas de retard de votre part, les 30 premières minutes d\'attente sont offertes. Notre assistance reste joignable 24h/24 et 7j/7.',
  },
  {
    q: 'Que couvre l\'assurance incluse dans le prix ?',
    a: 'Toutes nos locations incluent une assurance responsabilité civile et une couverture passagers. Les locations longue durée bénéficient d\'une assurance tous risques sans supplément.',
  },
  {
    q: 'Comment mettre mon véhicule en location sur AutoLink Pro ?',
    a: 'Votre véhicule est en bon état ? Inscrivez-vous comme partenaire : notre équipe l\'inspecte gratuitement, le photographie et le met en location. Vous êtes payé après chaque course, en toute transparence.',
  },
];
