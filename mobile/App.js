// AutoLink Pro — Mobile App v3.2
// Production-Ready · All Roles · Real Images · No Emojis
// © 2025 AutoLink Technologies — Douala & Yaoundé

import React, { useState, useEffect, useContext, createContext, useRef, useCallback } from 'react';
import {
  View, Text as NativeText, StyleSheet, TouchableOpacity, ScrollView, FlatList,
  TextInput as NativeTextInput, StatusBar, ActivityIndicator, Alert,
  Platform, Dimensions, Animated, Modal, Switch, Image, ImageBackground,
  KeyboardAvoidingView, RefreshControl, Linking, Share,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { getModelPhoto } from './modelPhotos';
import { useFonts, Poppins_300Light, Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold, Poppins_900Black } from '@expo-google-fonts/poppins';

const fontWeights = { 300: 'Poppins_300Light', 400: 'Poppins_400Regular', 500: 'Poppins_500Medium', 600: 'Poppins_600SemiBold', 700: 'Poppins_700Bold', 800: 'Poppins_800ExtraBold', 900: 'Poppins_900Black', bold: 'Poppins_700Bold' };
const poppinsStyle = (style) => ({ fontFamily: fontWeights[StyleSheet.flatten(style)?.fontWeight] || 'Poppins_400Regular', fontWeight: 'normal' });
const Text = React.forwardRef(({ style, ...props }, ref) => <NativeText {...props} ref={ref} style={[style, poppinsStyle(style)]} />);
const TextInput = React.forwardRef(({ style, ...props }, ref) => <NativeTextInput {...props} ref={ref} style={[style, poppinsStyle(style)]} />);

// ─── POLICE POPPINS — chargée en assets, appliquée à tout Text/TextInput ─────
const POPPINS_FONTS = {
  'Poppins': require('./assets/fonts/Poppins-Regular.ttf'),
  'Poppins-Medium': require('./assets/fonts/Poppins-Medium.ttf'),
  'Poppins-SemiBold': require('./assets/fonts/Poppins-SemiBold.ttf'),
  'Poppins-Bold': require('./assets/fonts/Poppins-Bold.ttf'),
  'Poppins-ExtraBold': require('./assets/fonts/Poppins-ExtraBold.ttf'),
  'Poppins-Black': require('./assets/fonts/Poppins-Black.ttf'),
};
const POPPINS_WEIGHT = {
  bold: 'Poppins-Bold', 500: 'Poppins-Medium', 600: 'Poppins-SemiBold',
  700: 'Poppins-Bold', 800: 'Poppins-ExtraBold', 900: 'Poppins-Black',
};
// Injecte la famille Poppins sous le style du composant (le style reste prioritaire
// pour les icônes qui définissent leur propre fontFamily, ex. Ionicons).
const withPoppins = (style) => {
  const flat = StyleSheet.flatten(style) || {};
  return [{ fontFamily: POPPINS_WEIGHT[flat.fontWeight] || 'Poppins' }, style];
};
const patchTextFont = (Comp) => {
  if (!Comp?.prototype?.render || Comp.__poppinsPatched) return;
  const orig = Comp.prototype.render;
  Comp.prototype.render = function render(...args) {
    const saved = this.props;
    try {
      this.props = { ...saved, style: withPoppins(saved.style) };
      return orig.apply(this, args);
    } finally { this.props = saved; }
  };
  Comp.__poppinsPatched = true;
};
patchTextFont(Text);
patchTextFont(TextInput);

// ─── DIMENSIONS & CONSTANTS ───────────────────────────────────────────────────
const { width: SW, height: SH } = Dimensions.get('window');

const C = {
  primary: '#0D9488', primaryDark: '#0F766E', primaryLight: '#14B8A6',
  bg: '#F8FAFC', card: '#FFFFFF', border: '#E2E8F0',
  text: '#1E293B', muted: '#64748B', white: '#FFFFFF',
  success: '#10B981', warning: '#F59E0B', error: '#EF4444', info: '#3B82F6',
  dark: '#0F172A', overlay: 'rgba(0,0,0,0.55)',
};
const STATUS_COLOR = {
  approved: C.success, pending: C.warning, rented: C.info, completed: C.success,
  active: C.info, confirmed: C.primary, cancelled: C.error, disputed: C.error,
};
const STATUS_LABEL = {
  approved: 'Approuvé', pending: 'Attente paiement', rented: 'En location',
  completed: 'Terminé', active: 'En cours', confirmed: 'Confirmé', cancelled: 'Annulé', disputed: 'Litige',
};

// ─── API — backend partage web + mobile ────────────────────────────────────────
// En production : domaine de l'API Dokploy. En local : http://<IP-PC>:8000/api
const API_URL = 'https://api-autolink-pro.worldwide-international.business/api';
const WHATSAPP_URL = 'https://wa.me/237656789000?text='
  + encodeURIComponent("Bonjour AutoLink Pro, j'ai besoin d'aide avec l'application.");

const openWhatsApp = () => Linking.openURL(WHATSAPP_URL).catch(() => {});

const apiFetch = async (path, { method = 'GET', body, auth = true } = {}) => {
  const headers = { 'Content-Type': 'application/json' };
  if (auth) {
    const t = await AsyncStorage.getItem('al_access');
    if (t) headers.Authorization = `Bearer ${t}`;
  }
  const res = await fetch(`${API_URL}${path}`, {
    method, headers, body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401 && auth) throw Object.assign(new Error('unauthorized'), { status: 401 });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error('api_error'), { status: res.status, data });
  return data;
};

const api = {
  login:      (email, password) => apiFetch('/users/login/', { method: 'POST', body: { email, password }, auth: false }),
  google:     (profile)         => apiFetch('/users/google/', { method: 'POST', body: profile, auth: false }),
  otpRequest: (payload)         => apiFetch('/users/otp/request/', { method: 'POST', body: payload, auth: false }),
  otpVerify:  (email, code)     => apiFetch('/users/otp/verify/', { method: 'POST', body: { email, code }, auth: false }),
  register:   (payload)         => apiFetch('/users/register/', { method: 'POST', body: payload, auth: false }),
  me:         ()                => apiFetch('/users/me/'),
  vehicles:   ()                => apiFetch('/vehicles/?page_size=100', { auth: false }),
  facets:     ()                => apiFetch('/vehicles/facets/', { auth: false }),
  myVehicles: ()                => apiFetch('/vehicles/?mine=1&page_size=100'),
  bookings:   ()                => apiFetch('/bookings/?page_size=100'),
  newBooking: (payload)         => apiFetch('/bookings/', { method: 'POST', body: payload }),
  quote:      (payload)         => apiFetch('/bookings/quote/', { method: 'POST', body: payload }),
  setStatus:  (id, status)      => apiFetch(`/bookings/${id}/`, { method: 'PATCH', body: { status } }),
  stats:      ()                => apiFetch('/bookings/stats/'),
  users:      ()                => apiFetch('/users/?page_size=100'),
  setUser:    (id, payload)     => apiFetch(`/users/${id}/`, { method: 'PATCH', body: payload }),
  wallet:     ()                => apiFetch('/payments/wallet/'),
  topup:      (amount, method, phone) => apiFetch('/payments/wallet/topup/', { method: 'POST', body: { amount, method, phone } }),
  dispute:    (id, reason)      => apiFetch(`/bookings/${id}/dispute/`, { method: 'POST', body: { reason } }),
  resolve:    (id, decision)    => apiFetch(`/bookings/${id}/resolve-dispute/`, { method: 'POST', body: { decision } }),
  notifs:     ()                => apiFetch('/users/notifications/'),
  readNotifs: ()                => apiFetch('/users/notifications/read/', { method: 'POST' }),
};

const TIER_STYLE = {
  basic:      { label: 'Économique',    color: '#475569' },
  standard:   { label: 'Intermédiaire', color: '#2563EB' },
  premium:    { label: 'Premium',       color: '#7C3AED' },
  gold:       { label: 'Luxe',          color: '#D97706' },
  collection: { label: 'Super Luxe',    color: '#BE123C' },
};

const TOPUP_METHODS = [
  { id: 'mtn',    label: 'MTN MoMo',     color: '#FCD34D', icon: 'phone-portrait' },
  { id: 'orange', label: 'Orange Money', color: '#FB923C', icon: 'phone-portrait' },
  { id: 'senbid', label: 'SenBid',       color: '#14B8A6', icon: 'card' },
  { id: 'paybid', label: 'PayBid',       color: '#6366F1', icon: 'card' },
  { id: 'paypal', label: 'PayPal',       color: '#1D4ED8', icon: 'globe' },
  { id: 'stripe', label: 'Stripe',       color: '#7C3AED', icon: 'card' },
];

const IMG = {
  hero:    'https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=800&q=80',
  corolla: 'https://images.unsplash.com/photo-1621007947382-bb3c3994e3fb?w=500&q=80',
  tucson:  'https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?w=500&q=80',
  bmw5:    'https://images.unsplash.com/photo-1555215695-3004980ad54e?w=500&q=80',
  merGLE:  'https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?w=500&q=80',
  sportage:'https://images.unsplash.com/photo-1625047509168-a7026f36de04?w=500&q=80',
  evoque:  'https://images.unsplash.com/photo-1606016159991-dfe4f2746ad5?w=500&q=80',
  sprinter:'https://images.unsplash.com/photo-1567818735868-e71b99932e29?w=500&q=80',
  van:     'https://images.unsplash.com/photo-1544636331-e26879cd4d9b?w=500&q=80',
  d1:      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&q=80',
  d2:      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200&q=80',
  d3:      'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=200&q=80',
};

const RENTAL_TYPES = [
  { id:'3h',        label:'3 heures',    icon:'time-outline',     mult:0.15, minP:15000, km:100 },
  { id:'8h',        label:'8 heures',    icon:'sunny-outline',    mult:0.30, minP:25000, km:200 },
  { id:'24h',       label:'24 heures',   icon:'calendar-outline', mult:1.0,  minP:25000, km:300 },
  { id:'intercity', label:'Interurbain', icon:'navigate-outline', mult:1.5,  minP:60000, km:500 },
  { id:'longhaul',  label:'Longue durée',icon:'moon-outline',     mult:null, minP:0,     km:500 },
];

// ─── MOCK DATA — mêmes données que la version web ─────────────────────────────
const MOCK_VEHICLES = [
  { id:1, brand:'Toyota', model:'RAV4 AWD Hybrid', year:2022, category:'SUV', tier:'premium', seats:5, fuel:'Hybride', city:'Douala — Akwa', daily_rate:45000, rating:9.7, status:'approved', image_url:'https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=800&q=80', km_included_per_day:200, extra_km_rate:150 },
  { id:2, brand:'Porsche', model:'Panamera', year:2023, category:'Berline', tier:'collection', seats:5, fuel:'Hybride', city:'Douala — Bonanjo', daily_rate:250000, rating:9.8, status:'approved', image_url:'https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=800&q=80', km_included_per_day:300, extra_km_rate:600 },
  { id:3, brand:'Toyota', model:'Corolla', year:2021, category:'Berline', tier:'basic', seats:5, fuel:'Essence', city:'Yaoundé — Bastos', daily_rate:22000, rating:9.2, status:'approved', image_url:'https://images.unsplash.com/photo-1621007947382-bb3c3994e3fb?w=800&q=80', km_included_per_day:200, extra_km_rate:120 },
  { id:4, brand:'Mercedes', model:'Classe S 500', year:2023, category:'Berline', tier:'gold', seats:5, fuel:'Hybride', city:'Douala — Bonapriso', daily_rate:151200, rating:9.8, status:'approved', image_url:'https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?w=800&q=80', km_included_per_day:250, extra_km_rate:400 },
  { id:5, brand:'Toyota', model:'Land Cruiser Prado', year:2022, category:'SUV', tier:'premium', seats:7, fuel:'Diesel', city:'Douala — Bonabéri', daily_rate:75000, rating:9.6, status:'approved', image_url:'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?w=800&q=80', km_included_per_day:300, extra_km_rate:250 },
  { id:6, brand:'BMW', model:'X7', year:2023, category:'SUV', tier:'gold', seats:7, fuel:'Essence', city:'Yaoundé — Nkolbisson', daily_rate:130000, rating:9.6, status:'approved', image_url:'https://images.unsplash.com/photo-1555215695-3004980ad54e?w=800&q=80', km_included_per_day:250, extra_km_rate:350 },
  { id:7, brand:'Dacia', model:'Duster', year:2021, category:'SUV', tier:'basic', seats:5, fuel:'Diesel', city:'Douala — Deïdo', daily_rate:28000, rating:8.8, status:'approved', image_url:'https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=800&q=80', km_included_per_day:200, extra_km_rate:100 },
  { id:8, brand:'Kia', model:'Sorento', year:2021, category:'SUV', tier:'standard', seats:7, fuel:'Essence', city:'Douala — Bonanjo', daily_rate:48000, rating:9.0, status:'approved', image_url:'https://images.unsplash.com/photo-1555215695-3004980ad54e?w=800&q=80', km_included_per_day:250, extra_km_rate:180 },
];
const MOCK_BOOKINGS_CLIENT = [
  { id:'BK-0021', vehicle:'Toyota RAV4 AWD Hybrid 2022', type:'24 heures', amount:45000, status:'confirmed', date:'2024-10-28', endDate:'2024-10-29', driver:'Chauffeur AutoLink', driverType:'internal', escrow:'held', rawId:21 },
  { id:'BK-0018', vehicle:'Porsche Panamera 2023', type:'Interurbain', amount:250000, status:'completed', date:'2024-10-15', endDate:'2024-10-16', driver:'Sans chauffeur', driverType:'none', escrow:'released', rawId:18 },
  { id:'BK-0012', vehicle:'Mercedes Classe S 500 2023', type:'8 heures', amount:75600, status:'completed', date:'2024-09-30', endDate:'2024-09-30', driver:'Chauffeur du proprio', driverType:'owner', escrow:'released', rawId:12 },
];
const MOCK_NOTIFS_CLIENT = [
  { id:1, title:'Réservation confirmée', body:'Votre Toyota RAV4 est confirmée pour le 28/10 — prise en charge à 08h30.', time:'Il y a 5 min', read:false },
  { id:2, title:'Solde rechargé', body:'45 000 FCFA ajoutés via MTN MoMo.', time:'Il y a 2 h', read:false },
  { id:3, title:'Avis de retour', body:'Votre Porsche Panamera a été restituée. Location clôturée.', time:'Hier 16:20', read:true },
  { id:4, title:'Promo AutoLink', body:'–10% sur toutes les locations de 3+ jours ce week-end.', time:'Lun 09:00', read:true },
];
const MOCK_THREADS_CLIENT = [
  { id:1, name:"Chauffeur — Thomas K.", init:'T', color:'#0D9488', last:"Je serai là à 08h25 devant l'accueil.", time:'10:42', unread:1, msgs:[{from:'client',text:"Bonjour, vous êtes bien confirmé pour 08h30 Akwa ?",time:'10:38'},{from:'other',text:"Oui bonjour ! Je serai là à 08h25 devant l'accueil.",time:'10:40'},{from:'client',text:'Parfait merci !',time:'10:42'}] },
  { id:2, name:"AutoLink Pro — Support", init:'A', color:'#3B82F6', last:"Votre inspection du 28/10 a été validée.", time:'Hier', unread:0, msgs:[{from:'other',text:"Votre inspection du 28/10 a été validée. Bon voyage !",time:'Hier'}] },
];
const MOCK_VEHICLES_OWNER = [
  { id:10, name:'Toyota Corolla 2022', tier:'basic', daily_rate:22000, status:'approved', city:'Douala', image_url:'https://images.unsplash.com/photo-1621007947382-bb3c3994e3fb?w=800&q=80', rating:9.3 },
  { id:11, name:'Hyundai Tucson 2023', tier:'standard', daily_rate:45000, status:'rented', city:'Yaoundé', image_url:'https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?w=800&q=80', rating:9.7 },
  { id:12, name:'Kia Picanto 2021', tier:'basic', daily_rate:18000, status:'approved', city:'Douala', image_url:'https://images.unsplash.com/photo-1625047509168-a7026f36de04?w=800&q=80', rating:9.3 },
];
const MOCK_REQUESTS_OWNER = [
  { id:1, client:'Nadia Fouda', vehicle:'Kia Sorento', dates:'31/10 → 02/11', amount:144000, status:'pending' },
  { id:2, client:'Jules Mbappe', vehicle:'Hyundai Tucson', dates:'28/10 → 29/10', amount:45000, status:'confirmed' },
];
const MOCK_NOTIFS_OWNER = [
  { id:1, title:'Nouvelle demande de location', body:'Nadia Fouda souhaite louer votre Kia Sorento du 31/10 au 02/11 — Bonanjo.', time:'Il y a 12 min', read:false },
  { id:2, title:'Revenus disponibles', body:'45 000 FCFA ajoutés à votre solde — commission 10 % déduite.', time:'Il y a 1 h', read:false },
  { id:3, title:'Inspection validée', body:'Votre Toyota Corolla a passé le contrôle technique avec succès.', time:'Hier 16:20', read:true },
  { id:4, title:'Nouvel avis locataire', body:'Jules Mbappe a laissé une note de 4.8/5 sur votre Hyundai Tucson.', time:'Mar 12:05', read:true },
];
const MOCK_THREADS_OWNER = [
  { id:1, name:'Nadia Fouda', init:'N', color:'#0D9488', tag:'Locataire', last:'Bonjour, le point de remise convient pour 14h ?', time:'10:42', unread:2, msgs:[{from:'other',text:'Bonjour ! Le point de remise à Bonanjo convient pour 14h ?',time:'10:38'},{from:'me',text:'Oui parfait — carrefour Ndokoti à 14h.',time:'10:40'},{from:'other',text:'Super, merci ! Je prépare la réservation.',time:'10:42'}] },
  { id:2, name:'AutoLink Pro — Support', init:'A', color:'#3B82F6', tag:'Support', last:'Votre inspection du 28/10 a été validée.', time:'Hier', unread:0, msgs:[{from:'other',text:'Votre inspection du 28/10 a été validée.',time:'Hier'}] },
  { id:3, name:"Jules Mbappe", init:"J", color:"#F59E0B", tag:"Locataire", last:"Merci pour le véhicule, tout s'est bien passé.", time:"Mar", unread:0, msgs:[{from:"other",text:"Merci pour le véhicule, tout s'est bien passé.",time:"Mar"}] },
];










const fmtNum = n => n >= 1000000
  ? (n/1000000).toFixed(1).replace('.0','') + ' M F'
  : n >= 1000 ? (n/1000).toFixed(0) + ' K F'
  : n + ' F';
const fmtRate = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' F';

// ─── CONTEXTS ─────────────────────────────────────────────────────────────────
const AuthCtx = createContext(null);
const useAuth = () => useContext(AuthCtx);

// ─── COMMON COMPONENTS ────────────────────────────────────────────────────────
function Badge({ label, color = C.primary }) {
  return (
    <View style={{ backgroundColor: color + '22', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3 }}>
      <Text style={{ color, fontSize: 11, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

function Stars({ rating = 0, size = 14 }) {
  return (
    <View style={{ flexDirection: 'row', gap: 2 }}>
      {[1,2,3,4,5].map(i => (
        <Ionicons key={i} name={i <= Math.round(rating) ? 'star' : 'star-outline'}
          size={size} color="#FBBF24" />
      ))}
    </View>
  );
}

function SectionTitle({ title, action, onAction }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, marginTop: 4 }}>
      <Text style={{ fontSize: 15, fontWeight: '800', color: C.text }}>{title}</Text>
      {action && <TouchableOpacity onPress={onAction}><Text style={{ color: C.primary, fontWeight: '600', fontSize: 13 }}>{action}</Text></TouchableOpacity>}
    </View>
  );
}

function VehicleCard({ v, onPress }) {
  const avail = v.status === 'approved';
  return (
    <TouchableOpacity onPress={onPress} disabled={!avail} activeOpacity={0.88}
      style={{ backgroundColor:C.card, borderRadius:18, overflow:'hidden', marginBottom:14,
        shadowColor:'#000', shadowOpacity:0.08, shadowRadius:10, elevation:4, opacity:avail?1:0.65 }}>
      <View style={{ height:155, backgroundColor:'#CBD5E1' }}>
        <Image source={{ uri:v.image }} style={{ width:'100%', height:'100%' }} resizeMode="cover" />
        <View style={{ position:'absolute', top:0,left:0,right:0,bottom:0, backgroundColor:'rgba(0,0,0,0.1)' }} />
        <View style={{ position:'absolute', top:10, left:10, flexDirection:'row', gap:6 }}>
          <View style={{ backgroundColor:C.primary, borderRadius:20, paddingHorizontal:10, paddingVertical:4 }}>
            <Text style={{ color:'#fff', fontSize:11, fontWeight:'700' }}>{v.cat}</Text>
          </View>
          {v.tier && (
            <View style={{ backgroundColor:(TIER_STYLE[v.tier]?.color || C.primary), borderRadius:20, paddingHorizontal:10, paddingVertical:4 }}>
              <Text style={{ color:'#fff', fontSize:11, fontWeight:'700' }}>{TIER_STYLE[v.tier]?.label || v.tier}</Text>
            </View>
          )}
        </View>
        {v.reviews > 0 && (
          <View style={{ position:'absolute', top:10, right:10, backgroundColor:'rgba(0,0,0,0.45)',
            borderRadius:20, paddingHorizontal:8, paddingVertical:3, flexDirection:'row', alignItems:'center', gap:3 }}>
            <Ionicons name="star" size={11} color="#FBBF24" />
            <Text style={{ color:'#fff', fontSize:11, fontWeight:'700' }}>{v.rating}</Text>
          </View>
        )}
        {!avail && (
          <View style={{ position:'absolute', top:0,left:0,right:0,bottom:0, backgroundColor:'rgba(0,0,0,0.5)',
            alignItems:'center', justifyContent:'center' }}>
            <Text style={{ color:'#fff', fontWeight:'800', fontSize:14 }}>En location</Text>
          </View>
        )}
        <View style={{ position:'absolute', bottom:8, left:10 }}>
          <Text style={{ color:'rgba(255,255,255,0.85)', fontSize:10,
            fontFamily: Platform.OS==='ios'?'Courier':'monospace' }}>{v.plate}</Text>
        </View>
      </View>
      <View style={{ padding:14 }}>
        <Text numberOfLines={1} style={{ fontSize:15, fontWeight:'800', color:C.text, marginBottom:2 }}>{v.name}</Text>
        <Text style={{ fontSize:12, color:C.muted, marginBottom:8 }}>
          {v.fuel} · {v.seats} places · Score {v.score}/100
        </Text>
        <View style={{ backgroundColor:'#EFF6FF', borderRadius:10, padding:8, marginBottom:10 }}>
          <Text style={{ fontSize:11, color:C.info, fontWeight:'600' }}>
            {v.kmIncluded} km inclus · {v.kmRate} F/km supp.
          </Text>
        </View>
        <View style={{ flexDirection:'row', alignItems:'center', justifyContent:'space-between' }}>
          <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontSize:19, fontWeight:'900', color:C.primary, flexShrink:1, marginRight:8 }}>
            {v.rate.toLocaleString()}<Text style={{ fontSize:12, fontWeight:'400', color:C.muted }}> F/j</Text>
          </Text>
          <View style={{ backgroundColor:avail?C.primary:'#94A3B8', borderRadius:12,
            paddingHorizontal:14, paddingVertical:8 }}>
            <Text style={{ color:'#fff', fontWeight:'700', fontSize:13 }}>
              {avail ? 'Reserver' : 'Complet'}
            </Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}

function TabBar({ tabs, active, onPress }) {
  return (
    <View style={{ flexDirection:'row', backgroundColor:C.card, borderTopWidth:1, borderTopColor:C.border,
      paddingBottom: Platform.OS==='ios'?20:8, paddingTop:8 }}>
      {tabs.map(t => {
        const on = active === t.id;
        return (
          <TouchableOpacity key={t.id} style={{ flex:1, alignItems:'center', paddingVertical:4 }}
            onPress={() => onPress(t.id)}>
            <Ionicons name={on ? t.icon : t.icon+'-outline'} size={22} color={on?C.primary:C.muted} />
            <Text style={{ fontSize:10, marginTop:2, color:on?C.primary:C.muted, fontWeight:on?'700':'400' }}>
              {t.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

// ─── SPLASH + LOGIN ──────────────────────────────────────────────────────────────
function Splash({ onDone }) {
  useEffect(() => { const t = setTimeout(onDone, 2400); return () => clearTimeout(t); }, []);
  return (
    <LinearGradient colors={[C.dark, C.primaryDark, C.primary]}
      style={{ flex:1, justifyContent:'center', alignItems:'center' }}>
      <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />
      <View style={{ width:90, height:90, borderRadius:24, backgroundColor:'rgba(255,255,255,0.2)',
        alignItems:'center', justifyContent:'center', marginBottom:18 }}>
        <Ionicons name="car-sport" size={46} color="#fff" />
      </View>
      <Text style={{ color:'#fff', fontSize:30, fontWeight:'900', letterSpacing:-0.5 }}>AutoLink Pro</Text>
      <Text style={{ color:'rgba(255,255,255,0.7)', fontSize:16, marginTop:8 }}>Votre mobilité, notre mission</Text>
      <ActivityIndicator color="rgba(255,255,255,0.6)" size="large" style={{ position:'absolute', bottom:80 }} />
    </LinearGradient>
  );
}

function GoogleButton() {
  const { googleLogin } = useAuth();
  const [open, setOpen] = useState(false);
  const [gmail, setGmail] = useState('');
  const [gname, setGname] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!gmail.includes('@')) { Alert.alert('Requis', 'Entrez une adresse Gmail valide.'); return; }
    setBusy(true);
    const parts = gname.trim().split(/\s+/);
    const r = await googleLogin({ email: gmail, first_name: parts[0] || '', last_name: parts.slice(1).join(' ') || '', google_id: '' });
    setBusy(false);
    if (r.success) setOpen(false);
    else Alert.alert('Erreur', r.error || 'Connexion Google impossible.');
  };

  return (
    <>
      <TouchableOpacity onPress={() => setOpen(true)}
        style={{ borderWidth:1.5, borderColor:C.border, borderRadius:14, paddingVertical:13,
          flexDirection:'row', alignItems:'center', justifyContent:'center', gap:10, backgroundColor:C.card, marginTop:14 }}>
        <Ionicons name="logo-google" size={18} color="#DB4437" />
        <Text style={{ color:C.text, fontWeight:'700', fontSize:14 }}>Continuer avec Google</Text>
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="fade">
        <View style={{ flex:1, backgroundColor:'rgba(0,0,0,0.6)', justifyContent:'center', padding:24 }}>
          <View style={{ backgroundColor:C.bg, borderRadius:20, padding:20 }}>
            <View style={{ flexDirection:'row', alignItems:'center', justifyContent:'space-between', marginBottom:14 }}>
              <View style={{ flexDirection:'row', alignItems:'center', gap:8 }}>
                <Ionicons name="logo-google" size={20} color="#DB4437" />
                <Text style={{ fontWeight:'800', color:C.text, fontSize:15 }}>Compte Google</Text>
              </View>
              <TouchableOpacity onPress={() => setOpen(false)}><Ionicons name="close" size={24} color={C.muted} /></TouchableOpacity>
            </View>
            <Text style={{ fontSize:12, fontWeight:'600', color:C.muted, marginBottom:4 }}>Adresse Gmail</Text>
            <TextInput value={gmail} onChangeText={setGmail} placeholder="prenom.nom@gmail.com" placeholderTextColor={C.muted}
              keyboardType="email-address" autoCapitalize="none"
              style={{ borderWidth:1.5, borderColor:C.border, borderRadius:12, padding:12, backgroundColor:C.card, color:C.text, marginBottom:10 }} />
            <Text style={{ fontSize:12, fontWeight:'600', color:C.muted, marginBottom:4 }}>Nom complet (1ère connexion)</Text>
            <TextInput value={gname} onChangeText={setGname} placeholder="Prenom Nom" placeholderTextColor={C.muted}
              style={{ borderWidth:1.5, borderColor:C.border, borderRadius:12, padding:12, backgroundColor:C.card, color:C.text, marginBottom:14 }} />
            <TouchableOpacity onPress={submit} disabled={busy}
              style={{ backgroundColor:C.primary, borderRadius:12, paddingVertical:13, alignItems:'center' }}>
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={{ color:'#fff', fontWeight:'700' }}>Continuer</Text>}
            </TouchableOpacity>
            <Text style={{ color:C.muted, fontSize:10, textAlign:'center', marginTop:10 }}>
              Compte créé automatiquement si inexistant (role Client).
            </Text>
          </View>
        </View>
      </Modal>
    </>
  );
}

function LoginScreen() {
  const { login, register, otpVerify } = useAuth();
  const [email, setEmail] = useState('');
  const [pwd, setPwd] = useState('');
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'otp'
  const [reg, setReg] = useState({ firstName: '', lastName: '', phone: '' });
  const [otpStep, setOtpStep] = useState(1);
  const [otpCode, setOtpCode] = useState('');
  const [promo, setPromo] = useState(true); // popup campagne à l'ouverture

  const sendOtp = async () => {
    if (!email.includes('@')) { Alert.alert('Requis', 'Entrez une adresse email valide.'); return; }
    setLoading(true);
    try {
      await api.otpRequest({ email: email.trim(), first_name: reg.firstName.trim(), last_name: reg.lastName.trim() });
      setOtpStep(2);
    } catch (e) {
      Alert.alert('Envoi impossible', e.data?.detail || 'Verifiez votre connexion puis reessayez.');
    }
    setLoading(false);
  };

  const confirmOtp = async () => {
    if (otpCode.length !== 6) { Alert.alert('Code incomplet', 'Entrez le code a 6 chiffres.'); return; }
    setLoading(true);
    const r = await otpVerify(email.trim(), otpCode);
    setLoading(false);
    if (!r.success) Alert.alert('Connexion echouee', r.error);
  };

  const handle = async () => {
    if (!email || !pwd) { Alert.alert('Requis', 'Remplissez tous les champs.'); return; }
    setLoading(true);
    const r = await login({ email, password: pwd });
    setLoading(false);
    if (!r.success) Alert.alert('Connexion echouee', r.error);
  };

  const handleRegister = async () => {
    if (!email || !pwd || !reg.firstName || !reg.lastName) { Alert.alert('Requis', 'Remplissez tous les champs.'); return; }
    setLoading(true);
    const r = await register({ email, password: pwd, firstName: reg.firstName, lastName: reg.lastName, phone: reg.phone });
    if (!r.success) { setLoading(false); Alert.alert('Inscription echouee', r.error); return; }
    // Compte créé → envoi du code de validation par email, écran de saisie
    try {
      await api.otpRequest({ email: email.trim(), first_name: reg.firstName.trim(), last_name: reg.lastName.trim() });
      setOtpStep(2);
      setMode('otp');
      Alert.alert('Compte créé', 'Un code à 6 chiffres a été envoyé à ' + email.trim() + '. Entrez-le pour activer votre compte.');
    } catch (_) {
      Alert.alert('Compte créé', "Le code email n'a pas pu être envoyé — connectez-vous avec vos identifiants.");
    }
    setLoading(false);
  };


  return (
    <SafeAreaView style={{ flex:1, backgroundColor:C.primaryDark }}>
      <StatusBar barStyle="light-content" backgroundColor={C.dark} />
      <ScrollView contentContainerStyle={{ flexGrow:1, paddingBottom:40 }}>
        {/* Hero image */}
        <View style={{ height:200, backgroundColor:C.dark, overflow:'hidden' }}>
          <Image source={{ uri:IMG.hero }} style={{ width:'100%', height:'100%' }} resizeMode="cover" />
          <View style={{ position:'absolute', top:0,left:0,right:0,bottom:0, backgroundColor:'rgba(0,0,0,0.5)' }} />
          <View style={{ position:'absolute', top:0,left:0,right:0,bottom:0, justifyContent:'center', alignItems:'center' }}>
            <View style={{ width:72, height:72, borderRadius:20, backgroundColor:'rgba(255,255,255,0.2)',
              alignItems:'center', justifyContent:'center', marginBottom:12 }}>
              <Ionicons name="car-sport" size={38} color="#fff" />
            </View>
            <Text style={{ color:'#fff', fontSize:26, fontWeight:'900' }}>AutoLink Pro</Text>
            <Text style={{ color:'rgba(255,255,255,0.75)', fontSize:14, marginTop:4 }}>Votre véhicule avec chauffeur professionnel</Text>
          </View>
        </View>

        {/* Form */}
        <View style={{ backgroundColor:C.bg, borderTopLeftRadius:24, borderTopRightRadius:24,
          marginTop:-20, padding:24 }}>
          <Text style={{ fontSize:20, fontWeight:'800', color:C.text, marginBottom:20 }}>
            {mode === 'login' ? 'Connexion' : mode === 'register' ? 'Creer un compte' : 'Code par email'}
          </Text>

          {(mode === 'register' || (mode === 'otp' && otpStep === 1)) && (
            <>
              <View style={{ flexDirection:'row', gap:10 }}>
                <View style={{ flex:1 }}>
                  <Text style={{ fontSize:13, fontWeight:'600', color:C.muted, marginBottom:6 }}>Prenom</Text>
                  <TextInput value={reg.firstName} onChangeText={v => setReg(r => ({...r, firstName: v}))} placeholder="Marie"
                    placeholderTextColor={C.muted} style={{ borderWidth:1.5, borderColor:C.border, borderRadius:12, padding:13, fontSize:14, backgroundColor:C.card, color:C.text, marginBottom:12 }} />
                </View>
                <View style={{ flex:1 }}>
                  <Text style={{ fontSize:13, fontWeight:'600', color:C.muted, marginBottom:6 }}>Nom</Text>
                  <TextInput value={reg.lastName} onChangeText={v => setReg(r => ({...r, lastName: v}))} placeholder="Mballa"
                    placeholderTextColor={C.muted} style={{ borderWidth:1.5, borderColor:C.border, borderRadius:12, padding:13, fontSize:14, backgroundColor:C.card, color:C.text, marginBottom:12 }} />
                </View>
              </View>
              {mode === 'register' && (
                <>
                  <Text style={{ fontSize:13, fontWeight:'600', color:C.muted, marginBottom:6 }}>Telephone</Text>
                  <TextInput value={reg.phone} onChangeText={v => setReg(r => ({...r, phone: v}))} placeholder="+237 6XX XX XX XX"
                    placeholderTextColor={C.muted} keyboardType="phone-pad"
                    style={{ borderWidth:1.5, borderColor:C.border, borderRadius:12, padding:13, fontSize:14, backgroundColor:C.card, color:C.text, marginBottom:12 }} />
                </>
              )}
            </>
          )}

          {mode === 'otp' && otpStep === 2 ? (
            <>
              <View style={{ backgroundColor:C.primary+'10', borderRadius:12, padding:12, marginBottom:14, flexDirection:'row', alignItems:'center', gap:8 }}>
                <Ionicons name="mail" size={18} color={C.primary} />
                <Text style={{ color:C.text, fontSize:12, flex:1 }}>Code envoyé à <Text style={{ fontWeight:'800' }}>{email}</Text></Text>
              </View>
              <Text style={{ fontSize:13, fontWeight:'600', color:C.muted, marginBottom:6 }}>Code à 6 chiffres</Text>
              <TextInput value={otpCode} onChangeText={v => setOtpCode(v.replace(/\D/g, '').slice(0, 6))}
                placeholder="——————" placeholderTextColor={C.muted}
                keyboardType="number-pad" autoFocus maxLength={6}
                style={{ borderWidth:1.5, borderColor:C.primary, borderRadius:12, padding:13,
                  fontSize:22, fontWeight:'800', letterSpacing:8, textAlign:'center',
                  backgroundColor:C.card, color:C.text, marginBottom:20 }} />
            </>
          ) : (
            <>
              <Text style={{ fontSize:13, fontWeight:'600', color:C.muted, marginBottom:6 }}>Email</Text>
              <TextInput value={email} onChangeText={setEmail} placeholder="votre@email.com"
                placeholderTextColor={C.muted} keyboardType="email-address" autoCapitalize="none"
                style={{ borderWidth:1.5, borderColor:C.border, borderRadius:12, padding:13,
                  fontSize:14, backgroundColor:C.card, color:C.text, marginBottom:14 }} />
            </>
          )}

          {mode !== 'otp' && (
            <>
              <Text style={{ fontSize:13, fontWeight:'600', color:C.muted, marginBottom:6 }}>Mot de passe</Text>
              <TextInput value={pwd} onChangeText={setPwd} placeholder="••••••••"
                placeholderTextColor={C.muted} secureTextEntry
                style={{ borderWidth:1.5, borderColor:C.border, borderRadius:12, padding:13,
                  fontSize:14, backgroundColor:C.card, color:C.text, marginBottom:20 }} />
            </>
          )}

          <TouchableOpacity
            onPress={mode === 'otp' ? (otpStep === 1 ? sendOtp : confirmOtp) : (mode === 'login' ? handle : handleRegister)}
            disabled={loading}
            style={{ backgroundColor:C.primary, borderRadius:14, paddingVertical:14,
              alignItems:'center', opacity:loading?0.7:1 }}>
            {loading ? <ActivityIndicator color="#fff" />
              : <Text style={{ color:'#fff', fontWeight:'700', fontSize:16 }}>
                  {mode === 'otp' ? (otpStep === 1 ? 'Recevoir mon code' : 'Valider et me connecter')
                    : mode === 'login' ? 'Se connecter' : "S'inscrire"}
                </Text>}
          </TouchableOpacity>

          {mode === 'otp' && otpStep === 2 && (
            <TouchableOpacity onPress={sendOtp} disabled={loading} style={{ marginTop:12 }}>
              <Text style={{ color:C.primary, fontWeight:'700', fontSize:13, textAlign:'center' }}>Renvoyer le code</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity onPress={() => { setMode(m => m === 'login' ? 'register' : 'login'); setOtpStep(1); }} style={{ marginTop:14 }}>
            <Text style={{ color:C.primary, fontWeight:'700', fontSize:13, textAlign:'center' }}>
              {mode === 'login' ? "Pas de compte ? S'inscrire" : 'Deja un compte ? Se connecter'}
            </Text>
          </TouchableOpacity>

          <View style={{ flexDirection:'row', alignItems:'center', gap:10, marginTop:18 }}>
            <View style={{ flex:1, height:1, backgroundColor:C.border }} />
            <Text style={{ color:C.muted, fontSize:11, fontWeight:'600' }}>OU</Text>
            <View style={{ flex:1, height:1, backgroundColor:C.border }} />
          </View>

          {mode !== 'otp' && (
            <>
              <GoogleButton />
              <TouchableOpacity onPress={() => { setMode('otp'); setOtpStep(1); }}
                style={{ marginTop:10, flexDirection:'row', alignItems:'center', justifyContent:'center', gap:8,
                  borderWidth:1.5, borderStyle:'dashed', borderColor:C.primary+'60', borderRadius:12, paddingVertical:12 }}>
                <Ionicons name="key-outline" size={16} color={C.primary} />
                <Text style={{ color:C.primary, fontWeight:'700', fontSize:13 }}>Recevoir un code par email</Text>
              </TouchableOpacity>
            </>
          )}
          {mode === 'otp' && (
            <TouchableOpacity onPress={() => { setMode('login'); setOtpStep(1); setOtpCode(''); }} style={{ marginTop:6 }}>
              <Text style={{ color:C.muted, fontWeight:'600', fontSize:12, textAlign:'center' }}>← Retour à la connexion classique</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity onPress={openWhatsApp}
            style={{ marginTop:16, flexDirection:'row', alignItems:'center', justifyContent:'center', gap:6 }}>
            <Ionicons name="logo-whatsapp" size={14} color="#25D366" />
            <Text style={{ color:'rgba(255,255,255,0.55)', fontSize:12 }}>Une question ? Écrivez-nous sur WhatsApp</Text>
          </TouchableOpacity>

        </View>
      </ScrollView>

      {/* ── Popup promo à l'ouverture ─────────────────────────────── */}
      <Modal visible={promo} transparent animationType="fade" onRequestClose={() => setPromo(false)}>
        <View style={{ flex:1, backgroundColor:'rgba(2,6,23,0.75)', justifyContent:'center', padding:24 }}>
          <View style={{ backgroundColor:C.dark, borderRadius:24, overflow:'hidden' }}>
            <LinearGradient colors={[C.primary, '#1E3A8A', C.dark]} style={{ height:120, alignItems:'center', justifyContent:'center' }}>
              <View style={{ width:56, height:56, borderRadius:16, backgroundColor:'rgba(255,255,255,0.15)',
                alignItems:'center', justifyContent:'center', borderWidth:1, borderColor:'rgba(255,255,255,0.25)' }}>
                <Ionicons name="car-sport" size={30} color="#fff" />
              </View>
              <View style={{ position:'absolute', top:12, left:12, backgroundColor:'#D97706', borderRadius:20, paddingHorizontal:10, paddingVertical:3 }}>
                <Text style={{ color:'#fff', fontSize:9, fontWeight:'900', letterSpacing:1 }}>OFFRE DE LANCEMENT</Text>
              </View>
              <TouchableOpacity onPress={() => setPromo(false)}
                style={{ position:'absolute', top:12, right:12, width:30, height:30, borderRadius:15,
                  backgroundColor:'rgba(0,0,0,0.3)', alignItems:'center', justifyContent:'center' }}>
                <Ionicons name="close" size={16} color="#fff" />
              </TouchableOpacity>
            </LinearGradient>
            <View style={{ padding:22 }}>
              <Text style={{ color:'#fff', fontSize:20, fontWeight:'900', lineHeight:30 }}>
                Votre véhicule vous attend.{'\n'}<Text style={{ color:'#FBBF24' }}>Réservation en 2 minutes.</Text>
              </Text>
              <Text style={{ color:'rgba(255,255,255,0.7)', fontSize:12, marginTop:6 }}>
                Berlines, 4x4, vans — tous nos véhicules sont loués avec chauffeur professionnel.
              </Text>
              <View style={{ flexDirection:'row', gap:8, marginTop:14, marginBottom:16 }}>
                {[['flash','Confirmation immédiate'],['shield-checkmark','Paiement sécurisé'],['key','Sans mot de passe']].map(([ic, l]) => (
                  <View key={l} style={{ flex:1, backgroundColor:'rgba(255,255,255,0.06)', borderWidth:1,
                    borderColor:'rgba(255,255,255,0.1)', borderRadius:12, padding:10, alignItems:'center' }}>
                    <Ionicons name={ic} size={16} color="#FBBF24" />
                    <Text style={{ color:'#fff', fontSize:9, fontWeight:'700', lineHeight:13, marginTop:4, textAlign:'center' }}>{l}</Text>
                  </View>
                ))}
              </View>
              <TouchableOpacity onPress={() => { setPromo(false); setMode('register'); }}
                style={{ backgroundColor:C.primary, borderRadius:14, paddingVertical:14, alignItems:'center', marginBottom:10 }}>
                <Text style={{ color:'#fff', fontWeight:'800', fontSize:15 }}>Réserver mon véhicule</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => { setPromo(false); setMode('otp'); setOtpStep(1); }}
                style={{ borderWidth:1.5, borderColor:'rgba(255,255,255,0.2)', borderRadius:14, paddingVertical:12,
                  alignItems:'center', flexDirection:'row', justifyContent:'center', gap:8 }}>
                <Ionicons name="key-outline" size={15} color="#fff" />
                <Text style={{ color:'#fff', fontWeight:'700', fontSize:13 }}>Recevoir un code par email</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setPromo(false)} style={{ marginTop:12 }}>
                <Text style={{ color:'rgba(255,255,255,0.5)', fontSize:11, textAlign:'center' }}>Continuer sans compte</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// Role-based dashboards
// Mappe un véhicule API vers le format des cartes mobiles
const mapApiVehicle = (v) => {
  const m = (v.model || '').toLowerCase();
  // Photo réelle du modèle (Wikimedia, ~30-60 Ko) en priorité
  let image = IMG.corolla;
  if (v.category === 'SUV') image = IMG.tucson;
  if (v.tier === 'gold' || v.tier === 'premium' || v.tier === 'collection') image = IMG.merGLE;
  if (m.includes('corolla')) image = IMG.corolla;
  else if (m.includes('tucson')) image = IMG.tucson;
  else if (m.includes('sportage')) image = IMG.sportage;
  else if (m.includes('gle')) image = IMG.merGLE;
  else if (m.includes('serie')) image = IMG.bmw5;
  else if (m.includes('evoque')) image = IMG.evoque;
  else if (v.category === 'Van' || v.category === 'Minibus') image = IMG.sprinter;
  if (v.image_url) image = v.image_url;
  return {
    id: v.id, name: `${v.brand} ${v.model} ${v.year}`, cat: v.category, tier: v.tier || 'standard',
    plate: v.plate, image, rate: Number(v.daily_rate || v.computed_rate),
    kmIncluded: v.km_included_per_day || 200, kmRate: v.extra_km_rate || 150,
    city: v.current_city || v.city || 'Douala',
    rating: Number(v.rating) || 0, reviews: v.rating_count || 0,
    fuel: v.fuel, seats: v.seats, status: v.status, score: v.condition_score,
    driverAvailable: !!v.driver_available, api: true,
  };
};

function ClientDash({ user, logout }) {
  const [tab, setTab] = useState('home');
  const [search, setSearch] = useState('');
  const [selV, setSelV] = useState(null);
  const [tier, setTier] = useState('');
  const [vehicles, setVehicles] = useState(MOCK_VEHICLES.map(mapApiVehicle));
  const [bookings, setBookings] = useState(MOCK_BOOKINGS_CLIENT);
  const [balance, setBalance] = useState(45000);
  const [showTopUp, setShowTopUp] = useState(false);
  const [activeThread, setActiveThread] = useState(MOCK_THREADS_CLIENT[0]);
  const [msgText, setMsgText] = useState('');
  const av = 'EN';
  const displayName = 'Emmanuel Ndedi';

  const refresh = useCallback(async () => {
    try { const d = await api.vehicles(); const l = (d.results || d).map(mapApiVehicle); if (l.length) setVehicles(l); } catch (_) {}
    try {
      const d = await api.bookings();
      const mapped = (d.results || d).map(b => ({
        id: `BK-${String(b.id).padStart(4,'0')}`, vehicle: b.vehicle_name, type: 'Location',
        amount: Number(b.subtotal), status: b.status, date: b.start_date, endDate: b.end_date,
        driver: b.driver_name || (b.driver_type==='internal' ? 'Attribution auto...' : b.driver_type==='owner' ? 'Chauffeur du proprio' : 'Sans chauffeur'),
        driverType: b.driver_type, escrow: b.escrow_status,
        rating: b.client_rating, rawId: b.id,
      }));
      if (mapped.length) setBookings(mapped);
    } catch (_) {}
    try { const d = await api.wallet(); if (d.balance != null) setBalance(Number(d.balance)); } catch (_) {}
  }, []);

  useEffect(() => { refresh(); }, [refresh]);
  const TABS = [
    { id:'home',     label:'Accueil',   icon:'home' },
    { id:'search',   label:'Catalogue', icon:'search' },
    { id:'bookings', label:'Courses',   icon:'receipt' },
    { id:'messages', label:'Messages',  icon:'chatbubble' },
    { id:'profile',  label:'Profil',    icon:'person' },
  ];
  return (
    <SafeAreaView style={{ flex:1, backgroundColor:C.dark }}>
      <View style={{ flex:1 }}>
        {tab === 'home' && (
          <ScrollView stickyHeaderIndices={[0]}>
            <LinearGradient colors={[C.dark, C.primary]} style={{ padding:20, paddingTop:14 }}>
              <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />
              <View style={{ flexDirection:'row', alignItems:'center', justifyContent:'space-between' }}>
                <View style={{ flex:1, marginRight:10 }}>
                  <Text style={{ color:'rgba(255,255,255,0.7)', fontSize:12 }}>Bienvenue,</Text>
                  <Text numberOfLines={1} style={{ color:'#fff', fontWeight:'900', fontSize:19 }}>{displayName}</Text>
                </View>
                <View style={{ flexDirection:'row', alignItems:'center', gap:8 }}>
                  <View style={{ width:36, height:36, borderRadius:18, backgroundColor:'rgba(255,255,255,0.2)', alignItems:'center', justifyContent:'center' }}>
                    <Text style={{ color:'#fff', fontWeight:'800', fontSize:13 }}>{av}</Text>
                  </View>
                  <TouchableOpacity onPress={logout} style={{ backgroundColor:'rgba(255,255,255,0.15)', borderRadius:10, padding:8 }}>
                    <Ionicons name="log-out-outline" size={18} color="#fff" />
                  </TouchableOpacity>
                </View>
              </View>
            </LinearGradient>
            <View style={{ padding:16 }}>
              <TouchableOpacity onPress={() => setTab('search')} activeOpacity={0.9} style={{ borderRadius:18, overflow:'hidden', marginBottom:16 }}>
                <Image source={{ uri:IMG.hero }} style={{ width:'100%', height:150 }} resizeMode="cover" />
                <View style={{ position:'absolute', top:0,left:0,right:0,bottom:0, backgroundColor:'rgba(0,0,0,0.42)' }} />
                <View style={{ position:'absolute', bottom:14, left:14, right:14 }}>
                  <Text numberOfLines={2} style={{ color:'#fff', fontWeight:'900', fontSize:17, lineHeight:24, marginBottom:8 }}>Réservez votre véhicule</Text>
                  <View style={{ backgroundColor:C.primary, borderRadius:10, paddingHorizontal:12, paddingVertical:7, flexDirection:'row', alignItems:'center', gap:6, alignSelf:'flex-start' }}>
                    <Ionicons name="car-sport" size={15} color="#fff" />
                    <Text style={{ color:'#fff', fontWeight:'700', fontSize:13 }}>Voir catalogue</Text>
                  </View>
                </View>
              </TouchableOpacity>
              <SectionTitle title="Types de location" />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom:14, marginHorizontal:-16, paddingHorizontal:16 }}>
                {[{l:'3 heures',i:'time-outline',c:C.info},{l:'8 heures',i:'sunny-outline',c:C.dark},{l:'24 heures',i:'calendar-outline',c:C.primary},{l:'Interurbain',i:'navigate-outline',c:'#F97316'}].map(t => (
                  <TouchableOpacity key={t.l} onPress={() => setTab('search')} style={{ backgroundColor:C.card, borderRadius:16, padding:12, marginRight:10, alignItems:'center', minWidth:85, shadowColor:'#000', shadowOpacity:0.05, elevation:2 }}>
                    <View style={{ width:36, height:36, borderRadius:12, backgroundColor:t.c+'18', alignItems:'center', justifyContent:'center', marginBottom:5 }}>
                      <Ionicons name={t.i} size={19} color={t.c} />
                    </View>
                    <Text style={{ color:C.text, fontWeight:'700', fontSize:11, textAlign:'center' }}>{t.l}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <View style={{ flexDirection:'row', gap:8, marginBottom:12 }}>
                {[{l:'Reservations',v:user.bookings||3,c:C.info},{l:'Depense',v:`${fmtNum(user.spent||0)}`,c:C.primary},{l:'Note',v:'4.8/5',c:'#F59E0B'}].map(s => (
                  <View key={s.l} style={{ flex:1, backgroundColor:s.c+'15', borderRadius:14, padding:12, alignItems:'center' }}>
                    <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontSize:15, fontWeight:'900', color:s.c }}>{s.v}</Text>
                    <Text style={{ fontSize:10, color:C.muted, marginTop:2, textAlign:'center' }}>{s.l}</Text>
                  </View>
                ))}
              </View>
              <SectionTitle title="Dernieres réservations" action="Voir tout" onAction={() => setTab('bookings')} />
              {bookings.slice(0,2).map(b => (
                <View key={b.id} style={{ backgroundColor:C.card, borderRadius:16, padding:14, marginBottom:10, flexDirection:'row', alignItems:'center', gap:10, shadowColor:'#000', shadowOpacity:0.05, elevation:2 }}>
                  <View style={{ width:42, height:42, borderRadius:13, backgroundColor:C.primary+'18', alignItems:'center', justifyContent:'center' }}>
                    <Ionicons name="car" size={20} color={C.primary} />
                  </View>
                  <View style={{ flex:1 }}>
                    <Text numberOfLines={1} style={{ fontWeight:'700', color:C.text, fontSize:13 }}>{b.vehicle}</Text>
                    <Text numberOfLines={1} style={{ color:C.muted, fontSize:11 }}>{b.type} · {b.date}</Text>
                  </View>
                  <View style={{ alignItems:'flex-end' }}>
                    <Text style={{ fontWeight:'800', color:C.text }}>{fmtNum(b.amount)}</Text>
                    <View style={{ backgroundColor:(b.status==='completed'?C.success:C.warning)+'20', borderRadius:20, paddingHorizontal:8, paddingVertical:2, marginTop:3 }}>
                      <Text style={{ color:b.status==='completed'?C.success:C.warning, fontSize:10, fontWeight:'700' }}>{b.status==='completed'?'Terminé':'Attente'}</Text>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          </ScrollView>
        )}
        {tab === 'search' && (
          <View style={{ flex:1 }}>
            <LinearGradient colors={[C.dark, C.primary]} style={{ padding:20, paddingTop:14, paddingBottom:14 }}>
              <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />
              <Text style={{ color:'#fff', fontWeight:'900', fontSize:18, marginBottom:10 }}>Catalogue véhicules</Text>
              <View style={{ backgroundColor:'rgba(255,255,255,0.15)', borderRadius:12, flexDirection:'row', alignItems:'center', paddingHorizontal:12 }}>
                <Ionicons name="search" size={18} color="rgba(255,255,255,0.7)" />
                <TextInput value={search} onChangeText={setSearch} placeholder="Marque, modele..." placeholderTextColor="rgba(255,255,255,0.6)" style={{ flex:1, paddingVertical:10, paddingLeft:8, color:'#fff', fontSize:14 }} />
              </View>
            </LinearGradient>
            <View style={{ paddingHorizontal:16, paddingTop:12, paddingBottom:4 }}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {[{id:'',label:'Toutes'},...Object.entries(TIER_STYLE).map(([id,s])=>({id,label:s.label}))].map(t => (
                  <TouchableOpacity key={t.id} onPress={() => setTier(t.id)}
                    style={{ backgroundColor: tier===t.id ? C.primary : C.card, borderRadius:20,
                      paddingHorizontal:14, paddingVertical:7, marginRight:8, borderWidth:1, borderColor: tier===t.id ? C.primary : C.border }}>
                    <Text style={{ color: tier===t.id ? '#fff' : C.text, fontWeight:'700', fontSize:12 }}>{t.label}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
            <ScrollView style={{ padding:16, paddingTop:6 }}
              refreshControl={<RefreshControl refreshing={false} onRefresh={refresh} />}>
              <Text style={{ color:C.muted, fontSize:11, marginBottom:10 }}>{vehicles.filter(v=>(!search||v.name.toLowerCase().includes(search.toLowerCase()))&&(!tier||v.tier===tier)).length} véhicule(s) — chauffeur certifié inclus</Text>
              {vehicles.filter(v => (!search || v.name.toLowerCase().includes(search.toLowerCase())) && (!tier || v.tier === tier)).map(v => <VehicleCard key={v.id} v={v} onPress={() => setSelV(v)} />)}
              <View style={{ height:20 }} />
            </ScrollView>
          </View>
        )}
        {tab === 'bookings' && (
          <View style={{ flex:1 }}>
            <LinearGradient colors={[C.dark, C.primary]} style={{ padding:20, paddingTop:14, paddingBottom:20 }}>
              <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />
              <Text style={{ color:'#fff', fontWeight:'900', fontSize:18 }}>Mes réservations</Text>
            </LinearGradient>
            <ScrollView style={{ padding:16 }}
              refreshControl={<RefreshControl refreshing={false} onRefresh={refresh} />}>
              {bookings.length === 0 && (
                <Text style={{ color:C.muted, textAlign:'center', marginTop:40 }}>Aucune réservation pour le moment.</Text>
              )}
              {bookings.map(b => {
                const B_STATUS = {
                  pending:   { l:'Attente paiement', c:C.warning },
                  confirmed: { l:'Confirmée',        c:C.info },
                  active:    { l:'En cours',         c:'#7C3AED' },
                  completed: { l:'Terminé',          c:C.success },
                  cancelled: { l:'Annulée',          c:C.error },
                  disputed:  { l:'Litige en cours',  c:C.error },
                };
                const st = B_STATUS[b.status] || B_STATUS.pending;
                const reportProblem = () => {
                  Alert.alert('Signaler un problème', 'Le paiement sera gelé et un admin AutoLink arbitrera votre dossier.', [
                    { text:'Annuler', style:'cancel' },
                    { text:'Panne mécanique', onPress:() => api.dispute(b.rawId, 'Panne mécanique').then(refresh).catch(()=>Alert.alert('Erreur','API injoignable')) },
                    { text:'Véhicule non conforme', onPress:() => api.dispute(b.rawId, 'Véhicule non conforme').then(refresh).catch(()=>Alert.alert('Erreur','API injoignable')) },
                    { text:'Autre problème', style:'destructive', onPress:() => api.dispute(b.rawId, 'Autre problème signale par le client').then(refresh).catch(()=>Alert.alert('Erreur','API injoignable')) },
                  ]);
                };
                const cancelBooking = () => {
                  Alert.alert('Annuler la réservation', 'Le paiement sera intégralement remboursé sur votre solde AutoLink.', [
                    { text:'Non', style:'cancel' },
                    { text:'Oui, annuler', style:'destructive', onPress:() => api.setStatus(b.rawId, 'cancelled').then(refresh).catch(()=>Alert.alert('Erreur','Annulation impossible')) },
                  ]);
                };
                return (
                <View key={b.id} style={{ backgroundColor:C.card, borderRadius:16, padding:14, marginBottom:10, shadowColor:'#000', shadowOpacity:0.05, elevation:2 }}>
                  <View style={{ flexDirection:'row', alignItems:'center', gap:10, marginBottom:10 }}>
                    <View style={{ width:42, height:42, borderRadius:13, backgroundColor:C.primary+'15', alignItems:'center', justifyContent:'center' }}>
                      <Ionicons name="car-sport" size={20} color={C.primary} />
                    </View>
                    <View style={{ flex:1 }}>
                      <Text numberOfLines={1} style={{ fontWeight:'800', color:C.text }}>{b.vehicle}</Text>
                      <Text numberOfLines={1} style={{ color:C.muted, fontSize:11 }}>{b.id} · {b.type}</Text>
                    </View>
                    <View style={{ backgroundColor:st.c+'20', borderRadius:20, paddingHorizontal:10, paddingVertical:3 }}>
                      <Text style={{ color:st.c, fontSize:11, fontWeight:'700' }}>{st.l}</Text>
                    </View>
                  </View>
                  <View style={{ flexDirection:'row', justifyContent:'space-between', borderTopWidth:1, borderTopColor:C.border, paddingTop:10 }}>
                    <View style={{ flex:1, marginRight:8 }}><Text style={{ color:C.muted, fontSize:10 }}>Chauffeur</Text><Text numberOfLines={1} style={{ color:C.text, fontSize:12, fontWeight:'600' }}>{b.driver}</Text></View>
                    <View><Text style={{ color:C.muted, fontSize:10 }}>Dates</Text><Text style={{ color:C.text, fontSize:12, fontWeight:'600' }}>{b.date} → {b.endDate || '—'}</Text></View>
                    <View style={{ alignItems:'flex-end' }}><Text style={{ color:C.muted, fontSize:10 }}>Montant</Text><Text style={{ color:C.primary, fontSize:15, fontWeight:'900' }}>{fmtNum(b.amount)}</Text></View>
                  </View>
                  {b.escrow === 'held' && <Text style={{ color:C.muted, fontSize:10, marginTop:6 }}>Paiement sécurisé jusqu'à la fin de la location</Text>}
                  {b.escrow === 'disputed' && <Text style={{ color:C.error, fontSize:10, marginTop:6 }}>Paiement gelé — arbitrage AutoLink en cours</Text>}
                  <View style={{ flexDirection:'row', gap:8, marginTop:10 }}>
                    {['pending','confirmed'].includes(b.status) && (
                      <TouchableOpacity onPress={cancelBooking} style={{ flex:1, backgroundColor:C.error+'15', borderRadius:10, paddingVertical:8, alignItems:'center' }}>
                        <Text style={{ color:C.error, fontSize:11, fontWeight:'700' }}>Annuler (remboursé)</Text>
                      </TouchableOpacity>
                    )}
                    {['confirmed','active'].includes(b.status) && (
                      <TouchableOpacity onPress={reportProblem} style={{ flex:1, backgroundColor:C.warning+'20', borderRadius:10, paddingVertical:8, alignItems:'center', flexDirection:'row', justifyContent:'center', gap:4 }}>
                        <Ionicons name="warning" size={13} color="#B45309" />
                        <Text style={{ color:'#B45309', fontSize:11, fontWeight:'700' }}>Signaler un problème</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                  {b.rating ? <View style={{ marginTop:8, flexDirection:'row', gap:2 }}>{[1,2,3,4,5].map(i=><Ionicons key={i} name={i<=b.rating?'star':'star-outline'} size={13} color="#FBBF24" />)}</View> : null}
                </View>
                );
              })}
            </ScrollView>
          </View>
        )}
        {tab === 'profile' && (
          <ScrollView>
            <LinearGradient colors={[C.dark, C.primary]} style={{ padding:30, paddingTop:20, alignItems:'center' }}>
              <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />
              <View style={{ width:76, height:76, borderRadius:38, backgroundColor:'rgba(255,255,255,0.2)', alignItems:'center', justifyContent:'center', marginBottom:12 }}>
                <Text style={{ color:'#fff', fontWeight:'900', fontSize:24 }}>{av}</Text>
              </View>
              <Text numberOfLines={1} style={{ color:'#fff', fontWeight:'900', fontSize:19 }}>{user.firstName} {user.lastName}</Text>
              <Text style={{ color:'rgba(255,255,255,0.75)', marginTop:4 }}>Client AutoLink</Text>
            </LinearGradient>
            <View style={{ padding:16 }}>
              {/* Solde AutoLink */}
              <View style={{ backgroundColor:C.primaryDark, borderRadius:18, padding:18, marginBottom:14 }}>
                <View style={{ flexDirection:'row', alignItems:'center', justifyContent:'space-between' }}>
                  <View style={{ flexDirection:'row', alignItems:'center', gap:12 }}>
                    <View style={{ width:44, height:44, borderRadius:14, backgroundColor:'rgba(255,255,255,0.18)', alignItems:'center', justifyContent:'center' }}>
                      <Ionicons name="wallet" size={22} color="#fff" />
                    </View>
                    <View>
                      <Text style={{ color:'rgba(255,255,255,0.7)', fontSize:11 }}>Mon solde AutoLink</Text>
                      <Text style={{ color:'#fff', fontSize:24, fontWeight:'900' }}>
                        {balance === null ? '—' : `${balance.toLocaleString()} FCFA`}
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity onPress={() => setShowTopUp(true)}
                    style={{ backgroundColor:'#fff', borderRadius:12, paddingHorizontal:14, paddingVertical:9, flexDirection:'row', alignItems:'center', gap:5 }}>
                    <Ionicons name="add" size={16} color={C.primaryDark} />
                    <Text style={{ color:C.primaryDark, fontWeight:'800', fontSize:13 }}>Recharger</Text>
                  </TouchableOpacity>
                </View>
                <Text style={{ color:'rgba(255,255,255,0.6)', fontSize:10, marginTop:10 }}>
                  MTN MoMo · Orange Money · SenBid · PayBid · PayPal · Stripe
                </Text>
              </View>
              {[['Telephone',user.phone],['Ville',user.city || 'Non renseignée'],['Email',user.email]].map(([k,v]) => (
                <View key={k} style={{ backgroundColor:C.card, borderRadius:14, padding:14, marginBottom:10, flexDirection:'row', justifyContent:'space-between', shadowColor:'#000', shadowOpacity:0.04, elevation:2 }}>
                  <Text style={{ color:C.muted, flexShrink:0, marginRight:12 }}>{k}</Text>
                  <Text numberOfLines={1} style={{ color:C.text, fontWeight:'600', flexShrink:1, textAlign:'right' }}>{v}</Text>
                </View>
              ))}
              <TouchableOpacity onPress={logout} style={{ borderWidth:2, borderColor:C.error, borderRadius:14, paddingVertical:14, alignItems:'center', marginTop:8, flexDirection:'row', justifyContent:'center', gap:8 }}>
                <Ionicons name="log-out-outline" size={18} color={C.error} />
                <Text style={{ color:C.error, fontWeight:'700', fontSize:15 }}>Se déconnecter</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        )}
        {tab === 'messages' && (
          <View style={{ flex:1 }}>
            <LinearGradient colors={[C.dark, C.primary]} style={{ padding:20, paddingTop:14, paddingBottom:14 }}>
              <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />
              <Text style={{ color:'#fff', fontWeight:'900', fontSize:18 }}>Messagerie</Text>
            </LinearGradient>
            <View style={{ flex:1, flexDirection:'row' }}>
              <ScrollView style={{ width:120, borderRightWidth:1, borderRightColor:C.border, backgroundColor:C.card }}>
                {MOCK_THREADS_CLIENT.map(t => (
                  <TouchableOpacity key={t.id} onPress={() => setActiveThread(t)}
                    style={{ padding:10, borderBottomWidth:1, borderBottomColor:C.border, backgroundColor: activeThread?.id===t.id ? C.primary+'18' : 'transparent' }}>
                    <View style={{ width:34, height:34, borderRadius:10, backgroundColor:t.color+'22', alignItems:'center', justifyContent:'center', marginBottom:3 }}>
                      <Text style={{ color:t.color, fontWeight:'900', fontSize:13 }}>{t.init}</Text>
                    </View>
                    <Text numberOfLines={1} style={{ color:C.text, fontWeight:'700', fontSize:11 }}>{t.name}</Text>
                    <Text numberOfLines={1} style={{ color:C.muted, fontSize:10 }}>{t.last}</Text>
                    {t.unread > 0 && <View style={{ position:'absolute', top:6, right:6, width:16, height:16, borderRadius:8, backgroundColor:C.primary, alignItems:'center', justifyContent:'center' }}><Text style={{ color:'#fff', fontSize:9, fontWeight:'900' }}>{t.unread}</Text></View>}
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <View style={{ flex:1 }}>
                <View style={{ padding:12, borderBottomWidth:1, borderBottomColor:C.border, backgroundColor:C.card }}>
                  <Text style={{ fontWeight:'800', color:C.text, fontSize:13 }}>{activeThread?.name}</Text>
                  <Text style={{ color:C.muted, fontSize:11 }}>Canal sécurisé</Text>
                </View>
                <ScrollView style={{ flex:1, padding:10, backgroundColor:C.bg }}>
                  {activeThread?.msgs.map((m,i) => (
                    <View key={i} style={{ alignItems: m.from==='client'?'flex-end':'flex-start', marginBottom:8 }}>
                      <View style={{ maxWidth:'78%', padding:10, borderRadius:16, backgroundColor: m.from==='client' ? C.primary : C.card }}>
                        <Text style={{ color: m.from==='client' ? '#fff' : C.text, fontSize:13 }}>{m.text}</Text>
                        <Text style={{ color: m.from==='client' ? 'rgba(255,255,255,0.7)' : C.muted, fontSize:10, marginTop:3 }}>{m.time}</Text>
                      </View>
                    </View>
                  ))}
                </ScrollView>
                <View style={{ flexDirection:'row', padding:8, borderTopWidth:1, borderTopColor:C.border, backgroundColor:C.card, gap:8 }}>
                  <TextInput value={msgText} onChangeText={setMsgText} placeholder="Ecrire un message..." placeholderTextColor={C.muted}
                    style={{ flex:1, backgroundColor:C.bg, borderRadius:20, paddingHorizontal:14, paddingVertical:8, fontSize:13, color:C.text }} />
                  <TouchableOpacity style={{ width:38, height:38, borderRadius:19, backgroundColor:C.primary, alignItems:'center', justifyContent:'center' }}>
                    <Ionicons name="send" size={15} color="#fff" />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </View>
        )}
      </View>
      <TabBar tabs={TABS} active={tab} onPress={setTab} />
      {selV && <BookingModal vehicle={selV} onClose={() => setSelV(null)} onDone={refresh} />}
      {showTopUp && <TopUpModal onClose={() => setShowTopUp(false)} onDone={(b) => setBalance(Number(b))} />}
    </SafeAreaView>
  );
}

// ─── TOPUP MODAL — recharge solde ───────────────────────────────────────────
function TopUpModal({ onClose, onDone }) {
  const [amount, setAmount] = useState('25000');
  const [method, setMethod] = useState('mtn');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);

  const submit = async () => {
    const amt = parseInt(amount, 10);
    if (!amt || amt < 500) { Alert.alert('Montant', 'Minimum 500 FCFA.'); return; }
    setBusy(true);
    try {
      const d = await api.topup(amt, method, phone);
      // Stripe / PayPal : paiement sécurisé dans le navigateur, puis retour
      // sur AutoLink — le solde est crédité après vérification serveur.
      if (d.payment_url) {
        onClose?.();
        Alert.alert('Paiement sécurisé',
          'Vous allez être redirigé vers la page de paiement ' + method.toUpperCase() +
          '. Votre solde sera crédité automatiquement après le paiement.',
          [{ text: 'Continuer', onPress: () => Linking.openURL(d.payment_url) }]);
        return;
      }
      setDone(d);
      onDone?.(d.balance);
    } catch (e) {
      Alert.alert('Erreur', e?.data?.detail || 'API injoignable — recharge impossible hors ligne.');
    }
    setBusy(false);
  };

  return (
    <Modal visible transparent animationType="slide">
      <View style={{ flex:1, backgroundColor:'rgba(0,0,0,0.5)', justifyContent:'flex-end' }}>
        <View style={{ backgroundColor:C.bg, borderTopLeftRadius:24, borderTopRightRadius:24, padding:20, maxHeight:SH*0.85 }}>
          <View style={{ flexDirection:'row', alignItems:'center', justifyContent:'space-between', marginBottom:16 }}>
            <Text style={{ fontWeight:'800', fontSize:16, color:C.text }}>Recharger mon solde</Text>
            <TouchableOpacity onPress={onClose}><Ionicons name="close-circle" size={26} color={C.muted} /></TouchableOpacity>
          </View>
          {done ? (
            <View style={{ alignItems:'center', paddingVertical:16 }}>
              <Ionicons name="checkmark-circle" size={56} color={C.success} />
              <Text style={{ fontWeight:'800', color:C.text, fontSize:17, marginTop:10 }}>Recharge effectuee</Text>
              <Text style={{ color:C.muted, fontSize:12, marginTop:4 }}>Ref: {done.transaction?.reference}</Text>
              <Text style={{ color:C.primary, fontWeight:'900', fontSize:22, marginTop:8 }}>{Number(done.balance).toLocaleString()} FCFA</Text>
              <TouchableOpacity onPress={onClose} style={{ backgroundColor:C.primary, borderRadius:12, paddingVertical:12, paddingHorizontal:40, marginTop:16 }}>
                <Text style={{ color:'#fff', fontWeight:'700' }}>Fermer</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={{ fontSize:12, fontWeight:'700', color:C.muted, marginBottom:6 }}>Montant (FCFA)</Text>
              <TextInput value={amount} onChangeText={setAmount} keyboardType="number-pad"
                style={{ borderWidth:1.5, borderColor:C.border, borderRadius:12, padding:12, backgroundColor:C.card, color:C.text, fontSize:16, fontWeight:'700' }} />
              <View style={{ flexDirection:'row', flexWrap:'wrap', gap:8, marginTop:10, marginBottom:14 }}>
                {[5000, 10000, 25000, 50000, 100000].map(a => (
                  <TouchableOpacity key={a} onPress={() => setAmount(String(a))}
                    style={{ borderRadius:20, paddingHorizontal:12, paddingVertical:7, borderWidth:1.5,
                      borderColor: amount === String(a) ? C.primary : C.border,
                      backgroundColor: amount === String(a) ? C.primary : C.card }}>
                    <Text style={{ color: amount === String(a) ? '#fff' : C.text, fontWeight:'700', fontSize:12 }}>{a.toLocaleString()} F</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={{ fontSize:12, fontWeight:'700', color:C.muted, marginBottom:8 }}>Moyen de paiement</Text>
              <View style={{ flexDirection:'row', flexWrap:'wrap', gap:8, marginBottom:14 }}>
                {TOPUP_METHODS.map(m => (
                  <TouchableOpacity key={m.id} onPress={() => setMethod(m.id)}
                    style={{ width:'31%', borderWidth:2, borderRadius:12, padding:10, alignItems:'center',
                      borderColor: method === m.id ? m.color : C.border, backgroundColor: method === m.id ? m.color+'15' : C.card }}>
                    <View style={{ width:30, height:30, borderRadius:8, backgroundColor:m.color, alignItems:'center', justifyContent:'center', marginBottom:5 }}>
                      <Ionicons name={m.icon} size={15} color="#fff" />
                    </View>
                    <Text style={{ fontSize:10, fontWeight:'700', color:C.text, textAlign:'center' }}>{m.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              {['mtn','orange','senbid','paybid'].includes(method) && (
                <>
                  <Text style={{ fontSize:12, fontWeight:'700', color:C.muted, marginBottom:6 }}>Numero de telephone</Text>
                  <TextInput value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+237 6XX XX XX XX"
                    placeholderTextColor={C.muted}
                    style={{ borderWidth:1.5, borderColor:C.border, borderRadius:12, padding:12, backgroundColor:C.card, color:C.text, marginBottom:14 }} />
                </>
              )}
              <TouchableOpacity onPress={submit} disabled={busy}
                style={{ backgroundColor:C.primary, borderRadius:14, paddingVertical:14, alignItems:'center', marginBottom:20, flexDirection:'row', justifyContent:'center', gap:8 }}>
                {busy ? <ActivityIndicator color="#fff" /> : <Ionicons name="wallet" size={18} color="#fff" />}
                <Text style={{ color:'#fff', fontWeight:'800', fontSize:15 }}>{busy ? 'Traitement...' : `Recharger ${parseInt(amount || '0', 10).toLocaleString()} FCFA`}</Text>
              </TouchableOpacity>
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

// ─── ROLE SCREENS (Owner/Driver/Admin/Controller stubs) ──────────────────────
function OwnerDash({ user, logout }) {
  const av = 'AY';
  const displayName = 'ANANGUE Yves';
  const [ownerTab, setOwnerTab] = useState('dash');
  const [vehicles, setVehicles] = useState(MOCK_VEHICLES_OWNER.map(mapApiVehicle));
  const [bookings, setBookings] = useState(MOCK_REQUESTS_OWNER);
  const [notifs, setNotifs] = useState(MOCK_NOTIFS_OWNER);
  const [balance, setBalance] = useState(0);
  const [online, setOnline] = useState(true);
  const [busy, setBusy] = useState(null);
  const [activeOwnerThread, setActiveOwnerThread] = useState(MOCK_THREADS_OWNER[0]);
  const [ownerMsgText, setOwnerMsgText] = useState('');
  const OWNER_TABS = [
    { id:'dash',    label:'Tableau',   icon:'grid' },
    { id:'vehicles',label:'Vehicules', icon:'car-sport' },
    { id:'requests',label:'Demandes',  icon:'inbox' },
    { id:'messages',label:'Messages',  icon:'chatbubble' },
    { id:'notifs',  label:'Notifs',    icon:'notifications' },
  ];

  const load = useCallback(async () => {
    try {
      const [v, b, n, w] = await Promise.all([api.myVehicles(), api.bookings(), api.notifs(), api.wallet()]);
      const vList = (v.results || v).map(mapApiVehicle);
      const bList = b.results || b;
      if (vList.length) setVehicles(vList); else setVehicles(MOCK_VEHICLES_OWNER.map(mapApiVehicle));
      if (bList.length) setBookings(bList); else setBookings(MOCK_REQUESTS_OWNER);
      setNotifs(n.results || []);
      if (w.balance != null) setBalance(Number(w.balance)); else setBalance(0);
      setOnline(true);
    } catch {
      setVehicles(MOCK_VEHICLES_OWNER.map(mapApiVehicle));
      setBookings(MOCK_REQUESTS_OWNER);
      setBalance(0);
      setOnline(false);
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [load]);

  const markBack = (id) => {
    Alert.alert('Vehicule recupere', 'Confirmer la fin de cette location ? Votre part vous sera versee.', [
      { text:'Non', style:'cancel' },
      { text:'Oui, terminer', onPress: async () => {
        setBusy(id);
        try { await api.setStatus(id, 'completed'); await load(); } catch { Alert.alert('Erreur','Action impossible'); }
        setBusy(null);
      }},
    ]);
  };

  const V_ST = {
    pending:{l:'En verification',c:C.warning}, approved:{l:'Disponible',c:C.success},
    rented:{l:'En location',c:C.info}, maintenance:{l:'Maintenance',c:'#F97316'}, suspended:{l:'Suspendu',c:C.error},
  };
  const active = bookings.filter(b => ['confirmed','active'].includes(b.status));
  const earned = bookings.filter(b => b.status==='completed').reduce((s,b) => s + Number(b.owner_amount||0), 0);

  return (
    <SafeAreaView style={{ flex:1, backgroundColor:C.dark }}>
      <LinearGradient colors={[C.dark, C.primary]} style={{ padding:20, paddingTop:14, paddingBottom:14 }}>
        <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />
        <View style={{ flexDirection:'row', alignItems:'center', justifyContent:'space-between' }}>
          <View>
            <Text style={{ color:'rgba(255,255,255,0.7)', fontSize:12 }}>Proprietaire</Text>
            <Text numberOfLines={1} style={{ color:'#fff', fontWeight:'900', fontSize:19 }}>{displayName}</Text>
          </View>
          <View style={{ flexDirection:'row', alignItems:'center', gap:8 }}>
            <View style={{ width:7, height:7, borderRadius:4, backgroundColor: online ? '#4ADE80' : '#F87171' }} />
            <TouchableOpacity onPress={logout} style={{ backgroundColor:'rgba(255,255,255,0.15)', borderRadius:10, padding:8 }}>
              <Ionicons name="log-out-outline" size={18} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>
      </LinearGradient>
      <View style={{ flex:1 }}>
      {ownerTab === 'messages' && (
        <View style={{ flex:1, flexDirection:'row' }}>
          <ScrollView style={{ width:120, borderRightWidth:1, borderRightColor:C.border, backgroundColor:C.card }}>
            {MOCK_THREADS_OWNER.map(t => (
              <TouchableOpacity key={t.id} onPress={() => setActiveOwnerThread(t)}
                style={{ padding:10, borderBottomWidth:1, borderBottomColor:C.border, backgroundColor: activeOwnerThread?.id===t.id ? C.primary+'18' : 'transparent' }}>
                <View style={{ width:34, height:34, borderRadius:10, backgroundColor:t.color+'22', alignItems:'center', justifyContent:'center', marginBottom:3 }}>
                  <Text style={{ color:t.color, fontWeight:'900', fontSize:13 }}>{t.init}</Text>
                </View>
                <Text numberOfLines={1} style={{ color:C.text, fontWeight:'700', fontSize:11 }}>{t.name}</Text>
                <Text numberOfLines={1} style={{ color:C.muted, fontSize:10 }}>{t.last}</Text>
                <Text style={{ color:C.primary, fontSize:9, fontWeight:'700', marginTop:2 }}>{t.tag}</Text>
                {t.unread > 0 && <View style={{ position:'absolute', top:6, right:6, width:16, height:16, borderRadius:8, backgroundColor:C.primary, alignItems:'center', justifyContent:'center' }}><Text style={{ color:'#fff', fontSize:9, fontWeight:'900' }}>{t.unread}</Text></View>}
              </TouchableOpacity>
            ))}
          </ScrollView>
          <View style={{ flex:1 }}>
            <View style={{ padding:12, borderBottomWidth:1, borderBottomColor:C.border, backgroundColor:C.card }}>
              <Text style={{ fontWeight:'800', color:C.text, fontSize:13 }}>{activeOwnerThread?.name}</Text>
              <Text style={{ color:C.muted, fontSize:11 }}>{activeOwnerThread?.tag} · canal sécurisé</Text>
            </View>
            <ScrollView style={{ flex:1, padding:10, backgroundColor:C.bg }}>
              {activeOwnerThread?.msgs.map((m,i) => (
                <View key={i} style={{ alignItems: m.from==='me'?'flex-end':'flex-start', marginBottom:8 }}>
                  <View style={{ maxWidth:'78%', padding:10, borderRadius:16, backgroundColor: m.from==='me' ? C.primary : C.card }}>
                    <Text style={{ color: m.from==='me' ? '#fff' : C.text, fontSize:13 }}>{m.text}</Text>
                    <Text style={{ color: m.from==='me' ? 'rgba(255,255,255,0.7)' : C.muted, fontSize:10, marginTop:3 }}>{m.time}</Text>
                  </View>
                </View>
              ))}
            </ScrollView>
            <View style={{ flexDirection:'row', padding:8, borderTopWidth:1, borderTopColor:C.border, backgroundColor:C.card, gap:8 }}>
              <TextInput value={ownerMsgText} onChangeText={setOwnerMsgText} placeholder="Ecrire..." placeholderTextColor={C.muted}
                style={{ flex:1, backgroundColor:C.bg, borderRadius:20, paddingHorizontal:14, paddingVertical:8, fontSize:13, color:C.text }} />
              <TouchableOpacity style={{ width:38, height:38, borderRadius:19, backgroundColor:C.primary, alignItems:'center', justifyContent:'center' }}>
                <Ionicons name="send" size={15} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}
      {ownerTab === 'notifs' && (
        <ScrollView style={{ padding:16 }}>
          <Text style={{ fontWeight:'900', fontSize:18, color:C.text, marginBottom:14 }}>Notifications</Text>
          {MOCK_NOTIFS_OWNER.map(n => (
            <View key={n.id} style={{ backgroundColor: n.read ? C.card : '#EFF6FF', borderRadius:14, padding:14, marginBottom:10, borderWidth:n.read?0:1, borderColor:'#BFDBFE', shadowColor:'#000', shadowOpacity:0.04, elevation:2 }}>
              <View style={{ flexDirection:'row', alignItems:'flex-start', gap:12 }}>
                <View style={{ width:40, height:40, borderRadius:12, backgroundColor:C.primary+'18', alignItems:'center', justifyContent:'center' }}>
                  <Ionicons name={n.read ? 'notifications-outline' : 'notifications'} size={20} color={C.primary} />
                </View>
                <View style={{ flex:1 }}>
                  <View style={{ flexDirection:'row', alignItems:'center', gap:6 }}>
                    <Text style={{ fontWeight:'800', color:C.text, fontSize:13 }}>{n.title}</Text>
                    {!n.read && <View style={{ width:7, height:7, borderRadius:4, backgroundColor:C.primary }} />}
                  </View>
                  <Text style={{ color:C.muted, fontSize:12, marginTop:3 }}>{n.body}</Text>
                  <Text style={{ color:C.muted, fontSize:10, marginTop:4 }}>{n.time}</Text>
                </View>
              </View>
            </View>
          ))}
        </ScrollView>
      )}
      {ownerTab === 'requests' && (
        <ScrollView style={{ padding:16 }} refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}>
          <Text style={{ fontWeight:'900', fontSize:18, color:C.text, marginBottom:14 }}>Demandes de location</Text>
          {bookings.length === 0 && <Text style={{ color:C.muted, textAlign:'center', marginTop:40 }}>Aucune demande en attente.</Text>}
          {bookings.map((b,i) => (
            <View key={b.id||i} style={{ backgroundColor:C.card, borderRadius:16, padding:14, marginBottom:10, shadowColor:'#000', shadowOpacity:0.05, elevation:2 }}>
              <View style={{ flexDirection:'row', alignItems:'center', gap:10 }}>
                <View style={{ width:42, height:42, borderRadius:13, backgroundColor:C.primary+'18', alignItems:'center', justifyContent:'center' }}>
                  <Ionicons name="person" size={20} color={C.primary} />
                </View>
                <View style={{ flex:1 }}>
                  <Text style={{ fontWeight:'800', color:C.text }}>{b.client || b.vehicle_name}</Text>
                  <Text style={{ color:C.muted, fontSize:11 }}>{b.vehicle || b.dates || ''}</Text>
                </View>
                <Badge label={b.status==='pending'?'En attente':'Confirmé'} color={b.status==='pending'?C.warning:C.success} />
              </View>
              {b.amount > 0 && <Text style={{ color:C.primary, fontWeight:'900', fontSize:15, marginTop:10, textAlign:'right' }}>{fmtNum(b.amount)} FCFA</Text>}
            </View>
          ))}
        </ScrollView>
      )}
      {ownerTab === 'vehicles' && (
        <ScrollView style={{ padding:16 }} refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}>
          <Text style={{ fontWeight:'900', fontSize:18, color:C.text, marginBottom:14 }}>Mes véhicules</Text>
          {vehicles.map(v => <VehicleCard key={v.id} v={v} onPress={() => {}} />)}
        </ScrollView>
      )}
      {ownerTab === 'dash' && (
      <ScrollView style={{ padding:16 }}
        refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}>
        <View style={{ flexDirection:'row', gap:8, marginBottom:12 }}>
          {[{l:'Vehicules',v:vehicles.length,c:C.info},{l:'En location',v:active.length,c:'#7C3AED'},{l:'Solde',v:balance===null?'—':fmtNum(balance),c:C.success}].map(s=>(
            <View key={s.l} style={{ flex:1, backgroundColor:s.c+'15', borderRadius:14, padding:12, alignItems:'center' }}>
              <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontSize:15, fontWeight:'900', color:s.c }}>{s.v}</Text>
              <Text style={{ fontSize:10, color:C.muted, marginTop:2, textAlign:'center' }}>{s.l}</Text>
            </View>
          ))}
        </View>
        <View style={{ backgroundColor:'#F0FDF4', borderRadius:14, padding:12, marginBottom:14, flexDirection:'row', alignItems:'center', gap:8 }}>
          <Ionicons name="shield-checkmark" size={20} color={C.success} />
          <Text style={{ color:'#166534', fontSize:11, flex:1 }}>Votre part est conservée sous séquestre pendant la location puis versée automatiquement au retour du véhicule.</Text>
        </View>
        {notifs.length > 0 && (
          <>
            <SectionTitle title="Notifications" />
            {notifs.slice(0,4).map(n => (
              <View key={n.id} style={{ backgroundColor:n.is_read?C.card:'#EFF6FF', borderRadius:14, padding:12, marginBottom:8, borderWidth:n.is_read?0:1, borderColor:'#BFDBFE' }}>
                <Text style={{ fontWeight:'700', color:C.text, fontSize:12 }}>{n.title}</Text>
                <Text style={{ color:C.muted, fontSize:11, marginTop:2 }}>{n.message}</Text>
              </View>
            ))}
          </>
        )}
        <SectionTitle title="Locations en cours" />
        {active.length === 0 && <Text style={{ color:C.muted, fontSize:12, marginBottom:12 }}>Aucune location en cours.</Text>}
        {active.map(b => (
          <View key={b.id} style={{ backgroundColor:C.card, borderRadius:14, padding:12, marginBottom:10 }}>
            <View style={{ flexDirection:'row', justifyContent:'space-between', alignItems:'center' }}>
              <Text numberOfLines={1} style={{ fontWeight:'800', color:C.text, fontSize:13, flex:1, marginRight:8 }}>{b.vehicle_name}</Text>
              <Badge label={b.status==='confirmed'?'Confirmee':'En cours'} color={b.status==='confirmed'?C.info:'#7C3AED'} />
            </View>
            <Text style={{ color:C.muted, fontSize:11, marginTop:4 }}>
              {b.client_name} · {b.start_date} → {b.end_date}
              {b.driver_type==='owner' ? ' · Votre chauffeur requis' : b.driver_type==='internal' ? ' · Chauffeur AutoLink' : ''}
            </Text>
            <View style={{ flexDirection:'row', justifyContent:'space-between', alignItems:'center', marginTop:8 }}>
              <Text style={{ color:C.muted, fontSize:10 }}>Votre part : {Number(b.owner_amount||0).toLocaleString()} F ({b.escrow_status==='held'?'sous séquestre':'versée'})</Text>
              <TouchableOpacity onPress={()=>markBack(b.id)} disabled={busy===b.id}
                style={{ backgroundColor:C.success+'18', borderRadius:8, paddingHorizontal:10, paddingVertical:6 }}>
                <Text style={{ color:C.success, fontSize:11, fontWeight:'700' }}>{busy===b.id?'…':'Vehicule recupere'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}
        <SectionTitle title="Mes véhicules" />
        {vehicles.length === 0 && <Text style={{ color:C.muted, fontSize:12 }}>{online?'Aucun véhicule enregistré.':'API injoignable.'}</Text>}
        {vehicles.map(v => {
          const st = V_ST[v.status] || V_ST.pending;
          return (
            <View key={v.id} style={{ backgroundColor:C.card, borderRadius:16, overflow:'hidden', marginBottom:12, shadowColor:'#000', shadowOpacity:0.06, elevation:3 }}>
              <Image source={{ uri:v.image }} style={{ width:'100%', height:130 }} resizeMode="cover" />
              <View style={{ padding:14, flexDirection:'row', alignItems:'center', justifyContent:'space-between' }}>
                <View style={{ flex:1, marginRight:10 }}>
                  <Text numberOfLines={1} style={{ fontWeight:'800', color:C.text, fontSize:14 }}>{v.name}</Text>
                  <Text numberOfLines={1} style={{ color:C.muted, fontSize:11, fontFamily:Platform.OS==='ios'?'Courier':'monospace' }}>{v.plate}</Text>
                </View>
                <View style={{ alignItems:'flex-end' }}>
                  <Badge label={st.l} color={st.c} />
                  <Text style={{ fontWeight:'900', color:C.primary, fontSize:15, marginTop:4 }}>{fmtNum(v.rate)}/j</Text>
                </View>
              </View>
            </View>
          );
        })}
        <TouchableOpacity onPress={logout} style={{ borderWidth:2, borderColor:C.error, borderRadius:14, paddingVertical:14, alignItems:'center', marginTop:8, flexDirection:'row', justifyContent:'center', gap:8 }}>
          <Ionicons name="log-out-outline" size={18} color={C.error} />
          <Text style={{ color:C.error, fontWeight:'700', fontSize:15 }}>Se déconnecter</Text>
        </TouchableOpacity>
      </ScrollView>
      )}
      </View>
      <TabBar tabs={OWNER_TABS} active={ownerTab} onPress={setOwnerTab} />
    </SafeAreaView>
  );
}

function DriverRetired({ user, logout }) {
  return (
    <SafeAreaView style={{ flex:1, backgroundColor:C.primaryDark, alignItems:'center', justifyContent:'center', padding:28 }}>
      <View style={{ width:72, height:72, borderRadius:24, backgroundColor:C.info+'22', alignItems:'center', justifyContent:'center', marginBottom:20 }}>
        <Ionicons name="information-circle" size={40} color={C.info} />
      </View>
      <Text style={{ color:'#fff', fontWeight:'900', fontSize:20, textAlign:'center', marginBottom:10 }}>Compte chauffeur retire</Text>
      <Text style={{ color:'rgba(255,255,255,0.7)', fontSize:13, textAlign:'center', lineHeight:20, marginBottom:6 }}>
        Le role chauffeur n'est plus actif sur AutoLink.
      </Text>
      <Text style={{ color:'rgba(255,255,255,0.5)', fontSize:11, textAlign:'center', lineHeight:17, marginBottom:24 }}>
        Vos donnees historiques sont conservees. Pour toute question ou pour convertir ce compte, contactez le support.
      </Text>
      <TouchableOpacity onPress={openWhatsApp}
        style={{ flexDirection:'row', alignItems:'center', gap:8, backgroundColor:'#25D366', borderRadius:14, paddingVertical:13, paddingHorizontal:22, marginBottom:12 }}>
        <Ionicons name="logo-whatsapp" size={18} color="#fff" />
        <Text style={{ color:'#fff', fontWeight:'700', fontSize:14 }}>Contacter le support</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={logout} style={{ paddingVertical:10 }}>
        <Text style={{ color:'rgba(255,255,255,0.5)', fontSize:12 }}>Se déconnecter</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

function AdminDash({ user, logout }) {
  const [stats, setStats] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [users, setUsers] = useState([]);
  const [online, setOnline] = useState(true);
  const [tab, setTab] = useState('live'); // live | comptes

  const load = useCallback(async () => {
    try {
      const [s, b, u] = await Promise.all([api.stats(), api.bookings(), api.users()]);
      setStats(s);
      setBookings(b.results || b);
      setUsers(u.results || u);
      setOnline(true);
    } catch { setOnline(false); }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 8000); // synchro quasi-instantanee
    return () => clearInterval(t);
  }, [load]);

  const setStatus = async (id, status) => {
    try { await api.setStatus(id, status); await load(); }
    catch (e) { Alert.alert('Erreur', e.data?.detail || 'Action impossible pour le moment.'); }
  };
  const toggleUser = async (u) => {
    try { await api.setUser(u.id, { is_active: !u.is_active }); await load(); }
    catch (e) { Alert.alert('Erreur', e.data?.detail || 'Impossible de modifier ce compte.'); }
  };
  const setRole = async (u, role) => {
    try { await api.setUser(u.id, { role }); await load(); }
    catch (e) { Alert.alert('Erreur', e.data?.detail || 'Impossible de changer ce role.'); }
  };

  const disputed = bookings.filter(b => b.status === 'disputed');
  const pendingB = bookings.filter(b => b.status === 'pending');
  const ROLE_LABEL = { CLIENT:'Client', OWNER:'Gestionnaire', DRIVER:'Chauffeur', ADMIN:'Admin', CONTROLLER:'Controleur' };

  return (
    <SafeAreaView style={{ flex:1, backgroundColor:C.dark }}>
      <LinearGradient colors={[C.dark, C.primary]} style={{ padding:20, paddingTop:14, paddingBottom:14 }}>
        <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />
        <View style={{ flexDirection:'row', alignItems:'center', justifyContent:'space-between' }}>
          <View style={{ flex:1, marginRight:10 }}>
            <Text style={{ color:'rgba(255,255,255,0.7)', fontSize:12 }}>Administration</Text>
            <Text numberOfLines={1} style={{ color:'#fff', fontWeight:'900', fontSize:19 }}>AutoLink Pro</Text>
          </View>
          <View style={{ flexDirection:'row', alignItems:'center', gap:8 }}>
            <View style={{ flexDirection:'row', alignItems:'center', gap:4, backgroundColor:'rgba(255,255,255,0.15)', borderRadius:20, paddingHorizontal:10, paddingVertical:5 }}>
              <View style={{ width:7, height:7, borderRadius:4, backgroundColor: online ? '#4ADE80' : '#F87171' }} />
              <Text style={{ color:'#fff', fontSize:10, fontWeight:'700' }}>{online ? 'En ligne' : 'Hors ligne'}</Text>
            </View>
            <TouchableOpacity onPress={logout} style={{ backgroundColor:'rgba(255,255,255,0.15)', borderRadius:10, padding:8 }}>
              <Ionicons name="log-out-outline" size={18} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>
      </LinearGradient>

      <View style={{ flexDirection:'row', backgroundColor:C.card, borderBottomWidth:1, borderBottomColor:C.border }}>
        {[['live','En direct'],['comptes','Comptes & roles']].map(([id,l]) => (
          <TouchableOpacity key={id} onPress={() => setTab(id)}
            style={{ flex:1, paddingVertical:12, alignItems:'center', borderBottomWidth:2, borderBottomColor: tab===id ? C.primary : 'transparent' }}>
            <Text style={{ color: tab===id ? C.primary : C.muted, fontWeight:'700', fontSize:13 }}>{l}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView style={{ padding:16 }}
        refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}>
        {tab === 'live' && (
          <>
            <View style={{ flexDirection:'row', gap:8, marginBottom:12 }}>
              {[{l:'Utilisateurs',v:stats?stats.users:'—',c:C.info},{l:'Vehicules',v:stats?stats.vehicles:'—',c:C.primary},{l:'Reservations',v:stats?stats.bookings_total:'—',c:'#7C3AED'}].map(s=>(
                <View key={s.l} style={{ flex:1, backgroundColor:s.c+'15', borderRadius:14, padding:12, alignItems:'center' }}>
                  <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontSize:15, fontWeight:'900', color:s.c }}>{s.v}</Text>
                  <Text style={{ fontSize:10, color:C.muted, marginTop:2, textAlign:'center' }}>{s.l}</Text>
                </View>
              ))}
            </View>
            <View style={{ flexDirection:'row', gap:8, marginBottom:14 }}>
              {[{l:'En attente',v:stats?stats.bookings_pending:'—',c:C.warning},{l:'En cours',v:stats?stats.bookings_active:'—',c:C.info},{l:'Commission',v:stats?fmtNum(stats.commission_total):'—',c:C.success}].map(s=>(
                <View key={s.l} style={{ flex:1, backgroundColor:s.c+'15', borderRadius:14, padding:12, alignItems:'center' }}>
                  <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontSize:15, fontWeight:'900', color:s.c }}>{s.v}</Text>
                  <Text style={{ fontSize:10, color:C.muted, marginTop:2, textAlign:'center' }}>{s.l}</Text>
                </View>
              ))}
            </View>
            {disputed.length > 0 && (
              <>
                <View style={{ backgroundColor:'#FEE2E2', borderRadius:14, padding:12, marginBottom:10, flexDirection:'row', alignItems:'center', gap:8 }}>
                  <Ionicons name="warning" size={20} color={C.error} />
                  <Text style={{ color:'#991B1B', fontWeight:'600', fontSize:12, flex:1 }}>{disputed.length} litige(s) à arbitrer — paiement gelé</Text>
                </View>
                {disputed.map(b => (
                  <View key={b.id} style={{ backgroundColor:'#FFF5F5', borderRadius:14, padding:12, marginBottom:10, borderWidth:1, borderColor:'#FECACA' }}>
                    <Text style={{ fontWeight:'800', color:C.text, fontSize:13 }}>BK-{String(b.id).padStart(4,'0')} — {b.client_name}</Text>
                    <Text style={{ color:C.muted, fontSize:11 }}>{b.vehicle_name} · {Number(b.subtotal).toLocaleString()} F bloques</Text>
                    {b.dispute_reason ? <Text style={{ color:C.error, fontSize:11, fontStyle:'italic', marginTop:3 }}>"{b.dispute_reason}"</Text> : null}
                    <View style={{ flexDirection:'row', gap:8, marginTop:10 }}>
                      <TouchableOpacity onPress={() => api.resolve(b.id,'refund').then(load).catch(()=>{})}
                        style={{ flex:1, backgroundColor:C.error, borderRadius:8, paddingVertical:8, alignItems:'center' }}>
                        <Text style={{ color:'#fff', fontSize:11, fontWeight:'700' }}>Rembourser client</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => api.resolve(b.id,'release').then(load).catch(()=>{})}
                        style={{ flex:1, backgroundColor:C.success, borderRadius:8, paddingVertical:8, alignItems:'center' }}>
                        <Text style={{ color:'#fff', fontSize:11, fontWeight:'700' }}>Payer proprio</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </>
            )}
            <SectionTitle title="Reservations en direct" />
            <Text style={{ color:C.muted, fontSize:10, marginBottom:10 }}>Confirmées automatiquement après paiement — supervision uniquement.</Text>
            {bookings.length === 0 && <Text style={{ color:C.muted, textAlign:'center', marginTop:20 }}>{online ? 'Aucune réservation.' : 'API injoignable.'}</Text>}
            {bookings.slice(0, 30).map(b => (
              <View key={b.id} style={{ backgroundColor:C.card, borderRadius:14, padding:12, marginBottom:10, shadowColor:'#000', shadowOpacity:0.04, elevation:2 }}>
                <View style={{ flexDirection:'row', alignItems:'center', justifyContent:'space-between', marginBottom:4 }}>
                  <Text numberOfLines={1} style={{ fontWeight:'800', color:C.text, fontSize:13, flex:1, marginRight:8 }}>
                    BK-{String(b.id).padStart(4,'0')} — {b.client_name || 'Client'}
                  </Text>
                  <Badge label={STATUS_LABEL[b.status] || b.status} color={STATUS_COLOR[b.status] || C.muted} />
                </View>
                <Text numberOfLines={1} style={{ color:C.muted, fontSize:11 }}>
                  {b.vehicle_name} · {b.start_date} → {b.end_date}{b.driver_name ? ` · Chauffeur : ${b.driver_name}` : ''}
                </Text>
                <View style={{ flexDirection:'row', alignItems:'center', justifyContent:'space-between', marginTop:6 }}>
                  <Text style={{ fontWeight:'900', color:C.primary, fontSize:14 }}>{Number(b.subtotal).toLocaleString()} F</Text>
                  {b.escrow_status ? (
                    <Text style={{ color:C.muted, fontSize:9 }}>
                      {b.escrow_status==='held'?'Paiement sous séquestre':b.escrow_status==='released'?'Proprio payé':b.escrow_status==='refunded'?'Client remboursé':'Paiement gelé'}
                    </Text>
                  ) : null}
                </View>
              </View>
            ))}
          </>
        )}

        {tab === 'comptes' && (
          <>
            <SectionTitle title="Gestion des comptes" />
            <Text style={{ color:C.muted, fontSize:11, marginBottom:12 }}>
              Activez/suspendez les comptes et attribuez les roles chauffeur ou controleur.
            </Text>
            {users.map(u => (
              <View key={u.id} style={{ backgroundColor:C.card, borderRadius:14, padding:12, marginBottom:10, shadowColor:'#000', shadowOpacity:0.04, elevation:2 }}>
                <View style={{ flexDirection:'row', alignItems:'center', justifyContent:'space-between' }}>
                  <View style={{ flex:1, marginRight:8 }}>
                    <Text numberOfLines={1} style={{ fontWeight:'800', color:C.text, fontSize:13 }}>{u.first_name} {u.last_name}</Text>
                    <Text numberOfLines={1} style={{ color:C.muted, fontSize:11 }}>{u.email}</Text>
                  </View>
                  <Badge label={ROLE_LABEL[u.role] || u.role} color={u.role==='ADMIN'?C.error:u.role==='DRIVER'?C.info:u.role==='CONTROLLER'?'#7C3AED':C.primary} />
                </View>
                <View style={{ flexDirection:'row', alignItems:'center', justifyContent:'space-between', marginTop:8 }}>
                  <View style={{ flexDirection:'row', gap:6 }}>
                    {u.role !== 'ADMIN' && (
                      <>
                        {/* Le rôle chauffeur est retiré — on peut seulement déclasser
                            les comptes DRIVER existants (données conservées en backend) */}
                        {u.role === 'DRIVER' && (
                          <TouchableOpacity onPress={() => setRole(u, 'CLIENT')}
                            style={{ backgroundColor:C.info+'18', borderRadius:8, paddingHorizontal:8, paddingVertical:5 }}>
                            <Text style={{ color:C.info, fontSize:10, fontWeight:'700' }}>Retirer chauffeur</Text>
                          </TouchableOpacity>
                        )}
                        <TouchableOpacity onPress={() => setRole(u, u.role === 'CONTROLLER' ? 'CLIENT' : 'CONTROLLER')}
                          style={{ backgroundColor:'#7C3AED18', borderRadius:8, paddingHorizontal:8, paddingVertical:5 }}>
                          <Text style={{ color:'#7C3AED', fontSize:10, fontWeight:'700' }}>{u.role === 'CONTROLLER' ? 'Retirer controleur' : 'Nommer controleur'}</Text>
                        </TouchableOpacity>
                      </>
                    )}
                  </View>
                  <TouchableOpacity onPress={() => toggleUser(u)}
                    style={{ backgroundColor:(u.is_active ? C.success : C.error)+'18', borderRadius:8, paddingHorizontal:10, paddingVertical:5 }}>
                    <Text style={{ color:u.is_active ? C.success : C.error, fontSize:11, fontWeight:'700' }}>{u.is_active ? 'Actif' : 'Suspendu'}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </>
        )}
        <View style={{ height:20 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

function ControllerDash({ user, logout }) {
  return (
    <SafeAreaView style={{ flex:1, backgroundColor:C.dark }}>
      <LinearGradient colors={[C.dark, C.primary]} style={{ padding:20, paddingTop:14, paddingBottom:20 }}>
        <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />
        <View style={{ flexDirection:'row', alignItems:'center', justifyContent:'space-between' }}>
          <View style={{ flex:1, marginRight:10 }}>
            <Text style={{ color:'rgba(255,255,255,0.7)', fontSize:12 }}>Controleur</Text>
            <Text numberOfLines={1} style={{ color:'#fff', fontWeight:'900', fontSize:19 }}>{user.firstName} {user.lastName}</Text>
          </View>
          <TouchableOpacity onPress={logout} style={{ backgroundColor:'rgba(255,255,255,0.15)', borderRadius:10, padding:8 }}>
            <Ionicons name="log-out-outline" size={18} color="#fff" />
          </TouchableOpacity>
        </View>
      </LinearGradient>
      <ScrollView style={{ padding:16 }}>
        <View style={{ flexDirection:'row', gap:8, marginBottom:14 }}>
          {[{l:'Inspections',v:user.inspections||0,c:C.primary},{l:'Ce mois',v:'0',c:C.success},{l:'Litiges',v:'0',c:C.warning}].map(s=>(
            <View key={s.l} style={{ flex:1, backgroundColor:s.c+'15', borderRadius:14, padding:12, alignItems:'center' }}>
              <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontSize:15, fontWeight:'900', color:s.c }}>{s.v}</Text>
              <Text style={{ fontSize:10, color:C.muted, marginTop:2, textAlign:'center' }}>{s.l}</Text>
            </View>
          ))}
        </View>
        <SectionTitle title="Dernieres inspections" />
        <View style={{ backgroundColor:C.card, borderRadius:14, padding:18, alignItems:'center' }}>
          <Text style={{ color:C.muted, fontSize:12, textAlign:'center' }}>Aucune inspection enregistrée pour le moment.</Text>
        </View>
        <TouchableOpacity onPress={logout} style={{ borderWidth:2, borderColor:C.error, borderRadius:14, paddingVertical:14, alignItems:'center', marginTop:8, flexDirection:'row', justifyContent:'center', gap:8 }}>
          <Ionicons name="log-out-outline" size={18} color={C.error} />
          <Text style={{ color:C.error, fontWeight:'700', fontSize:15 }}>Se déconnecter</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

function IntermediaryDash({ user, logout }) {
  const [bookings, setBookings] = useState([]);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    try { const b = await api.bookings(); setBookings(b.results || b || []); } catch {}
  }, []);
  useEffect(() => { load(); }, [load]);

  const code = user.referral_code || '—';
  const earned = bookings.filter(b => ['confirmed','active','completed'].includes(b.status))
    .reduce((s,b) => s + Number(b.intermediary_commission || 0), 0);
  const B_ST = { pending:'En attente', confirmed:'Confirmé', active:'En cours', completed:'Terminé', cancelled:'Annulé', disputed:'Litige' };

  const copyCode = () => {
    Share.share({ message: `Mon code intermediaire AutoLink Pro : ${code}\nInscrivez-vous avec ce code pour soutenir mon activité.` })
      .catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <SafeAreaView style={{ flex:1, backgroundColor:C.dark }}>
      <LinearGradient colors={['#2E1065', '#7C3AED']} style={{ padding:20, paddingTop:14 }}>
        <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />
        <View style={{ flexDirection:'row', alignItems:'center', justifyContent:'space-between' }}>
          <View style={{ flex:1, marginRight:10 }}>
            <Text style={{ color:'rgba(255,255,255,0.7)', fontSize:12 }}>Intermediaire</Text>
            <Text numberOfLines={1} style={{ color:'#fff', fontWeight:'900', fontSize:19 }}>{user.firstName} {user.lastName}</Text>
          </View>
          <TouchableOpacity onPress={logout} style={{ backgroundColor:'rgba(255,255,255,0.15)', borderRadius:10, padding:8 }}>
            <Ionicons name="log-out-outline" size={18} color="#fff" />
          </TouchableOpacity>
        </View>
        <TouchableOpacity onPress={copyCode} style={{ marginTop:14, backgroundColor:'rgba(255,255,255,0.15)', borderRadius:12, padding:12, alignItems:'center' }}>
          <Text style={{ color:'rgba(255,255,255,0.7)', fontSize:11, marginBottom:2 }}>Votre code intermediaire — touchez pour partager</Text>
          <Text style={{ color:'#fff', fontWeight:'900', fontSize:22, letterSpacing:2 }}>
            {code} {copied ? ' ✓' : ''}
          </Text>
        </TouchableOpacity>
      </LinearGradient>
      <ScrollView style={{ padding:16 }}>
        <View style={{ flexDirection:'row', gap:8, marginBottom:14 }}>
          {[{l:'Reservations',v:bookings.length,c:C.primary},{l:'Commissions',v:fmtNum(earned),c:C.success},{l:'Taux',v:`${Number(user.commission_rate ?? 5)}%`,c:C.warning}].map(s=>(
            <View key={s.l} style={{ flex:1, backgroundColor:s.c+'15', borderRadius:14, padding:12, alignItems:'center' }}>
              <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontSize:15, fontWeight:'900', color:s.c }}>{s.v}</Text>
              <Text style={{ fontSize:10, color:C.muted, marginTop:2, textAlign:'center' }}>{s.l}</Text>
            </View>
          ))}
        </View>
        <SectionTitle title="Reservations attribuees" />
        {bookings.length === 0 ? (
          <View style={{ backgroundColor:C.card, borderRadius:14, padding:18, alignItems:'center' }}>
            <Text style={{ color:C.muted, fontSize:12, textAlign:'center' }}>Partagez votre code pour commencer à gagner des commissions.</Text>
          </View>
        ) : bookings.map(b => (
          <View key={b.id} style={{ backgroundColor:C.card, borderRadius:14, padding:14, marginBottom:10, borderWidth:1, borderColor:C.border }}>
            <View style={{ flexDirection:'row', justifyContent:'space-between', marginBottom:4 }}>
              <Text style={{ fontWeight:'700', color:C.text, fontSize:13 }}>BK-{String(b.id).padStart(4,'0')} — {b.vehicle_name}</Text>
              <Badge label={B_ST[b.status] || b.status} color={b.status==='completed'?C.success:b.status==='pending'?C.warning:C.info} />
            </View>
            <Text style={{ color:C.muted, fontSize:11 }}>{b.client_name} · {b.start_date} → {b.end_date}</Text>
            <Text style={{ color:'#7C3AED', fontWeight:'900', fontSize:13, marginTop:4 }}>+{fmtNum(b.intermediary_commission || 0)} F</Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── BOOKING MODAL ────────────────────────────────────────────────────────────
function BookingModal({ vehicle, onClose, onDone }) {
  const [step, setStep] = useState(1);
  const [rt, setRt] = useState(RENTAL_TYPES[2]);
  const [days, setDays] = useState(2);
  const [date, setDate] = useState('');
  const [pickup, setPickup] = useState('');
  const [dropoffCity, setDropoffCity] = useState(vehicle?.current_city || vehicle?.city || '');
  const [cities, setCities] = useState([]);
  const [agentCode, setAgentCode] = useState('');
  const [agentOk, setAgentOk] = useState(null);
  const [pay, setPay] = useState('wallet');
  const [phone, setPhone] = useState('');
  const [driverType, setDriverType] = useState('internal');
  const [done, setDone] = useState(false);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [quote, setQuote] = useState(null);
  const [quoteError, setQuoteError] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const submitting = useRef(false);
  const bookingPayload = React.useMemo(() => {
    const match = date.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    const start = match ? `${match[3]}-${match[2]}-${match[1]}` : date;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return null;
    const end = new Date(`${start}T12:00:00Z`);
    if (!Number.isFinite(end.getTime()) || end.toISOString().slice(0, 10) !== start) return null;
    end.setUTCDate(end.getUTCDate() + (rt.id === 'longhaul' ? days : 1));
    return { vehicle: vehicle.id, start_date: start, end_date: end.toISOString().slice(0, 10), driver_type: 'internal', dropoff_city: dropoffCity };
  }, [date, days, rt.id, vehicle.id, dropoffCity]);
  const quoteKey = JSON.stringify(bookingPayload);
  const quotation = quote?.key === quoteKey ? quote.data : null;
  const canPay = !!quotation && accepted && authorized && (pay !== 'wallet' || Number(quotation.shortfall) === 0);

  useEffect(() => {
    api.facets().then((data) => setCities(data.cities || [])).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setQuote(null); setQuoteError('');
    if (bookingPayload) api.quote(bookingPayload)
      .then(data => { if (active) setQuote({ key: quoteKey, data }); })
      .catch(() => { if (active) setQuoteError('Tarif indisponible. Vérifiez les dates, la disponibilité du véhicule et votre connexion.'); });
    return () => { active = false; };
  }, [bookingPayload, quoteKey]);

  const submit = async () => {
    if (submitting.current || !canPay) return;
    submitting.current = true;
    setBusy(true);
    try {
      // date JJ/MM/AAAA → AAAA-MM-JJ
      const latest = await api.quote(bookingPayload);
      if (Number(latest.subtotal) !== Number(quotation.subtotal)) {
        setQuote({ key: quoteKey, data: latest });
        throw Object.assign(new Error('Tarif actualisé'), { data: { payment: 'Le tarif a été actualisé. Vérifiez le nouveau montant avant de confirmer.' } });
      }
      if (pay === 'wallet' && Number(latest.shortfall) > 0) {
        setQuote({ key: quoteKey, data: latest });
        throw Object.assign(new Error('Solde insuffisant'), { data: { payment: 'Rechargez votre portefeuille avant de payer.' } });
      }
      const res = await api.newBooking({
        ...bookingPayload,
        pickup_address: pickup,
        terms_accepted: accepted,
        debit_authorized: authorized,
        payment_method: pay,
        agent_code: agentCode || '',
        notes: `Type: ${rt.label} | Tel: ${phone || '—'}`,
      });
      // Stripe / PayPal : la réservation attend le paiement externe
      if (res?.payment_url) {
        setBusy(false);
        onClose?.();
        Alert.alert('Paiement requis',
          'Votre réservation est enregistrée. Finalisez le paiement dans le navigateur pour la confirmer automatiquement.',
          [{ text: 'Payer maintenant', onPress: () => Linking.openURL(res.payment_url) },
           { text: 'Plus tard', style: 'cancel' }]);
        return;
      }
      setSaved(res?.status === 'confirmed');
      onDone?.();
    } catch (e) {
      const msg = e?.data?.payment || e?.data?.vehicle || e?.data?.driver_type;
      Alert.alert('Réservation impossible', String(msg || 'Paiement non effectue — aucune réservation créée. Verifiez votre connexion et votre solde.'));
      return;
    } finally {
      submitting.current = false;
      setBusy(false);
    }
    setDone(true);
  };

  const estimatedPrice = (() => {
    if (!vehicle) return 0;
    if (rt.id==='3h')        return Math.max(Math.round(vehicle.rate*0.15), 15000);
    if (rt.id==='8h')        return Math.max(Math.round(vehicle.rate*0.30), 25000);
    if (rt.id==='24h')       return vehicle.rate;
    if (rt.id==='intercity') return Math.max(Math.round(vehicle.rate*1.5), 60000);
    return vehicle.rate * days;
  })();

  const chk = txt => { const u=txt.toUpperCase(); setAgentCode(u); setAgentOk(u ? true : null); };
  const price = Number(quotation?.subtotal ?? estimatedPrice);
  const deposit = 0;

  if (done) return (
    <Modal visible animationType="fade" transparent>
      <View style={{ flex:1, backgroundColor:'rgba(0,0,0,0.7)', justifyContent:'center', padding:20 }}>
        <View style={{ backgroundColor:C.bg, borderRadius:24, padding:28, alignItems:'center' }}>
          <Ionicons name="checkmark-circle" size={64} color={C.success} />
          <Text style={{ fontSize:20, fontWeight:'900', color:C.text, lineHeight:28, marginTop:12, marginBottom:8, textAlign:'center' }}>
            {saved ? 'Réservation confirmée' : 'Réservation enregistrée'}
          </Text>
          <Text style={{ color:C.muted, textAlign:'center' }}>{vehicle.name} — {rt.label}</Text>
          {driverType === 'internal' && <Text style={{ color:C.info, fontSize:12, fontWeight:'600', marginTop:4 }}>Un chauffeur AutoLink vous est assigne automatiquement.</Text>}
          {driverType === 'owner' && <Text style={{ color:C.info, fontSize:12, fontWeight:'600', marginTop:4 }}>Le propriétaire se présentera avec son chauffeur.</Text>}
          {agentOk && <Text style={{ color:C.success, fontSize:12, fontWeight:'600', marginTop:4 }}>Code agent {agentCode} applique</Text>}
          <Text style={{ fontSize:22, fontWeight:'900', color:C.primary, marginVertical:12 }}>{fmtNum(price)}</Text>
          <Text style={{ color:C.success, fontSize:11, marginBottom:20, textAlign:'center' }}>
            {saved ? 'Paiement confirmé. Retrouvez le suivi dans vos réservations.' : 'Demande enregistrée. Consultez vos réservations pour suivre son statut.'}
          </Text>
          <TouchableOpacity onPress={onClose} style={{ backgroundColor:C.primary, borderRadius:14, paddingVertical:14, paddingHorizontal:32 }}>
            <Text style={{ color:'#fff', fontWeight:'700', fontSize:15 }}>Fermer</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );

  return (
    <Modal visible animationType="slide" transparent>
      <View style={{ flex:1, backgroundColor:'rgba(0,0,0,0.5)', justifyContent:'flex-end' }}>
        <View style={{ backgroundColor:C.bg, borderTopLeftRadius:24, borderTopRightRadius:24, maxHeight:SH*0.9 }}>
          <View style={{ width:40, height:4, backgroundColor:C.border, borderRadius:2, alignSelf:'center', marginTop:12, marginBottom:6 }} />
          <View style={{ flexDirection:'row', alignItems:'center', justifyContent:'space-between', paddingHorizontal:20, paddingBottom:10, borderBottomWidth:1, borderBottomColor:C.border }}>
            <View style={{ flex:1, marginRight:10 }}>
              <Text numberOfLines={1} style={{ fontWeight:'800', fontSize:15, color:C.text }}>{vehicle.name}</Text>
              <Text numberOfLines={1} style={{ color:C.muted, fontSize:11 }}>{vehicle.cat} · {vehicle.fuel} · {vehicle.seats} places</Text>
            </View>
            <TouchableOpacity onPress={onClose}><Ionicons name="close-circle" size={26} color={C.muted} /></TouchableOpacity>
          </View>
          <View style={{ flexDirection:'row', paddingHorizontal:20, paddingVertical:10, gap:6 }}>
            {['Type & date','Options','Paiement'].map((s,i) => (
              <View key={i} style={{ flex:1, alignItems:'center' }}>
                <View style={{ width:22, height:22, borderRadius:11, backgroundColor:step>i?C.success:step===i+1?C.primary:C.border, alignItems:'center', justifyContent:'center', marginBottom:2 }}>
                  <Text style={{ color:'#fff', fontSize:9, fontWeight:'800' }}>{step>i?'v':i+1}</Text>
                </View>
                <Text style={{ fontSize:9, color:step===i+1?C.primary:C.muted, textAlign:'center' }}>{s}</Text>
              </View>
            ))}
          </View>
          <ScrollView style={{ paddingHorizontal:20 }} keyboardShouldPersistTaps="handled">
            {step===1 && (
              <View style={{ paddingBottom:20 }}>
                <Text style={{ fontWeight:'700', color:C.text, marginBottom:8 }}>Type de location</Text>
                {RENTAL_TYPES.map(r => {
                  const on=rt.id===r.id;
                  return (
                    <TouchableOpacity key={r.id} onPress={()=>setRt(r)} style={{ borderWidth:2, borderColor:on?C.primary:C.border, borderRadius:14, padding:12, marginBottom:8, flexDirection:'row', alignItems:'center', gap:10, backgroundColor:on?C.primary+'10':C.card }}>
                      <View style={{ width:32, height:32, borderRadius:10, backgroundColor:on?C.primary:C.border, alignItems:'center', justifyContent:'center' }}>
                        <Ionicons name={r.icon} size={16} color={on?'#fff':C.muted} />
                      </View>
                      <View style={{ flex:1 }}>
                        <Text style={{ fontWeight:'700', color:C.text, fontSize:13 }}>{r.label}</Text>
                        <Text style={{ color:C.muted, fontSize:10 }}>{r.km} km inclus</Text>
                      </View>
                      <Text style={{ fontWeight:'800', color:C.primary, fontSize:12 }}>{r.id==='longhaul'?`${vehicle.rate.toLocaleString()} F/j`:r.id==='3h'?`dès ${Math.max(Math.round(vehicle.rate*0.15),15000).toLocaleString()} F`:r.id==='8h'?`dès ${Math.max(Math.round(vehicle.rate*0.30),25000).toLocaleString()} F`:r.id==='intercity'?`dès ${Math.max(Math.round(vehicle.rate*1.5),60000).toLocaleString()} F`:`${vehicle.rate.toLocaleString()} F`}</Text>
                    </TouchableOpacity>
                  );
                })}
                {rt.id==='longhaul' && <View style={{ flexDirection:'row', alignItems:'center', gap:12, marginTop:8 }}>
                  <TouchableOpacity onPress={()=>setDays(d=>Math.max(2,d-1))} style={{ width:38,height:38,borderRadius:10,backgroundColor:C.primary,alignItems:'center',justifyContent:'center' }}><Ionicons name="remove" size={20} color="#fff" /></TouchableOpacity>
                  <Text style={{ fontSize:20,fontWeight:'900',color:C.text,minWidth:28,textAlign:'center' }}>{days}</Text>
                  <TouchableOpacity onPress={()=>setDays(d=>Math.min(30,d+1))} style={{ width:38,height:38,borderRadius:10,backgroundColor:C.primary,alignItems:'center',justifyContent:'center' }}><Ionicons name="add" size={20} color="#fff" /></TouchableOpacity>
                  <Text style={{ color:C.muted }}>jours</Text>
                </View>}
                <Text style={{ fontWeight:'700', color:C.text, marginTop:12, marginBottom:6 }}>Date de départ</Text>
                <TextInput value={date} onChangeText={setDate} placeholder="JJ/MM/AAAA" placeholderTextColor={C.muted} style={{ borderWidth:1.5, borderColor:C.border, borderRadius:12, padding:12, fontSize:14, backgroundColor:C.card, color:C.text }} />
              </View>
            )}
            {step===2 && (
              <View style={{ paddingBottom:20 }}>
                <Text style={{ fontWeight:'700', color:C.text, marginBottom:6 }}>Adresse de prise en charge</Text>
                <TextInput value={pickup} onChangeText={setPickup} placeholder="Ex: Bonanjo, Douala" placeholderTextColor={C.muted} style={{ borderWidth:1.5, borderColor:C.border, borderRadius:12, padding:12, fontSize:14, backgroundColor:C.card, color:C.text, marginBottom:12 }} />
                <Text style={{ fontWeight:'700', color:C.text, marginBottom:6 }}>Ville de restitution</Text>
                <View style={{ flexDirection:'row', flexWrap:'wrap', gap:8, marginBottom:12 }}>
                  {[dropoffCity, ...cities.filter((city) => city !== dropoffCity)].map((city) => (
                    <TouchableOpacity key={city} onPress={() => setDropoffCity(city)}
                      style={{ borderWidth:1.5, borderColor:dropoffCity===city?C.primary:C.border, backgroundColor:dropoffCity===city?C.primary+'15':C.card, borderRadius:20, paddingHorizontal:12, paddingVertical:8 }}>
                      <Text style={{ color:dropoffCity===city?C.primary:C.text, fontWeight:'700', fontSize:12 }}>{city}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <Text style={{ fontWeight:'700', color:C.text, marginBottom:6 }}>Code agent <Text style={{ fontWeight:'400', color:C.muted }}>(optionnel)</Text></Text>
                <View style={{ position:'relative', marginBottom:12 }}>
                  <TextInput value={agentCode} onChangeText={chk} placeholder="Ex: AL-4F2K9B" placeholderTextColor={C.muted} autoCapitalize="characters" style={{ borderWidth:1.5, borderColor:C.border, borderRadius:12, padding:12, fontSize:14, backgroundColor:C.card, color:C.text, paddingRight:44 }} />
                  {agentCode ? <View style={{ position:'absolute', right:12, top:13 }}><Ionicons name="pricetag" size={20} color={C.muted} /></View> : null}
                </View>
                <Text style={{ fontWeight:'700', color:C.text, marginBottom:8 }}>Location avec chauffeur</Text>
                <View style={{ flexDirection:'row', gap:8, marginBottom:12 }}>
                  {[{id:'internal',l:'Avec chauffeur professionnel',s:'Fourni avec votre véhicule'}].map(o => (
                    <TouchableOpacity key={o.id} disabled={o.off} onPress={()=>setDriverType(o.id)}
                      style={{ flex:1, borderWidth:2, borderRadius:12, padding:10, alignItems:'center', opacity:o.off?0.4:1,
                        borderColor:driverType===o.id?C.primary:C.border, backgroundColor:driverType===o.id?C.primary+'10':C.card }}>
                      <Text style={{ fontWeight:'700', color:C.text, fontSize:12 }}>{o.l}</Text>
                      <Text style={{ color:C.muted, fontSize:9, textAlign:'center' }}>{o.off?'Indisponible':o.s}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <View style={{ backgroundColor:'#EFF6FF', borderRadius:12, padding:12 }}>
                  <Text style={{ color:C.info, fontWeight:'700', fontSize:12, marginBottom:2 }}>Forfait kilometrique</Text>
                  <Text style={{ color:C.info, fontSize:11 }}>{rt.km} km inclus · Au-dela : {vehicle.kmRate} F/km</Text>
                </View>
                <View style={{ backgroundColor:C.card, borderRadius:14, padding:14, marginTop:12, borderWidth:1, borderColor:C.border }}>
                  <Text style={{ fontWeight:'700', color:C.text, marginBottom:8 }}>Recapitulatif</Text>
                  {[['Type',rt.label],['Prise en charge',pickup||'—'],['Agent',agentOk?agentCode:'—']].map(([k,v])=>(
                    <View key={k} style={{ flexDirection:'row', justifyContent:'space-between', marginBottom:5 }}>
                      <Text style={{ color:C.muted, fontSize:12, flexShrink:0, marginRight:10 }}>{k}</Text>
                      <Text numberOfLines={1} style={{ color:C.text, fontSize:12, fontWeight:'600', flexShrink:1, textAlign:'right' }}>{v}</Text>
                    </View>
                  ))}
                  <View style={{ flexDirection:'row', justifyContent:'space-between', marginBottom:5 }}>
                    <Text style={{ color:C.muted, fontSize:12 }}>Location</Text>
                    <Text style={{ color:C.text, fontSize:12, fontWeight:'600' }}>{fmtNum(Number(quotation?.rental_amount ?? price))}</Text>
                  </View>
                  {Number(quotation?.intercity_fee || 0)>0 && <>
                    <View style={{ flexDirection:'row', justifyContent:'space-between', marginBottom:2 }}>
                      <Text style={{ color:'#B45309', fontSize:12 }}>Frais intervilles</Text>
                      <Text style={{ color:'#B45309', fontSize:12, fontWeight:'600' }}>+{fmtNum(quotation.intercity_fee)}</Text>
                    </View>
                    <Text style={{ color:C.muted, fontSize:10, marginBottom:5 }}>Retour du véhicule {quotation?.intercity_details?.dropoff_city ? `de ${quotation.intercity_details.dropoff_city} ` : ''}à la ville de départ ({fmtNum(quotation?.intercity_distance_km)} km)</Text>
                  </>}
                  <View style={{ borderTopWidth:1, borderTopColor:C.border, paddingTop:8, marginTop:4, flexDirection:'row', justifyContent:'space-between' }}>
                    <Text style={{ fontWeight:'800', color:C.text }}>Total a debiter</Text>
                    <Text style={{ fontWeight:'900', color:C.primary, fontSize:15 }}>{fmtNum(price+deposit)}</Text>
                  </View>
                </View>
              </View>
            )}
            {step===3 && (
              <View style={{ paddingBottom:20 }}>
                <Text style={{ fontWeight:'700', color:C.text, marginBottom:6 }}>Numero de telephone</Text>
                <TextInput value={phone} onChangeText={setPhone} placeholder="+237 6XX XX XX XX" placeholderTextColor={C.muted} keyboardType="phone-pad" style={{ borderWidth:1.5, borderColor:C.border, borderRadius:12, padding:12, fontSize:14, backgroundColor:C.card, color:C.text, marginBottom:16 }} />
                {quoteError ? <Text accessibilityRole="alert" style={{ color:C.error, marginBottom:12 }}>{quoteError}</Text> : !quotation ? <Text style={{ color:C.muted, marginBottom:12 }}>Calcul du tarif avec chauffeur…</Text> : null}
                {quotation && <Text style={{ color:C.primary, marginBottom:12 }}>Chauffeur compris dans ce total : {fmtNum(quotation.driver_fee)}. {pay === 'wallet' && Number(quotation.shortfall) > 0 ? `Solde insuffisant : ${fmtNum(quotation.shortfall)} à recharger.` : ''}</Text>}
                <Text style={{ fontWeight:'700', color:C.text, marginBottom:10 }}>Mode de paiement</Text>
                {[{id:'wallet',label:'Solde AutoLink',dot:'#10B981'},{id:'mtn',label:'MTN MoMo',dot:'#FCD34D'},{id:'orange',label:'Orange Money',dot:'#FB923C'},{id:'senbid',label:'SenBid',dot:'#14B8A6'},{id:'paybid',label:'PayBid',dot:'#6366F1'},{id:'stripe',label:'Carte (Stripe)',dot:'#7C3AED'}].map(pm=>(
                  <TouchableOpacity key={pm.id} onPress={()=>setPay(pm.id)} style={{ borderWidth:2, borderColor:pay===pm.id?pm.dot:C.border, borderRadius:14, padding:12, marginBottom:8, flexDirection:'row', alignItems:'center', gap:12, backgroundColor:pay===pm.id?pm.dot+'15':C.card }}>
                    <View style={{ width:28,height:28,borderRadius:8,backgroundColor:pm.dot+'50' }} />
                    <Text numberOfLines={1} style={{ fontWeight:'700', color:C.text, flex:1 }}>{pm.label}</Text>
                    {pay===pm.id && <Ionicons name="checkmark-circle" size={22} color={pm.dot} />}
                  </TouchableOpacity>
                ))}
                <View style={{ backgroundColor:C.card, borderRadius:14, padding:14, borderWidth:1, borderColor:C.border, marginTop:8 }}>
                  <View style={{ flexDirection:'row', alignItems:'center', gap:6, paddingBottom:8, borderBottomWidth:1, borderBottomColor:C.border }}>
                    <Ionicons name="shield-checkmark" size={14} color={C.success} />
                    <Text style={{ color:C.muted, fontSize:11, flex:1 }}>Paiement sécurisé — le montant affiché est le seul débité</Text>
                  </View>
                  <View style={{ flexDirection:'row', justifyContent:'space-between', paddingTop:8 }}>
                    <Text style={{ fontWeight:'800', color:C.text }}>Total a payer</Text>
                    <Text style={{ fontWeight:'900', color:C.primary, fontSize:16 }}>{fmtNum(price+deposit)}</Text>
                  </View>
                </View>
                <TouchableOpacity onPress={() => Linking.openURL('https://autolink-pro.worldwide-international.business/terms').catch(() => Alert.alert('Lien indisponible', 'Consultez les conditions sur le site AutoLink Pro.'))} style={{ paddingVertical:12 }}>
                  <Text style={{ color:C.primary, textDecorationLine:'underline' }}>Lire les conditions de location</Text>
                </TouchableOpacity>
                <View style={{ flexDirection:'row', alignItems:'center', gap:10, marginBottom:10 }}>
                  <Switch value={accepted} onValueChange={setAccepted} accessibilityLabel="Accepter les conditions de location" />
                  <Text style={{ flex:1, color:C.text, fontSize:12 }}>J’accepte les conditions de location avec chauffeur.</Text>
                </View>
                <View style={{ flexDirection:'row', alignItems:'center', gap:10 }}>
                  <Switch value={authorized} onValueChange={setAuthorized} accessibilityLabel="Autoriser le paiement" />
                  <Text style={{ flex:1, color:C.text, fontSize:12 }}>J’autorise le paiement de {fmtNum(price+deposit)}.</Text>
                </View>
              </View>
            )}
          </ScrollView>
          <View style={{ padding:20, gap:10, borderTopWidth:1, borderTopColor:C.border }}>
            {step<3
              ? <View style={{ flexDirection:'row', gap:10 }}>
                  <TouchableOpacity onPress={onClose} style={{ flex:1, borderWidth:2, borderColor:C.muted, borderRadius:14, paddingVertical:14, alignItems:'center' }}><Text style={{ color:C.muted, fontWeight:'700' }}>Annuler</Text></TouchableOpacity>
                  <TouchableOpacity onPress={()=>setStep(s=>s+1)} disabled={step===1&&!date} style={{ flex:2, backgroundColor:step===1&&!date?'#94A3B8':C.primary, borderRadius:14, paddingVertical:14, alignItems:'center', flexDirection:'row', justifyContent:'center', gap:8 }}><Ionicons name="arrow-forward" size={18} color="#fff" /><Text style={{ color:'#fff', fontWeight:'700', fontSize:15 }}>Suivant</Text></TouchableOpacity>
                </View>
              : <View style={{ flexDirection:'row', gap:10 }}>
                  <TouchableOpacity onPress={()=>setStep(2)} style={{ flex:1, borderWidth:2, borderColor:C.muted, borderRadius:14, paddingVertical:14, alignItems:'center' }}><Text style={{ color:C.muted, fontWeight:'700' }}>Retour</Text></TouchableOpacity>
                  <TouchableOpacity onPress={submit} disabled={busy || !canPay} style={{ flex:2, backgroundColor:busy || !canPay?'#94A3B8':C.primary, borderRadius:14, paddingVertical:14, alignItems:'center', flexDirection:'row', justifyContent:'center', gap:8 }}>{busy?<ActivityIndicator color="#fff" size="small"/>:<Ionicons name="shield-checkmark" size={18} color="#fff" />}<Text style={{ color:'#fff', fontWeight:'700', fontSize:15 }}>{busy?'Envoi...':`Payer — ${fmtNum(price+deposit)}`}</Text></TouchableOpacity>
                </View>
            }
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
function AppInner() {
  const [user, setUser] = useState(null);
  const [splash, setSplash] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem('autolink_user')
      .then(d => { if (d) setUser(JSON.parse(d)); })
      .catch(() => {});
  }, []);

  const normalize = (u) => ({
    ...u,
    firstName: u.firstName || u.first_name || '',
    lastName:  u.lastName  || u.last_name  || '',
  });

  const saveSession = async (data) => {
    const u = normalize(data.user);
    await AsyncStorage.setItem('autolink_user', JSON.stringify(u));
    await AsyncStorage.setItem('al_access', data.access);
    await AsyncStorage.setItem('al_refresh', data.refresh);
    setUser(u);
    return u;
  };

  const login = async ({ email, password }) => {
    try {
      const data = await api.login(email, password);
      await saveSession(data);
      return { success: true };
    } catch (e) {
      if (e.status === 400 || e.status === 401) return { success: false, error: 'Email ou mot de passe incorrect.' };
      return { success: false, error: 'Serveur injoignable — verifiez votre connexion puis reessayez.' };
    }
  };

  const googleLogin = async (profile) => {
    try {
      const data = await api.google(profile);
      await saveSession(data);
      return { success: true };
    } catch (e) {
      return { success: false, error: 'Connexion Google impossible — API injoignable.' };
    }
  };

  const otpVerify = async (email, code) => {
    try {
      const data = await api.otpVerify(email, code);
      await saveSession(data);
      return { success: true };
    } catch (e) {
      const first = e.data && (e.data.detail || Object.values(e.data)[0]);
      return { success: false, error: first || 'Verification impossible — reessayez.' };
    }
  };

  const register = async ({ email, password, firstName, lastName, phone }) => {
    try {
      const data = await api.register({
        username: email.split('@')[0] + Date.now() % 1000,
        email, password, password2: password,
        first_name: firstName, last_name: lastName, phone: phone || '', role: 'CLIENT',
      });
      await saveSession(data);
      return { success: true };
    } catch (e) {
      const first = e.data && Object.values(e.data)[0];
      return { success: false, error: Array.isArray(first) ? first[0] : 'Inscription impossible — API injoignable.' };
    }
  };

  const logout = async () => {
    await AsyncStorage.removeItem('autolink_user');
    await AsyncStorage.removeItem('al_access');
    await AsyncStorage.removeItem('al_refresh');
    setUser(null);
  };

  if (splash) return <Splash onDone={() => setSplash(false)} />;

  const renderByRole = () => {
    if (!user) return <LoginScreen />;
    switch (user.role) {
      case 'CLIENT':     return <ClientDash     user={user} logout={logout} />;
      case 'OWNER':      return <OwnerDash       user={user} logout={logout} />;
      case 'DRIVER':     return <DriverRetired   user={user} logout={logout} />;
      case 'ADMIN':      return <AdminDash       user={user} logout={logout} />;
      case 'CONTROLLER': return <ControllerDash  user={user} logout={logout} />;
      case 'INTERMEDIARY': return <IntermediaryDash user={user} logout={logout} />;
      default:           return <LoginScreen />;
    }
  };

  return (
    <AuthCtx.Provider value={{ user, login, logout, register, googleLogin, otpVerify }}>
      {renderByRole()}
    </AuthCtx.Provider>
  );
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({ Poppins_300Light, Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold, Poppins_900Black });
  if (fontError) throw fontError;
  if (!fontsLoaded) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={C.primary} /></View>;
  return (
    <SafeAreaProvider>
      <AppInner />
    </SafeAreaProvider>
  );
}
