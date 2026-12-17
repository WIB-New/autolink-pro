import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import i18n from '../i18n';

/* Section : title + texte intro + items (puces facultatives) */
const PAGES = {
  '/privacy': {
    title: 'Politique de confidentialité',
    intro: 'La protection de vos données personnelles est au cœur du fonctionnement d\'AutoLink Pro. Cette politique décrit, en toute transparence, quelles informations nous collectons, pourquoi, combien de temps nous les conservons et comment exercer vos droits.',
    updated: 'Dernière mise à jour : décembre 2025',
    sections: [
      {
        title: '1. Responsable du traitement',
        text: 'Le responsable du traitement des données personnelles collectées via le site et l\'application AutoLink Pro est la société AutoLink Pro, plateforme de location de véhicules avec chauffeur professionnel.',
        items: [
          'Contact : via le formulaire de contact de la page Aide ou contact@autolink.cm',
          'Adresse : Akwa, Douala',
          'Téléphone : +237 656 789 000',
        ],
      },
      {
        title: '2. Données que nous collectons',
        text: 'Selon votre rôle (client, propriétaire partenaire ou chauffeur) et les fonctionnalités utilisées, nous traitons les catégories de données suivantes :',
        items: [
          'Identité : nom, prénom, date de naissance, photographie de profil ;',
          'Coordonnées : adresse e-mail, numéro de téléphone, ville de résidence ;',
          'Vérification (KYC) : pièce d\'identité, permis de conduire pour les chauffeurs, documents d\'immatriculation et d\'assurance pour les propriétaires ;',
          'Réservations : dates, lieux de prise en charge et de retour, itinéraires, options choisies ;',
          'Paiements : moyen de paiement utilisé (MTN MoMo, Orange Money, carte), montants et références de transaction — nous ne stockons jamais vos codes secrets ni vos données complètes de carte ;',
          'Communications : messages échangés via la messagerie interne, échanges avec notre assistance ;',
          'Données techniques : adresse IP, type d\'appareil et de navigateur, journaux de connexion nécessaires à la sécurité.',
        ],
      },
      {
        title: '3. Finalités et bases du traitement',
        text: 'Vos données sont utilisées exclusivement pour :',
        items: [
          'Créer et gérer votre compte (exécution du contrat) ;',
          'Vérifier l\'identité et la fiabilité des utilisateurs — sécurité de la communauté (intérêt légitime et obligation légale) ;',
          'Organiser les locations : mise en relation client–propriétaire–chauffeur, planification et suivi des trajets (exécution du contrat) ;',
          'Traiter les paiements, frais intervilles et remboursements (exécution du contrat et obligations comptables) ;',
          'Prévenir la fraude, les usages abusifs et les litiges (intérêt légitime) ;',
          'Vous informer sur vos réservations et, avec votre accord, vous adresser nos offres (consentement, retirable à tout moment) ;',
          'Répondre à vos demandes et à nos obligations légales, fiscales et réglementaires.',
        ],
      },
      {
        title: '4. Destinataires des données',
        text: 'Nous ne vendons jamais vos données personnelles. Elles ne sont communiquées qu\'aux personnes et organismes strictement nécessaires au service :',
        items: [
          'Le chauffeur ou le client concerné par votre réservation (nom, lieu de rendez-vous, coordonnées utiles au trajet) ;',
          'Le propriétaire du véhicule réservé ;',
          'Nos prestataires techniques : hébergement, paiement, envoi d\'e-mails et de SMS — dans la seule limite de leurs missions et sous engagement de confidentialité ;',
          'Les autorités compétentes, uniquement lorsque la loi l\'exige.',
        ],
      },
      {
        title: '5. Durées de conservation',
        text: 'Les données sont conservées pour la durée strictement nécessaire aux finalités décrites :',
        items: [
          'Compte actif : pendant toute la durée d\'utilisation du service ;',
          'Réservations, paiements et factures : durée légale de conservation comptable et fiscale applicable ;',
          'Documents de vérification : durée de la relation contractuelle, puis archivage limité pour la prévention de la fraude ;',
          'Messages et réclamations : le temps nécessaire au traitement puis archivage proportionné ;',
          'Prospection commerciale : jusqu\'à 3 ans après votre dernier contact, sauf opposition plus tôt.',
        ],
      },
      {
        title: '6. Sécurité',
        text: 'Nous mettons en œuvre des mesures techniques et organisationnelles adaptées : connexions chiffrées (HTTPS/TLS), mots de passe hachés, accès aux données restreint aux personnes habilitées, journalisation des opérations sensibles et sauvegardes régulières. Aucun système ne pouvant être garanti à 100 %, nous vous invitons à protéger votre mot de passe et à nous signaler toute activité suspecte.',
      },
      {
        title: '7. Vos droits',
        text: 'Conformément à la réglementation applicable en matière de protection des données, vous disposez des droits suivants :',
        items: [
          'Accès : obtenir une copie des données vous concernant ;',
          'Rectification : corriger des informations inexactes ou incomplètes ;',
          'Suppression : demander l\'effacement de vos données, sous réserve des obligations légales de conservation ;',
          'Opposition et limitation : vous opposer à certains traitements (dont la prospection) ou en demander la limitation ;',
          'Portabilité : recevoir vos données dans un format couramment utilisé, lorsque applicable.',
        ],
        footer: 'Pour exercer ces droits, utilisez le formulaire de contact ou écrivez à contact@autolink.cm. Nous répondons dans un délai raisonnable, au plus tard 30 jours après réception d\'une demande complète.',
      },
      {
        title: '8. Cookies et traceurs',
        text: 'Le site et l\'application utilisent des technologies de stockage indispensables au fonctionnement (session, sécurité, choix de consentement). Le détail complet figure dans notre Politique relative aux cookies, accessible depuis le pied de page.',
      },
      {
        title: '9. Mineurs',
        text: 'Nos services s\'adressent aux personnes majeures. Nous ne collectons pas sciemment de données concernant des mineurs ; si un tel cas nous est signalé, les données sont supprimées dans les meilleurs délais.',
      },
      {
        title: '10. Réclamations',
        text: 'Si vous estimez que le traitement de vos données ne respecte pas la réglementation, vous pouvez nous contacter pour trouver une solution amiable, puis saisir l\'autorité de protection des données compétente sur votre territoire.',
      },
      {
        title: '11. Modifications de la présente politique',
        text: 'Cette politique peut être mise à jour pour refléter l\'évolution de nos services ou de la réglementation. En cas de changement important, nous vous en informons par les moyens appropriés (notification, e-mail ou bandeau). La version en vigueur est celle publiée sur cette page, avec sa date de mise à jour.',
      },
    ],
  },
  '/terms': {
    title: 'Conditions générales d’utilisation',
    intro: 'Les présentes conditions générales encadrent l’accès à la plateforme AutoLink Pro et l’utilisation de ses services de mise en relation et de location de véhicules avec chauffeur professionnel. Toute utilisation du service vaut acceptation pleine et entière de ces conditions.',
    updated: 'Dernière mise à jour : décembre 2025',
    sections: [
      {
        title: '1. Rôle de la plateforme',
        text: 'AutoLink Pro est une plateforme d\'intermédiation qui permet aux clients de réserver des véhicules avec chauffeur professionnel et aux propriétaires partenaires de mettre leurs véhicules en location. Sauf mention contraire d\'une offre, AutoLink Pro organise la mise en relation, la planification, le paiement et le suivi ; les conditions précises de chaque trajet sont présentées avant confirmation.',
      },
      {
        title: '2. Compte et exactitude des informations',
        text: 'Chaque utilisateur doit :',
        items: [
          'Fournir des informations exactes et les maintenir à jour ;',
          'Utiliser un compte personnel et préserver la confidentialité de ses identifiants ;',
          'Soumettre des documents de vérification valides et à son nom.',
        ],
        footer: 'AutoLink Pro peut suspendre ou résilier un compte en cas d\'informations frauduleuses, d\'usurpation ou d\'usage contraire aux présentes conditions.',
      },
      {
        title: '3. Réservations, paiement et annulation',
        text: 'Une réservation est soumise à la disponibilité du véhicule et à la confirmation affichée dans l\'application. Le prix, les frais de service, les éventuels frais intervilles, les moyens de paiement et les règles d\'annulation sont présentés avant validation. Aucune caution n\'est demandée sur les nouvelles réservations.',
        items: [
          'Le paiement est sécurisé ; les fonds sont conservés par la plateforme jusqu\'à la bonne fin de la prestation ;',
          'La modification est gratuite jusqu\'à 15 minutes avant le départ ;',
          'Les remboursements suivent les conditions indiquées lors de la réservation et les règles du moyen de paiement utilisé ;',
          'Les locations sont systématiquement assorties d\'un chauffeur professionnel : le client ne prend pas le volant.',
        ],
      },
      {
        title: '4. Obligations des parties',
        text: 'Le propriétaire propose un véhicule conforme à sa description et aux documents requis. Le client respecte les horaires, le véhicule et les règles de sécurité, et s\'abstient de tout usage illicite. Le chauffeur respecte les lois et règles de circulation en vigueur sur le lieu du trajet. Tout incident doit être signalé sans délai via les outils de la plateforme.',
      },
      {
        title: '5. Responsabilité et droit applicable',
        text: 'Les utilisateurs restent responsables de leurs obligations légales et contractuelles liées à la location. AutoLink Pro n\'exclut aucune responsabilité qui ne peut l\'être par la loi ; les règles impératives relatives au service, au commerce électronique et à la protection des consommateurs demeurent applicables. Tout litige sera d\'abord soumis à une recherche de solution amiable via notre assistance.',
      },
      {
        title: '6. Contact et évolution',
        text: 'Pour toute question relative à ces conditions, utilisez le formulaire de contact. Les conditions peuvent être mises à jour ; la version publiée sur cette page s\'applique à compter de sa mise en ligne.',
      },
    ],
  },
  '/cookies': {
    title: 'Politique relative aux cookies',
    intro: 'AutoLink Pro utilise des technologies de stockage nécessaires au fonctionnement de la plateforme, à la sécurité de votre compte et au respect de vos choix. Cette politique explique ce que nous utilisons et comment les gérer.',
    updated: 'Dernière mise à jour : décembre 2025',
    sections: [
      {
        title: '1. Stockage strictement nécessaire',
        text: 'Ces éléments sont indispensables au service et ne peuvent pas être désactivés :',
        items: [
          'Session et authentification : maintien de votre connexion sécurisée ;',
          'Sécurité : protection contre les accès frauduleux ;',
          'Consentement : mémorisation de votre choix relatif au bandeau de confidentialité.',
        ],
      },
      {
        title: '2. Mesure d’audience et publicité',
        text: 'La version actuelle du site n\'active aucun cookie publicitaire ni traceur de mesure d\'audience tiers. Si des technologies non essentielles venaient à être ajoutées, elles seraient présentées dans ce document et soumises à votre consentement préalable lorsque la réglementation l\'exige.',
      },
      {
        title: '3. Gérer vos choix',
        text: 'Vous pouvez supprimer à tout moment les données locales du site via les réglages de votre navigateur ; cela peut vous déconnecter et réinitialiser votre choix de consentement. La plupart des navigateurs permettent aussi de bloquer ou d\'être alerté sur les traceurs : consultez le menu d\'aide de votre navigateur. Pour toute question, utilisez le formulaire de contact.',
      },
    ],
  },
};

const EN_PAGES = {
  '/privacy': {
    title: 'Privacy Policy',
    intro: 'Protecting your personal data is central to how AutoLink Pro works. This policy transparently describes what information we collect, why, how long we keep it and how you can exercise your rights.',
    updated: 'Last updated: December 2025',
    sections: [
      {
        title: '1. Data controller',
        text: 'The controller of personal data collected through the AutoLink Pro website and application is AutoLink Pro, a chauffeur-driven vehicle rental platform.',
        items: [
          'Contact: via the contact form on the Help page or contact@autolink.cm',
          'Address: Akwa, Douala',
          'Phone: +237 656 789 000',
        ],
      },
      {
        title: '2. Data we collect',
        text: 'Depending on your role (client, partner owner or driver) and the features you use, we process the following categories of data:',
        items: [
          'Identity: name, surname, date of birth, profile photograph;',
          'Contact details: email address, phone number, city of residence;',
          'Verification (KYC): ID document, driving licence for drivers, registration and insurance documents for owners;',
          'Bookings: dates, pick-up and drop-off locations, routes, selected options;',
          'Payments: payment method used (MTN MoMo, Orange Money, card), amounts and transaction references — we never store your PIN codes or full card data;',
          'Communications: messages sent through the in-app messenger and exchanges with our support;',
          'Technical data: IP address, device and browser type, connection logs required for security.',
        ],
      },
      {
        title: '3. Purposes and legal bases',
        text: 'Your data is used exclusively to:',
        items: [
          'Create and manage your account (performance of the contract);',
          'Verify user identity and reliability — community safety (legitimate interest and legal obligation);',
          'Organise rentals: matching client–owner–driver, trip scheduling and tracking (performance of the contract);',
          'Process payments, deposits and refunds (performance of the contract and accounting obligations);',
          'Prevent fraud, abuse and disputes (legitimate interest);',
          'Inform you about your bookings and, with your consent, send you our offers (consent, revocable at any time);',
          'Answer your requests and meet our legal, tax and regulatory obligations.',
        ],
      },
      {
        title: '4. Recipients of your data',
        text: 'We never sell your personal data. It is only shared with the people and organisations strictly necessary to provide the service:',
        items: [
          'The driver or client involved in your booking (name, meeting point, details needed for the trip);',
          'The owner of the booked vehicle;',
          'Our technical providers: hosting, payment processing, email and SMS delivery — strictly within their missions and under confidentiality commitments;',
          'Competent authorities, only where required by law.',
        ],
      },
      {
        title: '5. Retention periods',
        text: 'Data is kept only for as long as strictly needed for the purposes described:',
        items: [
          'Active account: for the whole duration of your use of the service;',
          'Bookings, payments and invoices: the statutory accounting and tax retention period;',
          'Verification documents: for the duration of the contractual relationship, then limited archiving for fraud prevention;',
          'Messages and complaints: the time needed to process them, then proportionate archiving;',
          'Marketing: up to 3 years after your last contact, unless you object earlier.',
        ],
      },
      {
        title: '6. Security',
        text: 'We implement appropriate technical and organisational measures: encrypted connections (HTTPS/TLS), hashed passwords, data access restricted to authorised staff, logging of sensitive operations and regular backups. As no system can be guaranteed 100% secure, please protect your password and report any suspicious activity.',
      },
      {
        title: '7. Your rights',
        text: 'In accordance with applicable data-protection rules, you have the following rights:',
        items: [
          'Access: obtain a copy of the data we hold about you;',
          'Rectification: correct inaccurate or incomplete information;',
          'Erasure: request deletion of your data, subject to legal retention obligations;',
          'Objection and restriction: object to certain processing (including marketing) or request restriction;',
          'Portability: receive your data in a commonly used format, where applicable.',
        ],
        footer: 'To exercise these rights, use the contact form or write to contact@autolink.cm. We respond within a reasonable timeframe, and no later than 30 days after receiving a complete request.',
      },
      {
        title: '8. Cookies and trackers',
        text: 'The website and application use storage technologies that are essential to operate the service (session, security, consent choice). Full details are in our Cookie Policy, linked in the footer.',
      },
      {
        title: '9. Minors',
        text: 'Our services are intended for adults. We do not knowingly collect data relating to minors; if such a case is reported to us, the data is deleted as soon as possible.',
      },
      {
        title: '10. Complaints',
        text: 'If you believe the processing of your data does not comply with regulations, you may contact us to find an amicable solution, then lodge a complaint with the competent data-protection authority in your territory.',
      },
      {
        title: '11. Changes to this policy',
        text: 'This policy may be updated to reflect changes in our services or in the law. Where changes are material, we will inform you by appropriate means (notification, email or banner). The version published on this page, with its update date, is the version in force.',
      },
    ],
  },
  '/terms': {
    title: 'Terms of Service',
    intro: 'These terms govern access to the AutoLink Pro platform and the use of its chauffeur-driven vehicle rental and matching services. Any use of the service constitutes full acceptance of these terms.',
    updated: 'Last updated: December 2025',
    sections: [
      {
        title: '1. Role of the platform',
        text: 'AutoLink Pro is an intermediation platform enabling clients to book chauffeur-driven vehicles and partner owners to rent out their vehicles. Unless an offer states otherwise, AutoLink Pro organises the matching, scheduling, payment and follow-up; the specific conditions of each trip are shown before confirmation.',
      },
      {
        title: '2. Accounts and accurate information',
        text: 'Each user must:',
        items: [
          'Provide accurate information and keep it up to date;',
          'Use a personal account and keep credentials confidential;',
          'Submit valid verification documents in their own name.',
        ],
        footer: 'AutoLink Pro may suspend or terminate an account in case of fraudulent information, identity theft or use contrary to these terms.',
      },
      {
        title: '3. Bookings, payment and cancellation',
        text: 'A booking is subject to vehicle availability and the confirmation shown in the application. Price, service fees, any deposit, payment methods and cancellation rules are displayed before validation.',
        items: [
          'Payment is secure; funds are held by the platform until the service is properly completed;',
          'Changes are free of charge up to 15 minutes before departure;',
          'Refunds follow the conditions shown at booking and the rules of the payment method used;',
          'All rentals systematically include a professional driver: the client does not drive.',
        ],
      },
      {
        title: '4. Obligations of the parties',
        text: 'The owner provides a vehicle matching its description and required documentation. The client respects agreed times, the vehicle and safety rules, and refrains from any unlawful use. The driver complies with the laws and traffic rules in force at the trip location. Any incident must be reported promptly through the platform.',
      },
      {
        title: '5. Liability and governing law',
        text: 'Users remain responsible for their legal and contractual obligations related to the rental. AutoLink Pro excludes no liability that cannot be excluded by law; mandatory rules relating to the service, electronic commerce and consumer protection continue to apply. Any dispute will first be submitted to an amicable resolution attempt via our support.',
      },
      {
        title: '6. Contact and changes',
        text: 'For any question about these terms, use the contact form. The terms may be updated; the version published on this page applies from the date it goes online.',
      },
    ],
  },
  '/cookies': {
    title: 'Cookie Policy',
    intro: 'AutoLink Pro uses storage technologies required to operate the platform, secure your account and respect your choices. This policy explains what we use and how to manage it.',
    updated: 'Last updated: December 2025',
    sections: [
      {
        title: '1. Strictly necessary storage',
        text: 'These items are essential to the service and cannot be switched off:',
        items: [
          'Session and authentication: keeps you securely signed in;',
          'Security: protection against fraudulent access;',
          'Consent: remembers your choice about the privacy banner.',
        ],
      },
      {
        title: '2. Analytics and advertising',
        text: 'The current version of the site does not enable any third-party advertising or audience-measurement cookies. Should non-essential technologies be added, they would be described here and subject to your prior consent where required by law.',
      },
      {
        title: '3. Managing your choices',
        text: 'You can delete this site\'s local data at any time through your browser settings; doing so may sign you out and reset your consent choice. Most browsers also let you block or be alerted to trackers: see your browser\'s help menu. For any question, use the contact form.',
      },
    ],
  },
};

export default function LegalPages() {
  useTranslation();
  const { pathname } = useLocation();
  const pages = i18n.language === 'en' ? EN_PAGES : PAGES;
  const page = pages[pathname] || pages['/privacy'];

  return (
    <main className="min-h-screen bg-surface-container-low dark:bg-slate-900 px-4 py-12 sm:px-6">
      <article className="mx-auto max-w-4xl rounded-2xl bg-white p-6 shadow-sm sm:p-10">
        <Link to="/" className="text-sm font-semibold text-primary hover:text-primary">
          {i18n.language === 'en' ? '← Back to home' : '← Retour à l’accueil'}
        </Link>
        <p className="mt-8 text-xs font-bold uppercase tracking-widest text-primary">AutoLink Pro · {i18n.language === 'en' ? 'Chauffeur-driven rental' : 'Location avec chauffeur'}</p>
        <h1 className="mt-2 text-3xl font-black text-on-surface dark:text-white sm:text-4xl">{page.title}</h1>
        {page.updated && <p className="mt-2 text-xs font-semibold text-teal-600">{page.updated}</p>}
        <p className="mt-5 text-on-surface-variant leading-relaxed">{page.intro}</p>
        <div className="mt-8 space-y-7">
          {page.sections.map(section => (
            <section key={section.title} id={/annulation|cancellation/i.test(section.title) ? 'annulation' : undefined}>
              <h2 className="text-lg font-bold text-on-surface dark:text-white">{section.title}</h2>
              <p className="mt-2 leading-relaxed text-on-surface-variant">{section.text}</p>
              {section.items && (
                <ul className="mt-3 space-y-2 pl-1">
                  {section.items.map(item => (
                    <li key={item} className="flex items-start gap-2.5 leading-relaxed text-on-surface-variant">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-500" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
              {section.footer && (
                <p className="mt-3 leading-relaxed text-on-surface-variant">{section.footer}</p>
              )}
            </section>
          ))}
        </div>
        <p className="mt-10 border-t border-outline-variant/30 pt-5 text-sm text-on-surface-variant">
          {i18n.language === 'en'
            ? 'The version currently in force is the one published on this page.'
            : 'La version en vigueur est celle publiée sur cette page.'}
        </p>
      </article>
    </main>
  );
}
