# -*- coding: utf-8 -*-
"""Rapport d'evolution AutoLink Pro — synthese thematique Word des changements
des 2 derniers mois (sujets de commits, sans dates ni auteurs)."""
import re, io, subprocess, collections
from docx import Document
from docx.shared import Pt, RGBColor, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH

TEAL = RGBColor(0x0D, 0x94, 0x88)
DARK = RGBColor(0x1E, 0x29, 0x3B)
GREY = RGBColor(0x64, 0x74, 0x8B)

# ── Récupère les sujets de commits des 2 derniers mois ────────────────────────
raw = subprocess.check_output(
    ['git', 'log', '--since=2025-10-15', '--pretty=format:%s'],
    cwd=r'C:\Users\Albert WIB\Desktop\autolink-pro',
).decode('utf-8')
subjects = [s.strip() for s in raw.splitlines() if s.strip()]

# Filtre les commits de merge et le bruit
MERGE_RE = re.compile(r'^(merge\b|merge:|fusionner|merge remote|integr)', re.I)
subjects = [s for s in subjects if not MERGE_RE.match(s)]

# Nettoie les prefixes conventionnels
def clean(s):
    s = re.sub(r'^(feat|fix|chore|style|docs|refactor|perf|test|build|ci)(\([^)]*\))?\s*:\s*', '', s, flags=re.I)
    s = re.sub(r'^fix post-merge\s*:\s*', '', s, flags=re.I)
    return s[:1].upper() + s[1:] if s else s

# ── Classement thématique par mots-clés (ordre des règles = priorité) ─────────
RULES = [
  ('position',        r'cameroun|chauffeur|poppins|positionnement|refonte v2|recentrer|intermédiaire|intermediary|service chauffeur|police'),
  ('seo',             r'seo|json-ld|rédaction|redaction|confidentialit|legalpages|cookies|politique|contenu|meta |open graph|apostrophe|accent|franglais|tradu|i18n|fr/en|localiz|langue'),
  ('public',          r'landing|hero|catalogue|public|navbar|footer|pages publiques|comment ça marche|tarifs|aide|devenir|fiche vehicule|vehicle detail|popup|promo|lien|liens|route|redirig|navigation|statistiques réelles|espacement|chevauchement|landing page|front public|pages:|nouvelles pages|design system|auth écrans|otp|inscription|logo|marges|ux '),
  ('tunnel',          r'tunnel|réservation|reservation|booking|confirmation|modification reservation|détail réservation|calcul des jours|devis'),
  ('client',          r'client|favoris|favorites|portefeuille|wallet|solde|dashboard client|espace client|profil|parametres|paramètres|parrainage|referral|export|avatar|données réelles|recharge'),
  ('owner',           r'propriétaire|proprietaire|owner|mes véhicules|brouillon|wizard|ajout véhicule|photos|revenus|demandes|retraits|rentalrequests|audit véhicule|partenaire'),
  ('admin',           r'admin|kyc|finance|agents|newsletter|paramètres plateforme|platformsettings|grille tarifaire|commission|dashboard admin|csv|rapport pdf|comptes|utilisateurs|documents|maintenance'),
  ('controller',      r'contrôleur|controleur|controller|inspection'),
  ('payments',        r'paiement|payment|momo|orange|stripe|paypal|caution|escrow|retrait|withdrawal|rembourse|refund|sandbox|mobile money|ussd|topup|transactions|bonus|crédit'),
  ('litiges',         r'litige|dispute|arbitrage|verdict|sentence'),
  ('messaging',       r'messagerie|messaging|message|conversation|notification|contact|email|emails|piece jointe|whatsapp'),
  ('mobile',          r'apk|mobile|android|gradle|safearea|responsive|expo|app\.js'),
  ('securite',        r'session|révocation|revocation|token|mot de passe|sécurit|securite|nginx|headers|captcha|validation email|google sign|oauth|authentification|kyc'),
  ('fiabilite',       r'500|crash|migrations?|idempot|schéma|schema|prod|inscription 500|db-health|séquence|sequence|referral_code|not null|integrity|serveur|erreur|bug|injoignable|synchronisé|lockfile|npm ci|getenv|runtime'),
  ('infra',           r'docker|dokploy|nginx|déploiement|deploy|apk public|downloads|seed|variables|env|production|release|version|hébergé'),
  ('qualite',         r'tests|lint|build|coverage|qualité'),
  ('docs',            r'documentation|docs|docx|diagramme|readme|agents\.md|rapport'),
]

SECTIONS = [
  ('position',   'Positionnement produit et identité de marque',
   'Clarification du positionnement d\u2019AutoLink Pro : la location s\u2019effectue exclusivement avec chauffeur professionnel et la communication a été uniformisée sur l\u2019ensemble des supports.'),
  ('seo',        'Contenu, SEO et conformité',
   'Travail éditorial complet : textes marketing, métadonnées, données structurées et pages légales conformes.'),
  ('public',     'Site public et parcours de découverte',
   'Refonte et enrichissement des pages accessibles sans compte : accueil, catalogue, pages d\u2019information et d\u2019inscription.'),
  ('tunnel',     'Tunnel de réservation',
   'Fiabilisation et enrichissement du parcours de réservation, de la recherche à la confirmation.'),
  ('client',     'Espace client',
   'Évolutions de l\u2019espace personnel : tableau de bord, favoris, portefeuille, parrainage, profil et paramètres.'),
  ('owner',      'Espace propriétaire partenaire',
   'Outils complets de gestion de flotte pour les propriétaires : ajout de véhicule, photos, tarifs, demandes et revenus.'),
  ('admin',      'Console d\u2019administration',
   'Pilotage opérationnel de la plateforme : utilisateurs, finance, KYC, tarifs, agents et paramètres.'),
  ('controller', 'Espace contrôleur',
   'Création d\u2019un espace dédié aux contrôleurs pour les inspections de véhicules.'),
  ('payments',   'Paiements, caution et flux financiers',
   'Sécurisation et complétion de la chaîne financière : paiements mobiles, séquestre, remboursements et retraits.'),
  ('litiges',    'Litiges et arbitrage',
   'Mise en place d\u2019un workflow complet de gestion des litiges entre les parties.'),
  ('messaging',  'Messagerie, notifications et communications',
   'Messagerie interne entre rôles, notifications en temps réel et communications transactionnelles.'),
  ('mobile',     'Application mobile Android',
   'Construction, alignement fonctionnel et publication de l\u2019application Android installable.'),
  ('securite',   'Sécurité des comptes et des sessions',
   'Durcissement de l\u2019authentification et de la gestion des sessions.'),
  ('fiabilite',  'Fiabilité de la plateforme et données',
   'Corrections de fond garantissant la stabilité en production : migrations, intégrité des données et diagnostics.'),
  ('infra',      'Infrastructure et déploiement',
   'Conteneurisation, configuration serveur et processus de mise en production.'),
  ('qualite',    'Qualité et tests',
   'Automatisation des vérifications et couverture de tests.'),
  ('docs',       'Documentation projet',
   'Documentation technique et fonctionnelle maintenue à jour.'),
  ('divers',     'Autres ajustements et corrections',
   'Correctifs ponctuels et améliorations diverses apportés au fil des itérations.'),
]

buckets = collections.defaultdict(list)
uncat = []
seen = set()
for s in subjects:
    c = clean(s)
    if c.lower() in seen:
        continue
    seen.add(c.lower())
    placed = False
    for key, rx in RULES:
        if re.search(rx, c, re.I):
            buckets[key].append(c)
            placed = True
            break
    if not placed:
        uncat.append(c)

# ── Document Word ───────────────────────────────────────────────────────────
doc = Document()
for sec in doc.sections:
    sec.top_margin = Cm(2.2); sec.bottom_margin = Cm(2.2)
    sec.left_margin = Cm(2.5); sec.right_margin = Cm(2.5)

st = doc.styles['Normal']
st.font.name = 'Calibri'; st.font.size = Pt(10.5); st.font.color.rgb = DARK

# Page de titre
p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
p.paragraph_format.space_before = Pt(140)
r = p.add_run('AutoLink Pro'); r.font.size = Pt(34); r.font.bold = True; r.font.color.rgb = TEAL
p2 = doc.add_paragraph(); p2.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p2.add_run("Rapport d'évolution de la plateforme"); r.font.size = Pt(22); r.font.bold = True; r.font.color.rgb = DARK
p3 = doc.add_paragraph(); p3.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p3.add_run("Synthèse des modifications, ajustements et améliorations apportés à la plateforme web, à l'application mobile et au backend.")
r.font.size = Pt(11.5); r.font.color.rgb = GREY
doc.add_page_break()

# Sections non vides uniquement (numérotation continue)
filled = []
for key, title, intro in SECTIONS:
    items = list(buckets[key]) + (list(uncat) if key == 'divers' else [])
    if items:
        filled.append((key, title, intro, items))

# Sommaire
doc.add_heading('Sommaire', level=1)
for i, (_key, title, _intro, items) in enumerate(filled, 1):
    par = doc.add_paragraph()
    par.paragraph_format.space_after = Pt(2)
    r = par.add_run(f'{i}. {title}'); r.font.bold = True; r.font.color.rgb = DARK
    r = par.add_run(f'  ({len(items)} points)'); r.font.color.rgb = GREY; r.font.size = Pt(9.5)
doc.add_page_break()

total = 0
for i, (_key, title, intro, items) in enumerate(filled, 1):
    h = doc.add_heading(f'{i}. {title}', level=1)
    for r in h.runs: r.font.color.rgb = TEAL
    ip = doc.add_paragraph(intro)
    for r in ip.runs: r.font.color.rgb = GREY; r.font.size = Pt(10)
    ip.paragraph_format.space_after = Pt(10)
    for item in sorted(items, key=str.lower):
        total += 1
        b = doc.add_paragraph(style='List Bullet')
        b.paragraph_format.space_after = Pt(3)
        run = b.add_run(item)
        run.font.size = Pt(10)

# Pied : total
doc.add_paragraph()
fp = doc.add_paragraph()
fr = fp.add_run(f"Ce document synthétise {total} axes de modifications et d'améliorations regroupés par domaine fonctionnel.")
fr.font.italic = True; fr.font.color.rgb = GREY; fr.font.size = Pt(9.5)

OUT = r'C:\Users\Albert WIB\Desktop\autolink-pro\Rapport_evolution_AutoLinkPro.docx'
doc.save(OUT)
print(f'OK -> {OUT} ({total} points)')
print('\nNon classés (section « Autres ajustements ») :', len(uncat))
for u in uncat[:10]: print(' -', u[:90])
