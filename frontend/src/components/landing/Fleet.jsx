import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { vehiclesAPI } from '../../services/api';
import { vehicleCover, mediaUrl } from '../../utils/media';
import { getVehicleImage } from '../../utils/carImages';
import { normalizeVehicle } from '../../utils/vehicleMeta';
import VehicleCard from './VehicleCard';
import Reveal from './Reveal';

/* « Nos véhicules en promotion » — véhicules avec promo active,
   triés par remise décroissante (max 4 cartes). */
export default function Fleet() {
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    vehiclesAPI.getAll({ page_size: 50 })
      .then(res => {
        const list = (res.data.results || res.data || [])
          .filter(v => v.promo_active && v.promo_price && v.status === 'approved')
          .sort((a, b) => (b.promo_percent || 0) - (a.promo_percent || 0))
          .slice(0, 4);
        setVehicles(list.map(v => normalizeVehicle({
          id: v.id,
          name: `${v.brand} ${v.model} ${v.year}`,
          category: v.category,
          tier: v.tier || 'standard',
          image: vehicleCover(v) || v.image_url || getVehicleImage(v.category),
          gallery: (v.photos || []).map(p => mediaUrl(p.image)),
          price: Number(v.promo_price) || 25000,
          oldPrice: Number(v.daily_rate || v.computed_rate) || 0,
          promoPercent: v.promo_percent || 0,
          city: v.city, rating: Number(v.rating) || 4.7, reviews: v.rating_count || 0,
          available: v.status === 'approved', seats: v.seats || 5,
          fuel: v.fuel || 'Essence', year: v.year, fromApi: true,
        })));
      })
      .catch(() => setVehicles([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section id="vehicules" className="py-20 bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <Reveal className="text-center mb-12">
          <h2 className="text-2xl md:text-4xl font-black text-slate-700 mb-3">
            Nos véhicules en promotion
          </h2>
          <p className="text-slate-500 max-w-2xl mx-auto">
            Les meilleures remises du moment sur des véhicules inspectés,
            assurés et disponibles dès aujourd'hui dans votre ville — avec chauffeur professionnel.
          </p>
        </Reveal>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {vehicles.map((v, i) => (
            <Reveal key={v.id} delay={i * 100} variant="scale">
              <VehicleCard v={v} />
            </Reveal>
          ))}
        </div>
        {!loading && !vehicles.length && (
          <p className="text-center text-slate-400 text-sm">Aucune promotion en cours — revenez bientôt.</p>
        )}

        <div className="text-center mt-10">
          <Link to="/Nos-vehicules"
            className="inline-flex items-center gap-2 bg-teal-600 hover:bg-teal-600 text-white font-bold py-3.5 px-8 rounded-xl transition-colors shadow-md text-sm">
            Voir toutes nos promotions <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </section>
  );
}
