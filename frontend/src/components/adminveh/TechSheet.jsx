import React, { useState } from 'react';
import { Car, BadgeCheck, Save, Loader } from 'lucide-react';

/* Fiche technique contrôlée par AutoLink — l'admin peut corriger les
   caractéristiques déclarées après inspection/document constructeur. */
export default function TechSheet({ vehicle: v, onSave }) {
  const [form, setForm] = useState(v);
  const [saving, setSaving] = useState(false);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const number = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value === '' ? null : Number(e.target.value) }));

  const save = async () => {
    setSaving(true);
    try {
      await onSave?.({
        mileage: form.mileage,
        city: form.city,
        current_city: form.current_city,
        fuel: form.fuel,
        gear: form.gear,
        seats: form.seats,
        color: form.color,
        category: form.category,
        engine_power_hp: form.engine_power_hp,
        consumption_l_100km: form.consumption_l_100km,
        consumption_source: form.consumption_source,
      });
    } finally {
      setSaving(false);
    }
  };

  const F = ({ l, children }) => (
    <label className="bg-slate-50 rounded-xl px-3.5 py-2.5 block">
      <div className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-0.5">{l}</div>
      {children}
    </label>
  );
  const input = 'w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-[12px] font-bold text-slate-800 focus:outline-none focus:border-teal-500';

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
      <div className="flex items-center justify-between mb-4 gap-3">
        <h3 className="font-black text-slate-900 text-sm flex items-center gap-2">
          <Car size={15} className="text-teal-600" /> Fiche technique contrôlée
        </h3>
        <button onClick={save} disabled={saving || !onSave}
          className="flex items-center gap-1.5 bg-teal-600 hover:bg-teal-700 text-white text-[10px] font-black px-3 py-1.5 rounded-lg disabled:opacity-50">
          {saving ? <Loader size={12} className="animate-spin" /> : <Save size={12} />} Enregistrer
        </button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <F l="Modèle & année"><div className="text-[12px] font-bold text-slate-800">{v.brand} {v.model} ({v.year || '—'})</div></F>
        <F l="Plaque"><div className="text-[12px] font-bold text-slate-800">{v.plate || '—'}</div></F>
        <F l="Kilométrage"><input type="number" className={input} value={form.mileage ?? ''} onChange={number('mileage')} /></F>
        <F l="Ville d’origine"><input className={input} value={form.city || ''} onChange={set('city')} /></F>
        <F l="Ville actuelle"><input className={input} value={form.current_city || ''} onChange={set('current_city')} /></F>
        <F l="Puissance (ch)"><input type="number" step="0.1" className={input} value={form.engine_power_hp ?? ''} onChange={number('engine_power_hp')} /></F>
        <F l="Motorisation"><input className={input} value={form.fuel || ''} onChange={set('fuel')} /></F>
        <F l="Transmission"><input className={input} value={form.gear || ''} onChange={set('gear')} /></F>
        <F l={`Consommation L/100 (estimée : ${v.estimated_consumption_l_100km || '—'})`}><input type="number" step="0.1" className={input} value={form.consumption_l_100km ?? ''} onChange={number('consumption_l_100km')} /></F>
        <F l="Source consommation"><select className={input} value={form.consumption_source || 'estimated'} onChange={set('consumption_source')}><option value="estimated">Calculée</option><option value="manufacturer">Constructeur</option><option value="admin_override">Correction admin</option></select></F>
        <F l="Habitacle"><input type="number" className={input} value={form.seats ?? ''} onChange={number('seats')} /></F>
        <F l="Catégorie"><input className={input} value={form.category || ''} onChange={set('category')} /></F>
      </div>
      <div className="mt-4 flex items-center gap-2 text-[10px] font-bold text-teal-700 bg-teal-50 rounded-xl px-3 py-2">
        <BadgeCheck size={12} /> Les corrections admin servent aux vérifications et aux calculs intervilles.
      </div>
    </div>
  );
}
