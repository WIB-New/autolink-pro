import React from 'react';
import { PublicNavbar, Footer } from '../components/landing';
import {
  HowHero, StepsFive, WalletSection,
  DocumentsSection, AnswersSection, HowCta,
} from '../components/howitworks';

/* Page « Comment ça marche » — parcours de location en 5 étapes,
   portefeuille, documents et réassurance.
   (CautionSection conservée dans components/howitworks mais non affichée :
   les locations incluent un chauffeur, aucune caution n'est demandée.) */
export default function HowItWorks() {
  return (
    <div className="min-h-screen bg-white">
      <PublicNavbar />
      <HowHero />
      <StepsFive />
      <WalletSection />
      <DocumentsSection />
      <AnswersSection />
      <HowCta />
      <Footer />
    </div>
  );
}
