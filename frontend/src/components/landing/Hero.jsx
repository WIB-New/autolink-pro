import React, { useState, useEffect } from 'react';
import { CheckCircle, Smartphone } from 'lucide-react';
import { HERO_SLIDES, VEHICLE_IMAGES } from '../../utils/carImages';
import SearchWidget from './SearchWidget';

/* Visuels du carrousel — slides dédiés + photos de la flotte */
const SLIDES = [
  ...HERO_SLIDES.map(s => s.image),
  VEHICLE_IMAGES.suv,
  VEHICLE_IMAGES.luxe,
];
const SLIDE_MS = 8000; // changement de visuel toutes les 8 s

/* Hero de la landing : image en fond pleine section + carrousel de véhicules */
export default function Hero() {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setIdx(i => (i + 1) % SLIDES.length), SLIDE_MS);
    return () => clearInterval(t);
  }, []);

  return (
    <section
      id="accueil"
      className="relative flex flex-col justify-center min-h-[100svh] lg:min-h-[85vh] pt-28 lg:pt-36 pb-16 lg:pb-20"
    >
      {/* Carrousel plein écran — effet Ken Burns sur la slide active */}
      <div className="absolute inset-0">
        {SLIDES.map((src, i) => (
          <img
            key={src}
            src={src}
            alt=""
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 ${i === idx ? 'opacity-100 animate-kenburns' : 'opacity-0'}`}
            onError={e => {
              e.target.style.display = 'none';
              e.target.parentElement.style.background = '#134e4a';
            }}
          />
        ))}
        <div className="absolute inset-0 bg-slate-950/70" />
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-slate-900/70 to-transparent" />
      </div>

      {/* Contenu : texte à gauche (centré verticalement) + barre de recherche dans le hero */}
      <div className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8 lg:gap-12">
        <div className="max-w-2xl text-left">
          <span className="inline-flex items-center gap-2 bg-teal-500/15 border border-teal-400/30 text-teal-300 text-[11px] lg:text-xs font-bold uppercase tracking-widest px-4 py-1.5 rounded-full mb-5 animate-fade-in-down">
            <Smartphone size={13} />
            N°1 de la location de voiture avec chauffeur
          </span>
          <h1 className="text-3xl sm:text-4xl lg:text-6xl font-black text-white leading-tight mb-5 lg:mb-6 animate-fade-in-up">
            Location de voiture{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-300 to-teal-500">avec chauffeur professionnel</span>
          </h1>
          <p className="text-base lg:text-lg text-slate-200 leading-relaxed mb-6 lg:mb-8 animate-fade-in-up animation-delay-200">
            Fini les mauvaises surprises : chaque véhicule est inspecté en 50 points,
            chaque chauffeur est certifié et le prix affiché est le prix payé.
            Du rendez-vous d'affaires au week-end en famille, voyagez l'esprit tranquille —
            une équipe locale veille sur vous à toute heure.
          </p>
          <div className="flex flex-wrap items-center gap-3 lg:gap-6 text-xs lg:text-sm text-slate-200 animate-fade-in-up animation-delay-400">
            {['Chauffeurs certifiés', 'Assurance incluse', 'Paiement Mobile Money'].map(t => (
              <span key={t} className="flex items-center gap-1.5 lg:gap-2">
                <CheckCircle size={14} className="text-teal-400" />
                {t}
              </span>
            ))}
          </div>
        </div>

        {/* Barre de recherche dans le hero */}
        <SearchWidget />
      </div>

      {/* Indicateur « défiler » — mobile/tablette */}
      <div className="absolute bottom-5 inset-x-0 z-10 flex lg:hidden items-center justify-center">
        <div className="w-6 h-10 rounded-full border-2 border-white/40 flex items-start justify-center pt-2">
          <div className="w-1 h-2 rounded-full bg-white/80 animate-scroll-cue" />
        </div>
      </div>

      {/* Indicateurs du carrousel — desktop uniquement */}
      <div className="absolute bottom-5 inset-x-0 z-10 hidden lg:flex items-center justify-center gap-2">
        {SLIDES.map((_, i) => (
          <button
            key={i}
            onClick={() => setIdx(i)}
            aria-label={`Visuel ${i + 1}`}
            className={`rounded-full transition-all duration-300 ${i === idx ? 'w-6 h-2 bg-teal-400' : 'w-2 h-2 bg-white/50 hover:bg-white'}`}
          />
        ))}
      </div>
    </section>
  );
}