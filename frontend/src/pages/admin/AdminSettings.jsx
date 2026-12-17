import React, { useEffect, useState } from 'react';
import AdminLayout from '../../components/admindash/AdminLayout';
import { bookingsAPI, platformAPI, usersAPI, walletAPI } from '../../services/api';
import { useConfirm } from '../../contexts/ConfirmContext';
import {
  Percent, Smartphone, Tag, MapPin, UserCog,
  CheckCircle2, Save, User, Fuel, Route as RouteIcon,
} from 'lucide-react';

const fmt = n => Math.round(Number(n || 0)).toLocaleString((localStorage.getItem('lang') === 'en' ? 'en-GB' : 'fr-FR'));

const GATEWAYS = [
  { id: 'mtn', name: 'MTN Mobile Money', d: 'Agrégateur certifié — Escrow 100 %', dot: 'bg-yellow-400' },
  { id: 'orange', name: 'Orange Money', d: 'Passerelle WebPay / 3D-Secure', dot: 'bg-orange-500' },
  { id: 'stripe', name: 'Carte Visa / Mastercard', d: '3D-Secure V2 — en validation', dot: 'bg-slate-700' },
  { id: 'paypal', name: 'PayPal', d: 'Commandes PayPal', dot: 'bg-blue-700' },
];

const inputCls = 'bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-sm font-black text-slate-900 w-full text-center focus:outline-none focus:ring-2 focus:ring-teal-500';

/* Champs persistés par bloc — un PATCH ne transporte que le bloc sauvegardé. */
const BLOCK_KEYS = {
  commissions: ['commission_rate', 'driver_daily_fee', 'delivery_fee',
    'discount_mid_days', 'discount_mid_percent', 'discount_long_days', 'discount_long_percent'],
  gateways: ['min_withdrawal_amount', 'max_withdrawal_amount', 'withdrawal_daily_cap', 'withdrawal_auto_approve'],
  tiers: ['pricing'],
  intercity: ['driver_return_daily_fee', 'intercity_margin_rate', 'intercity_fallback_speed_kmh',
    'intercity_return_day_hours', 'specific_fuel_consumption_g_kwh', 'engine_utilization_rate',
    'electric_utilization_rate', 'electric_motor_efficiency',
    'default_engine_power_hp', 'consumption_safety_factor', 'min_consumption_l_100km',
    'max_consumption_l_100km', 'fuel_prices', 'fuel_densities'],
  agencies: ['addresses'],
};
const BLOCK_LABELS = {
  commissions: 'Commissions & frais',
  gateways: 'Passerelles & seuils de retrait',
  tiers: 'Grille tarifaire',
  intercity: 'Frais intervilles & carburant',
  agencies: 'Agences & points de retrait',
};

const FUEL_LABELS = {
  essence: 'Essence', super: 'Super', diesel: 'Diesel', gasoil: 'Gazoil',
  hybrid: 'Hybride', electric: 'Électrique',
};

export default function AdminSettings() {
  const confirm = useConfirm();
  const [form, setForm] = useState(null);
  const [initial, setInitial] = useState(null);
  const [configured, setConfigured] = useState([]);
  const [team, setTeam] = useState([]);
  const [savingBlock, setSavingBlock] = useState(null);
  const [savedBlock, setSavedBlock] = useState(null);
  const [errorBlock, setErrorBlock] = useState(null);
  const [error, setError] = useState('');
  const [routes, setRoutes] = useState([]);
  const [routeBusy, setRouteBusy] = useState(0);

  useEffect(() => {
    platformAPI.get().then(({ data }) => { setForm(data); setInitial(data); })
      .catch(() => setError('API injoignable — paramètres indisponibles.'));
    walletAPI.methods().then(({ data }) => setConfigured(data.configured_methods || [])).catch(() => {});
    Promise.all([usersAPI.list({ role: 'ADMIN', page_size: 50 }), usersAPI.list({ role: 'CONTROLLER', page_size: 50 })])
      .then(([a, c]) => setTeam([...(a.data.results || a.data || []), ...(c.data.results || c.data || [])])).catch(() => {});
    bookingsAPI.routeCache().then(({ data }) => setRoutes(data || [])).catch(() => {});
  }, []);

  const patchFuel = (key, fuel, value) => { setForm((f) => ({ ...f, [key]: { ...(f[key] || {}), [fuel]: Number(value) } })); touch(); };

  const saveRoute = async (row) => {
    setRouteBusy(row.id);
    try {
      await bookingsAPI.saveRoute({
        origin_city: row.origin_city, destination_city: row.destination_city,
        distance_km: row.distance_km, duration_hours: row.duration_hours,
      });
    } catch {
      setError('Correction de la distance impossible.');
    }
    setRouteBusy(0);
  };

  const touch = () => setSavedBlock(null);
  const set = (key) => (value) => { setForm((f) => ({ ...f, [key]: value })); touch(); };
  const patchPricing = (key, sub, value) => { setForm((f) => ({ ...f, pricing: { ...f.pricing, [key]: { ...(f.pricing?.[key] || {}), [sub]: Number(value) } } })); touch(); };
  const patchKm = (tier, idx, value) => { setForm((f) => {
    const km = [...(f.pricing?.tier_km?.[tier] || [0, 0])];
    km[idx] = Number(value);
    return { ...f, pricing: { ...f.pricing, tier_km: { ...(f.pricing?.tier_km || {}), [tier]: km } } };
  }); touch(); };
  const patchScalar = (key, value) => { setForm((f) => ({ ...f, pricing: { ...f.pricing, [key]: Number(value) } })); touch(); };
  const blockDirty = (keys) => form && initial && keys.some((k) => JSON.stringify(form[k]) !== JSON.stringify(initial[k]));

  /* Sauvegarde un seul bloc : confirmation puis PATCH partiel. Les champs des
     autres blocs (modifiés ou non) ne sont ni envoyés ni écrasés. */
  const saveBlock = async (block) => {
    const keys = BLOCK_KEYS[block];
    if (!(await confirm({
      title: 'Enregistrer ce bloc ?',
      message: `Les paramètres « ${BLOCK_LABELS[block]} » seront appliqués immédiatement à la plateforme.`,
      confirmLabel: 'Sauvegarder',
    }))) return;
    setSavingBlock(block); setError(''); setErrorBlock(null);
    const payload = Object.fromEntries(keys.map((k) => [k, form[k]]));
    try {
      const { data } = await platformAPI.update(payload);
      const merge = (prev) => {
        const next = { ...prev, tiers: data.tiers, updated_at: data.updated_at };
        keys.forEach((k) => { next[k] = data[k]; });
        return next;
      };
      setForm(merge); setInitial(merge);
      setSavedBlock(block);
      setTimeout(() => setSavedBlock((b) => (b === block ? null : b)), 3000);
    } catch (e) {
      setError(Object.values(e.response?.data || {}).flat()[0] || 'Enregistrement impossible.');
      setErrorBlock(block);
    }
    setSavingBlock(null);
  };

  const SaveBtn = ({ block }) => (
    <div className="flex items-center justify-end gap-2 mt-4 pt-4 border-t border-slate-100">
      {errorBlock === block && error && <span className="text-[11px] font-bold text-red-500 mr-auto">{error}</span>}
      <button onClick={() => saveBlock(block)} disabled={!blockDirty(BLOCK_KEYS[block]) || savingBlock === block}
        className={`flex items-center gap-1.5 text-[11px] font-black px-4 py-2 rounded-xl transition-colors disabled:opacity-40 ${savedBlock === block ? 'bg-emerald-500 text-white' : 'bg-teal-600 hover:bg-teal-700 text-white'}`}>
        {savedBlock === block ? <><CheckCircle2 size={13} /> Sauvegardé</> : <><Save size={13} /> {savingBlock === block ? 'Enregistrement…' : 'Sauvegarder'}</>}
      </button>
    </div>
  );

  if (!form) {
    return (
      <AdminLayout title="Paramètres de la plateforme" subtitle="Commissions, passerelles, tarifs & équipe">
        <p className="text-slate-400 text-sm">{error || 'Chargement…'}</p>
      </AdminLayout>
    );
  }

  const commissionPct = Math.round(Number(form.commission_rate) * 100);
  const hubs = String(form.addresses || '').split('|').map((s) => s.trim()).filter(Boolean);
  const tiers = Array.isArray(form.tiers) ? form.tiers : [];

  return (
    <AdminLayout title="Paramètres de la plateforme" subtitle="Commissions, passerelles, tarifs & équipe">
      {error && !errorBlock && <div className="rounded-xl px-4 py-3 mb-5 bg-red-50 text-red-700 text-[11px] font-bold">{error}</div>}

      <div className="grid lg:grid-cols-2 gap-5 mb-5">
        {/* Commissions */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
          <h3 className="font-black text-slate-900 text-sm flex items-center gap-2 mb-4">
            <Percent size={15} className="text-teal-600" /> Commissions &amp; Frais
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1.5">Commission AutoLink (%)</label>
              <input type="number" min={0} max={100} value={commissionPct}
                onChange={(e) => set('commission_rate')((Math.min(100, Math.max(0, Number(e.target.value))) / 100).toFixed(2))} className={inputCls} />
            </div>
            <div>
              <label className="block text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1.5">Rémunération chauffeur (FCFA / jour)</label>
              <input type="number" min={0} step={500} value={Math.round(Number(form.driver_daily_fee || 0))}
                onChange={(e) => set('driver_daily_fee')(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="block text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1.5">Frais livraison (FCFA)</label>
              <input type="number" min={0} step={500} value={Math.round(Number(form.delivery_fee || 0))}
                onChange={(e) => set('delivery_fee')(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div className="mt-3 border-t border-slate-100 pt-3">
            <div className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-2">Remises longue durée (automatiques à la réservation)</div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1.5">Remise intermédiaire dès (jours)</label>
                <input type="number" min={0} value={Number(form.discount_mid_days || 0)}
                  onChange={(e) => set('discount_mid_days')(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className="block text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1.5">Remise intermédiaire (%)</label>
                <input type="number" min={0} max={50} step={0.5} value={Number(form.discount_mid_percent || 0)}
                  onChange={(e) => set('discount_mid_percent')(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className="block text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1.5">Remise maximale dès (jours)</label>
                <input type="number" min={0} value={Number(form.discount_long_days || 0)}
                  onChange={(e) => set('discount_long_days')(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className="block text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1.5">Remise maximale (%)</label>
                <input type="number" min={0} max={50} step={0.5} value={Number(form.discount_long_percent || 0)}
                  onChange={(e) => set('discount_long_percent')(e.target.value)} className={inputCls} />
              </div>
            </div>
            <p className="text-[10px] text-slate-400 font-semibold mt-2">0 jour = remise désactivée. La remise s'applique sur le tarif de location (hors frais chauffeur et livraison).</p>
          </div>
          <div className="mt-4 bg-slate-50 rounded-xl p-3">
            <div className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1">Répartition — location de 100 000 F (hors frais)</div>
            <div className="flex justify-between text-[11px]"><span className="text-slate-500">Commission AutoLink ({commissionPct} %)</span><strong className="text-slate-900">{fmt(1000 * commissionPct)} F</strong></div>
            <div className="flex justify-between text-[11px]"><span className="text-slate-500">Part propriétaire (auto : {100 - commissionPct} %)</span><strong className="text-teal-700">{fmt(100000 - 1000 * commissionPct)} F</strong></div>
            <div className="flex justify-between text-[11px]"><span className="text-slate-500">Chauffeur (par jour de location)</span><strong className="text-slate-900">{fmt(form.driver_daily_fee)} F/j</strong></div>
            <div className="flex justify-between text-[11px]"><span className="text-slate-500">Livraison (→ plateforme)</span><strong className="text-slate-900">{fmt(form.delivery_fee)} F</strong></div>
          </div>
          <SaveBtn block="commissions" />
        </div>

        {/* Passerelles */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
          <h3 className="font-black text-slate-900 text-sm flex items-center gap-2 mb-4">
            <Smartphone size={15} className="text-teal-600" /> Passerelles de paiement
          </h3>
          <div className="bg-slate-50 rounded-xl p-3 mb-4 space-y-3">
            {[
              ['min_withdrawal_amount', 'Montant min. retrait'],
              ['max_withdrawal_amount', 'Montant max. par retrait'],
              ['withdrawal_daily_cap', 'Plafond cumulé par jour (0 = illimité)'],
            ].map(([key, label]) => (
              <div key={key}>
                <div className="text-[8px] font-black uppercase tracking-widest text-slate-400">{label}</div>
                <div className="flex items-center gap-1.5 mt-1">
                  <input type="number" min={0} step={500} value={Math.round(Number(form[key] || 0))}
                    onChange={(e) => set(key)(e.target.value)} className="bg-transparent text-sm font-black text-slate-900 w-24 focus:outline-none" />
                  <span className="text-[9px] text-slate-400 font-bold">FCFA</span>
                </div>
              </div>
            ))}
            <label className="flex items-center justify-between gap-3 pt-1 border-t border-slate-200 cursor-pointer">
              <div>
                <div className="text-[9px] font-black uppercase tracking-widest text-slate-400">Retraits instantanés</div>
                <div className="text-[10px] text-slate-500 font-medium mt-0.5">Sans validation admin dans les limites ci-dessus</div>
              </div>
              <input type="checkbox" checked={!!form.withdrawal_auto_approve} onChange={(e) => set('withdrawal_auto_approve')(e.target.checked)}
                className="w-4 h-4 accent-teal-600" />
            </label>
          </div>
          <div className="space-y-2">
            {GATEWAYS.map((g) => {
              const on = configured.includes(g.id);
              return (
                <div key={g.id} className="flex items-center gap-3 border border-slate-100 rounded-xl px-3.5 py-2.5">
                  <span className={`w-2.5 h-2.5 rounded-full ${g.dot}`} />
                  <div className="flex-1 min-w-0">
                    <div className="text-[11px] font-black text-slate-800">{g.name}</div>
                    <div className="text-[9px] text-slate-400">{g.d}</div>
                  </div>
                  <span className={`text-[9px] font-black px-2 py-0.5 rounded-md ${on ? 'bg-teal-100 text-teal-700' : 'bg-slate-100 text-slate-500'}`}>
                    {on ? 'Actif' : 'Non configuré'}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="text-[9px] text-slate-400 mt-3">État lu depuis la configuration serveur (variables d'environnement).</p>
          <SaveBtn block="gateways" />
        </div>
      </div>

      {/* Grille tarifaire */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 mb-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-black text-slate-900 text-sm flex items-center gap-2"><Tag size={15} className="text-teal-600" /> Grille tarifaire</h3>
          <span className="text-[9px] text-slate-400 font-bold">Prix indicatif et forfait km modifiables</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="text-[9px] font-black uppercase tracking-widest text-slate-400 border-b border-slate-100">
                <th className="py-2.5 pr-4">Gamme</th>
                <th className="py-2.5 pr-4">Indicatif / jour</th>
                <th className="py-2.5 pr-4">Plage propriétaire</th>
                <th className="py-2.5 pr-4">Km inclus</th>
                <th className="py-2.5 pr-4">Km supplémentaire</th>
                <th className="py-2.5 pr-4">Véhicules</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {tiers.map((g) => {
                const base = Number(form.pricing?.tier_base?.[g.tier] ?? g.base_rate ?? 0);
                const km = form.pricing?.tier_km?.[g.tier] || [g.km_included, g.extra_km_rate];
                const margin = Number(form.pricing?.price_margin ?? 0.2);
                return (
                <tr key={g.tier} className="hover:bg-slate-50/60">
                  <td className="py-3 pr-4"><span className="text-[11px] font-black text-teal-700">{g.label || g.tier}</span><br /><span className="text-[10px] text-slate-500">{g.tier}</span></td>
                  <td className="py-3 pr-4">
                    <span className="inline-flex items-center gap-1">
                      <input type="number" min={1000} step={500} value={base}
                        onChange={(e) => patchPricing('tier_base', g.tier, e.target.value)} className={`${inputCls} !w-24`} />
                      <span className="text-[9px] text-slate-400 font-bold">F</span>
                    </span>
                  </td>
                  <td className="py-3 pr-4 text-[10px] text-slate-500 font-bold whitespace-nowrap">{fmt(Math.round(base * (1 - margin)))} – {fmt(Math.round(base * (1 + margin)))} F</td>
                  <td className="py-3 pr-4">
                    <span className="inline-flex items-center gap-1">
                      <input type="number" min={0} step={10} value={km[0]}
                        onChange={(e) => patchKm(g.tier, 0, e.target.value)} className={`${inputCls} !w-16`} />
                      <span className="text-[9px] text-slate-400 font-bold">km</span>
                    </span>
                  </td>
                  <td className="py-3 pr-4">
                    <span className="inline-flex items-center gap-1">
                      <input type="number" min={0} step={10} value={km[1]}
                        onChange={(e) => patchKm(g.tier, 1, e.target.value)} className={`${inputCls} !w-16`} />
                      <span className="text-[9px] text-slate-400 font-bold">F</span>
                    </span>
                  </td>
                  <td className="py-3 pr-4 text-[11px] font-black text-slate-900">{g.vehicles}</td>
                </tr>
                );
              })}
              {!tiers.length && <tr><td colSpan="6" className="py-8 text-center text-[11px] text-slate-400">Aucune gamme configurée.</td></tr>}
            </tbody>
          </table>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4">
          <div className="bg-slate-50 rounded-xl p-3">
            <div className="text-[8px] font-black uppercase tracking-widest text-slate-400">Marge de réglage propriétaire</div>
            <div className="flex items-center gap-2 mt-1">
              <input type="number" min={0} max={50} step={1} value={Math.round(Number(form.pricing?.price_margin ?? 0.2) * 100)}
                onChange={(e) => patchScalar('price_margin', Math.min(50, Math.max(0, Number(e.target.value))) / 100)}
                className="bg-transparent text-sm font-black text-slate-900 w-16 focus:outline-none" />
              <span className="text-[9px] text-slate-400 font-bold">% autour du prix indicatif</span>
            </div>
          </div>
          <div className="bg-slate-50 rounded-xl p-3">
            <div className="text-[8px] font-black uppercase tracking-widest text-slate-400">Taux valeur marchande</div>
            <div className="flex items-center gap-2 mt-1">
              <input type="number" min={0} max={2} step={0.01} value={Number((form.pricing?.market_value_rate ?? 0.0015) * 100).toFixed(2)}
                onChange={(e) => patchScalar('market_value_rate', Math.min(2, Math.max(0, Number(e.target.value))) / 100)}
                className="bg-transparent text-sm font-black text-slate-900 w-16 focus:outline-none" />
              <span className="text-[9px] text-slate-400 font-bold">% de la valeur du véhicule / jour</span>
            </div>
          </div>
        </div>

        <div className="mt-4">
          <div className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-2">Coefficients ville</div>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {Object.entries(form.pricing?.city_coef || {}).map(([city, coef]) => (
              <label key={city} className="inline-flex items-center gap-1.5">
                <span className="text-[10px] text-slate-500 font-bold capitalize w-20 truncate">{city}</span>
                <input type="number" min={0.5} max={1.5} step={0.05} value={coef}
                  onChange={(e) => patchPricing('city_coef', city, e.target.value)}
                  className="w-16 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-[11px] font-black text-slate-900 text-center focus:outline-none focus:ring-2 focus:ring-teal-500" />
              </label>
            ))}
          </div>
          <p className="text-[9px] text-slate-400 mt-2">Multiplicateur du prix indicatif selon la ville (défaut 0,90 pour les villes non listées).</p>
        </div>

        <p className="text-[9px] text-slate-400 mt-4 flex items-start gap-1.5">
          <CheckCircle2 size={11} className="shrink-0 mt-0.5 text-teal-600" />
          La nouvelle grille s'applique au recalcul des tarifs conseillés : nouveaux véhicules et prochaines sauvegardes. Les tarifs affichés existants sont bornés, jamais écrasés.
        </p>
        <SaveBtn block="tiers" />
      </div>

      {/* Frais intervilles & carburant */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 mb-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-black text-slate-900 text-sm flex items-center gap-2"><Fuel size={15} className="text-teal-600" /> Frais intervilles &amp; carburant</h3>
          <span className="text-[9px] text-slate-400 font-bold">Restitution dans une autre ville : carburant + retour chauffeur + marge AutoLink</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
          <div>
            <label className="block text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1.5">Retour chauffeur (F/jour)</label>
            <input type="number" min={0} step={500} value={Math.round(Number(form.driver_return_daily_fee || 0))}
              onChange={(e) => set('driver_return_daily_fee')(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="block text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1.5">Marge interville (%)</label>
            <input type="number" min={0} max={100} step={1} value={Math.round(Number(form.intercity_margin_rate || 0) * 100)}
              onChange={(e) => set('intercity_margin_rate')((Number(e.target.value) / 100).toFixed(4))} className={inputCls} />
          </div>
          <div>
            <label className="block text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1.5">Heures route / jour retour</label>
            <input type="number" min={1} step={0.5} value={Number(form.intercity_return_day_hours || 8)}
              onChange={(e) => set('intercity_return_day_hours')(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="block text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1.5">Vitesse secours (km/h)</label>
            <input type="number" min={1} step={1} value={Number(form.intercity_fallback_speed_kmh || 45)}
              onChange={(e) => set('intercity_fallback_speed_kmh')(e.target.value)} className={inputCls} />
          </div>
        </div>

        <div className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-2">Prix du carburant (FCFA / litre)</div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-4">
          {Object.entries(FUEL_LABELS).map(([fuel, label]) => (
            <div key={fuel}>
              <label className="block text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1.5">{label}</label>
              <input type="number" min={0} step={5} value={Number((form.fuel_prices || {})[fuel] ?? 0)}
                onChange={(e) => patchFuel('fuel_prices', fuel, e.target.value)} className={inputCls} />
            </div>
          ))}
        </div>

        <p className="text-[9px] text-slate-400 mb-4">Prix en FCFA/litre — pour l'électrique : FCFA/kWh (recharge du retour).</p>

        <div className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-2">Densité carburant (g/L — formule théorique, inutilisée pour l'électrique)</div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-4">
          {Object.entries(FUEL_LABELS).map(([fuel, label]) => (
            <div key={fuel}>
              <label className="block text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1.5">{label}</label>
              <input type="number" min={0} step={5} value={Number((form.fuel_densities || {})[fuel] ?? 0)}
                onChange={(e) => patchFuel('fuel_densities', fuel, e.target.value)} className={inputCls} />
            </div>
          ))}
        </div>

        <div className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-2">Estimation de consommation</div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            ['specific_fuel_consumption_g_kwh', 'CS moteur (g/kWh)'],
            ['engine_utilization_rate', 'Charge thermique (0-1)'],
            ['electric_utilization_rate', 'Charge électrique (0-1)'],
            ['electric_motor_efficiency', 'Rendement électrique (0-1)'],
            ['default_engine_power_hp', 'Puissance défaut (ch)'],
            ['consumption_safety_factor', 'Coefficient sécurité'],
            ['min_consumption_l_100km', 'Conso min (L ou kWh/100)'],
            ['max_consumption_l_100km', 'Conso max (L ou kWh/100)'],
          ].map(([key, label]) => (
            <div key={key}>
              <label className="block text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1.5">{label}</label>
              <input type="number" min={0} step="0.01" value={Number(form[key] ?? 0)}
                onChange={(e) => set(key)(e.target.value)} className={inputCls} />
            </div>
          ))}
        </div>
        <p className="text-[9px] text-slate-400 mt-3">La consommation est estimée depuis la puissance moteur sauf si une consommation corrigée est saisie sur la fiche véhicule. Pour l'électrique, l'estimation produit des kWh/100 km.</p>
        <SaveBtn block="intercity" />
      </div>

      {/* Distances routières en cache */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 mb-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-black text-slate-900 text-sm flex items-center gap-2"><RouteIcon size={15} className="text-teal-600" /> Distances intervilles en cache</h3>
          <span className="text-[9px] text-slate-400 font-bold">Itinéraires calculés (OSRM / OpenStreetMap) — correction manuelle possible</span>
        </div>
        {routes.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="text-[9px] font-black uppercase tracking-widest text-slate-400 border-b border-slate-100">
                  <th className="py-2.5 pr-4">Itinéraire de retour</th>
                  <th className="py-2.5 pr-4">Distance (km)</th>
                  <th className="py-2.5 pr-4">Durée (h)</th>
                  <th className="py-2.5 pr-4">Source</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {routes.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/60">
                    <td className="py-3 pr-4 text-[11px] font-black text-slate-800 capitalize">{r.origin_city} → {r.destination_city}</td>
                    <td className="py-3 pr-4">
                      <input type="number" min={0} step="0.1" value={r.distance_km}
                        onChange={(e) => setRoutes((rs) => rs.map((x) => (x.id === r.id ? { ...x, distance_km: e.target.value } : x)))}
                        className={`${inputCls} !w-24`} />
                    </td>
                    <td className="py-3 pr-4">
                      <input type="number" min={0} step="0.1" value={r.duration_hours}
                        onChange={(e) => setRoutes((rs) => rs.map((x) => (x.id === r.id ? { ...x, duration_hours: e.target.value } : x)))}
                        className={`${inputCls} !w-20`} />
                    </td>
                    <td className="py-3 pr-4 text-[10px] text-slate-500 font-bold">{r.provider === 'admin_override' ? 'Correction admin' : r.provider}</td>
                    <td className="py-3 text-right">
                      <button onClick={() => saveRoute(r)} disabled={routeBusy === r.id}
                        className="text-[11px] font-black px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white disabled:opacity-40">
                        {routeBusy === r.id ? '…' : 'Corriger'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-[11px] text-slate-400">Aucun itinéraire calculé pour le moment — le cache se remplit au premier devis interville.</p>
        )}
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        {/* Agences */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-black text-slate-900 text-sm flex items-center gap-2"><MapPin size={15} className="text-teal-600" /> Agences &amp; points de retrait</h3>
          </div>
          <div className="space-y-2.5 mb-4">
            {hubs.map((h, i) => (
              <div key={i} className="flex items-center gap-3 border border-slate-100 rounded-xl px-3.5 py-3">
                <span className="w-10 h-10 bg-slate-800 rounded-xl flex items-center justify-center text-white shrink-0"><MapPin size={14} /></span>
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] font-black text-slate-800">{h.split(',')[0]}</div>
                  <div className="text-[9px] text-slate-400 truncate">{h}</div>
                </div>
              </div>
            ))}
            {!hubs.length && <p className="text-[11px] text-slate-400">Aucune adresse configurée.</p>}
          </div>
          <label className="block text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1.5">Adresses (séparées par |)</label>
          <textarea rows={2} value={form.addresses || ''} onChange={(e) => set('addresses')(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-[12px] font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500" />
          <SaveBtn block="agencies" />
        </div>

        {/* Équipe */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-black text-slate-900 text-sm flex items-center gap-2"><UserCog size={15} className="text-teal-600" /> Équipe administrative</h3>
          </div>
          <div className="space-y-2.5">
            {team.map((m) => (
              <div key={m.id} className="flex items-center gap-3 border border-slate-100 rounded-xl px-3.5 py-3">
                <span className="w-9 h-9 bg-slate-800 rounded-xl flex items-center justify-center text-white shrink-0"><User size={13} /></span>
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] font-black text-slate-800">{m.first_name} {m.last_name} <span className="ml-1 text-[8px] font-black px-1.5 py-0.5 rounded-md bg-teal-100 text-teal-700">{m.role === 'CONTROLLER' ? 'Contrôleur' : 'Admin'}</span></div>
                  <div className="text-[9px] text-slate-400">{m.email}</div>
                </div>
              </div>
            ))}
            {!team.length && <p className="text-[11px] text-slate-400">Aucun autre administrateur enregistré.</p>}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
