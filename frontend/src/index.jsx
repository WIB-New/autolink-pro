import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/poppins/300.css';
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/600.css';
import '@fontsource/poppins/700.css';
import '@fontsource/poppins/800.css';
import '@fontsource/poppins/900.css';
import '@fontsource/material-symbols-outlined';
import './index.css';
import './i18n';
import App from './App';

if (localStorage.getItem('autolink_theme') === 'dark') document.documentElement.classList.add('dark');

// ── Garde-fou DOM : une extension/traducteur (ex. Google Traduction) qui
// réarrange les nœuds texte casse le commit React « removeChild : not a
// child ». On journalise au lieu de laisser l'erreur remonter et figer l'app.
if (typeof Node === 'function' && Node.prototype) {
  const origRemoveChild = Node.prototype.removeChild;
  Node.prototype.removeChild = function removeChild(child) {
    if (child.parentNode !== this) {
      console.error('[DOM externe] removeChild sur un nœud déjà déplacé :', child, this);
      return child;
    }
    return origRemoveChild.apply(this, arguments);
  };
  const origInsertBefore = Node.prototype.insertBefore;
  Node.prototype.insertBefore = function insertBefore(newNode, referenceNode) {
    if (referenceNode && referenceNode.parentNode !== this) {
      console.error('[DOM externe] insertBefore avec une référence déplacée :', newNode, this, referenceNode);
      return newNode;
    }
    return origInsertBefore.apply(this, arguments);
  };
}

// Rendu identique à 100 % de zoom sur tout écran paysage : on met à l'échelle
// la page en fonction de la largeur réelle du viewport (référence 1600px).
const applyViewportScale = () => {
  const { innerWidth: w, innerHeight: h } = window;
  const scale = w >= 1024 && w > h ? Math.min(1, w / 1600) : 1;
  // Ne poser zoom qu'en mode réduit : un zoom:1 sur <html> casse le
  // viewport mobile (Chrome affiche la page en largeur fixe -> scroll horizontal)
  document.documentElement.style.zoom = scale < 1 ? String(scale) : '';
  document.documentElement.style.setProperty('--vz', String(scale));
};
applyViewportScale();
window.addEventListener('resize', applyViewportScale);

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
