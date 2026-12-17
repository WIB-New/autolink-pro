import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle, ArrowRight, Zap } from 'lucide-react';
import { HERO_SLIDES, VEHICLE_IMAGES } from '../../utils/carImages';
import SearchWidget from './SearchWidget';

/* Carrousel — chaque slide porte un message différent et un lien vers la page concernée */
const SLIDES = [
  {
    image: HERO_SLIDES[0].image,
    title: 'Location de voiture',
    highlight: 'avec chauffeur professionnel',
    description: 'Une large gamme de véhicules fiables, accessibles à toutes les bourses. Louez en toute sérénité partout dans le pays : le prix affiché est le prix payé, sans frais cachés.',
    cta: { label: 'Voir nos véhicules', to: '/Nos-vehicules' },
  },
  {
    image: VEHICLE_IMAGES.berline,
    title: 'Votre réservation',
    highlight: 'en 2 minutes',
    description: 'Choisissez votre ville, vos dates et votre véhicule — tout se fait en ligne, sans paperasse. Notre équipe locale vous accompagne à chaque étape, 24h/24 et 7j/7.',
    cta: { label: 'Comment ça marche', to: '/comment-ca-marche' },
  },
  {
    image: VEHICLE_IMAGES.suv,
    title: 'Vous avez un véhicule ?',
    highlight: 'Faites-le travailler pour vous',
    description: 'Confiez votre voiture à AutoLink Pro : nous gérons les chauffeurs, les réservations et les paiements. Vous suivez vos revenus en temps réel depuis votre espace.',
    cta: { label: 'Devenir propriétaire', to: '/devenir-proprietaire' },
  },
  {
    image: HERO_SLIDES[1].image,
    title: 'Des tarifs clairs,',
    highlight: 'sans mauvaise surprise',
    description: 'Location urbaine, interurbaine ou longue durée : nos grilles sont transparentes et le montant est connu avant de réserver. Une équipe disponible 24h/24, 7j/7 veille sur vous.',
    cta: { label: 'Voir les tarifs', to: '/tarifs' },
  },
];
const SLIDE_MS = 8000; // changement de visuel toutes les 8 s

/* Hero de la landing : image en fond pleine section + carrousel de véhicules */
export default function Hero() {
  const [idx, setIdx] = useState(0);
  const slide = SLIDES[idx];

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
        {SLIDES.map(({ image }, i) => (
          <img
            key={image}
            src={image}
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
        <div key={idx} className="max-w-2xl text-left">
          {/* <span className="inline-block bg-white/10 backdrop-blur border border-white/20 text-white text-[11px] lg:text-xs font-black uppercase tracking-widest px-4 py-1.5 rounded-full mb-5 animate-fade-in-up">
            N°1 de la location de véhicules au Cameroun
          </span> */}
          <h1 className="text-3xl sm:text-4xl lg:text-6xl font-black text-white leading-tight mb-5 lg:mb-6 animate-fade-in-up">
            {slide.title}{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-300 to-teal-500">{slide.highlight}</span>
          </h1>
          <p className="text-base lg:text-lg text-slate-200 leading-relaxed mb-6 lg:mb-8 animate-fade-in-up animation-delay-200">
            {slide.description}
          </p>
          <div className="flex flex-wrap items-center gap-4 lg:gap-6 animate-fade-in-up animation-delay-400">
            <Link
              to={slide.cta.to}
              className="inline-flex items-center gap-2 bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold px-5 py-2.5 rounded-xl transition-colors text-sm"
            >
              {slide.cta.label} <ArrowRight size={16} />
            </Link>
            <div className="flex flex-wrap items-center gap-3 lg:gap-5 text-xs lg:text-sm text-slate-200">
              {['Chauffeurs certifiés', 'Assurance incluse', 'Modes de paiement flexibles'].map(t => (
                <span key={t} className="flex items-center gap-1.5 lg:gap-2">
                  <CheckCircle size={14} className="text-teal-400" />
                  {t}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Barre de recherche dans le hero — rappel « réservation en 2 minutes » au-dessus, aligné sur la loupe */}
        <div>
          <div className="flex lg:justify-end mb-3">
            <span className="inline-flex items-center gap-1.5 bg-amber-400 text-slate-950 text-xs lg:text-sm font-black px-4 py-1.5 rounded-full shadow-lg">
              <Zap size={14} className="fill-slate-950" />
              Réservation en 2 minutes
            </span>
          </div>
          <SearchWidget />
        </div>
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
