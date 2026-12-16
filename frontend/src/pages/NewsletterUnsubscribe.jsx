import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Home, MailX, MailCheck, Loader2 } from 'lucide-react';
import { newsletterAPI } from '../services/api';

/* Cible du lien « Se désinscrire » des emails newsletter. */
export default function NewsletterUnsubscribe() {
  const [params] = useSearchParams();
  const [state, setState] = useState({ status: 'loading', message: '' });

  useEffect(() => {
    const token = params.get('token');
    if (!token) {
      setState({ status: 'error', message: 'Lien de désinscription invalide ou expiré.' });
      return;
    }
    newsletterAPI.unsubscribe(token)
      .then(({ data }) => setState({ status: 'ok', message: data?.detail || 'Votre désinscription est prise en compte.' }))
      .catch((e) => setState({ status: 'error', message: e?.response?.data?.detail || 'Lien de désinscription invalide ou expiré.' }));
  }, [params]);

  const Icon = state.status === 'loading' ? Loader2 : state.status === 'ok' ? MailCheck : MailX;
  return (
    <div className="min-h-screen bg-gradient-hero flex items-center justify-center px-4 text-center">
      <div className="max-w-md">
        <Icon size={72} className={`text-primary-300 mx-auto mb-6 ${state.status === 'loading' ? 'animate-spin' : ''}`} />
        <h1 className="text-3xl font-black text-white mb-4">Newsletter AutoLink Pro</h1>
        <p className="text-primary-200 mb-8">{state.status === 'loading' ? 'Traitement de votre demande…' : state.message}</p>
        <Link to="/" className="inline-flex items-center gap-2 bg-accent-500 hover:bg-accent-400 text-white font-bold py-3 px-6 rounded-xl transition-all shadow-lg">
          <Home size={18} /> Retour à l'accueil
        </Link>
      </div>
    </div>
  );
}
