import React from 'react';
import { AVANTAGES } from './data';
import Reveal from './Reveal';

/* « Pourquoi choisir AutoLink Pro ? » — grille d'avantages */
export default function Why() {
  return (
    <section className="py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <Reveal className="text-center mb-12">
          <h2 className="text-2xl md:text-4xl font-black text-slate-700 mb-3">
            Pourquoi des milliers de voyageurs nous font confiance
          </h2>
          <p className="text-slate-500 max-w-2xl mx-auto">
            Parce qu'un trajet réussi ne doit rien au hasard : nous contrôlons
            chaque véhicule, certifions chaque chauffeur et garantissons chaque prix.
          </p>
        </Reveal>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {AVANTAGES.map((a, i) => (
            <Reveal key={a.title} delay={(i % 4) * 100}
              className="bg-slate-50 hover:bg-teal-50 rounded-2xl p-6 transition-all duration-300 group hover:shadow-lg hover:-translate-y-1">
              <div className="w-11 h-11 bg-white group-hover:bg-teal-600 rounded-xl flex items-center justify-center mb-4 shadow-sm transition-all duration-300 group-hover:scale-110">
                <a.icon size={20} className="text-teal-600 group-hover:text-white transition-colors" />
              </div>
              <h3 className="font-black text-slate-900 text-sm mb-2">{a.title}</h3>
              <p className="text-slate-500 text-xs leading-relaxed">{a.desc}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
