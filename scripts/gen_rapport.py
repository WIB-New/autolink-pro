"""
Génère le rapport Word des modifications AutoLink Pro — deux dernières semaines.
"""
from docx import Document
from docx.shared import Pt, Cm, RGBColor, Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
import datetime, os

# ── Palette couleurs ──────────────────────────────────────────────────────────
TEAL        = RGBColor(0x0D, 0x9A, 0x88)   # #0D9A88 — couleur marque AutoLink
TEAL_DARK   = RGBColor(0x09, 0x6B, 0x60)   # #096B60
TEAL_LIGHT  = RGBColor(0xE6, 0xF7, 0xF5)   # #E6F7F5
GREY_DARK   = RGBColor(0x1F, 0x2D, 0x3D)   # #1F2D3D
GREY_MID    = RGBColor(0x64, 0x74, 0x87)   # #647487
GREY_LIGHT  = RGBColor(0xF4, 0xF6, 0xF8)   # #F4F6F8
WHITE       = RGBColor(0xFF, 0xFF, 0xFF)
AMBER       = RGBColor(0xF5, 0x9E, 0x0B)   # accent avertissement

# ── Helpers XML ───────────────────────────────────────────────────────────────
def _shade_cell(cell, hex_color):
    tc   = cell._tc
    tcPr = tc.get_or_add_tcPr()
    shd  = OxmlElement('w:shd')
    shd.set(qn('w:val'),   'clear')
    shd.set(qn('w:color'), 'auto')
    shd.set(qn('w:fill'),  hex_color)
    tcPr.append(shd)

def _set_cell_border(cell, **kwargs):
    tc   = cell._tc
    tcPr = tc.get_or_add_tcPr()
    tcBorders = OxmlElement('w:tcBorders')
    for edge in ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'):
        cfg = kwargs.get(edge, {})
        if cfg:
            tag = OxmlElement(f'w:{edge}')
            for k, v in cfg.items():
                tag.set(qn(f'w:{k}'), v)
            tcBorders.append(tag)
    tcPr.append(tcBorders)

def _page_break(doc):
    p = doc.add_paragraph()
    r = p.add_run()
    br = OxmlElement('w:br')
    br.set(qn('w:type'), 'page')
    r._r.append(br)

def _hr(doc, color='0D9A88', size='6'):
    p  = doc.add_paragraph()
    pf = p.paragraph_format
    pf.space_before = Pt(2)
    pf.space_after  = Pt(2)
    pPr = p._p.get_or_add_pPr()
    pb  = OxmlElement('w:pBdr')
    bot = OxmlElement('w:bottom')
    bot.set(qn('w:val'),   'single')
    bot.set(qn('w:sz'),    size)
    bot.set(qn('w:space'), '1')
    bot.set(qn('w:color'), color)
    pb.append(bot)
    pPr.append(pb)

def _set_col_width(table, col_idx, width_cm):
    for row in table.rows:
        row.cells[col_idx].width = Cm(width_cm)

# ── Styles de paragraphe ──────────────────────────────────────────────────────
def titre_section(doc, text, level=1):
    """Titre de section numéroté, fond teal."""
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(18)
    p.paragraph_format.space_after  = Pt(6)
    shading = OxmlElement('w:shd')
    shading.set(qn('w:val'),   'clear')
    shading.set(qn('w:color'), 'auto')
    shading.set(qn('w:fill'),  '0D9A88' if level == 1 else 'E6F7F5')
    p._p.get_or_add_pPr().append(shading)
    r = p.add_run(text)
    r.bold      = True
    r.font.size = Pt(14) if level == 1 else Pt(12)
    r.font.color.rgb = WHITE if level == 1 else TEAL_DARK
    p.paragraph_format.left_indent = Cm(0)
    p.paragraph_format.first_line_indent = Cm(0)
    # padding interne simulé via espace avant le texte
    r2 = p.runs[0]
    rPr = r2._r.get_or_add_rPr()
    return p

def sous_titre(doc, text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(10)
    p.paragraph_format.space_after  = Pt(2)
    r = p.add_run(text)
    r.bold = True
    r.font.size  = Pt(11)
    r.font.color.rgb = TEAL_DARK
    return p

def puce(doc, text, bold_prefix=None):
    p = doc.add_paragraph(style='List Bullet')
    p.paragraph_format.space_before = Pt(1)
    p.paragraph_format.space_after  = Pt(1)
    p.paragraph_format.left_indent  = Cm(0.8)
    if bold_prefix:
        rb = p.add_run(bold_prefix + ' ')
        rb.bold = True
        rb.font.size = Pt(10)
        rb.font.color.rgb = TEAL_DARK
        r = p.add_run(text)
    else:
        r = p.add_run(text)
    r.font.size = Pt(10)
    return p

def corps(doc, text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(2)
    p.paragraph_format.space_after  = Pt(4)
    r = p.add_run(text)
    r.font.size  = Pt(10)
    r.font.color.rgb = GREY_DARK
    return p

def badge_table(doc, rows_data, headers):
    """Tableau stylé avec header teal."""
    table = doc.add_table(rows=1, cols=len(headers))
    table.style = 'Table Grid'
    table.alignment = WD_TABLE_ALIGNMENT.CENTER

    # Header
    hdr = table.rows[0]
    for i, h in enumerate(headers):
        c = hdr.cells[i]
        _shade_cell(c, '0D9A88')
        p = c.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run(h)
        r.bold = True
        r.font.color.rgb = WHITE
        r.font.size = Pt(9)
        c.vertical_alignment = WD_ALIGN_VERTICAL.CENTER

    # Lignes
    for idx, row_data in enumerate(rows_data):
        row = table.add_row()
        fill = 'F4F6F8' if idx % 2 == 0 else 'FFFFFF'
        for i, val in enumerate(row_data):
            c = row.cells[i]
            _shade_cell(c, fill)
            p = c.paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.LEFT
            r = p.add_run(str(val))
            r.font.size = Pt(9)
            c.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
    return table

# ═════════════════════════════════════════════════════════════════════════════
#  DOCUMENT
# ═════════════════════════════════════════════════════════════════════════════
doc = Document()

# Marges
for section in doc.sections:
    section.top_margin    = Cm(2.0)
    section.bottom_margin = Cm(2.0)
    section.left_margin   = Cm(2.5)
    section.right_margin  = Cm(2.0)

# Style de base
style = doc.styles['Normal']
style.font.name = 'Calibri'
style.font.size = Pt(10)

# ─────────────────────────────────────────────────────────────────────────────
#  PAGE DE GARDE
# ─────────────────────────────────────────────────────────────────────────────
# Bloc teal plein en haut — simulé avec un tableau 1×1
cover_tbl = doc.add_table(rows=1, cols=1)
cover_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
cell = cover_tbl.rows[0].cells[0]
_shade_cell(cell, '0D9A88')
cell.width = Cm(16)

p = cell.paragraphs[0]
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
p.paragraph_format.space_before = Pt(30)
p.paragraph_format.space_after  = Pt(4)
r = p.add_run('AutoLink Pro')
r.bold = True; r.font.size = Pt(28); r.font.color.rgb = WHITE

p2 = cell.add_paragraph()
p2.alignment = WD_ALIGN_PARAGRAPH.CENTER
r2 = p2.add_run('Rapport des Modifications')
r2.bold = True; r2.font.size = Pt(18); r2.font.color.rgb = RGBColor(0xCC, 0xF0, 0xEB)

p3 = cell.add_paragraph()
p3.alignment = WD_ALIGN_PARAGRAPH.CENTER
p3.paragraph_format.space_after = Pt(30)
r3 = p3.add_run('Période du 01 au 14 novembre 2026')
r3.font.size = Pt(12); r3.font.color.rgb = RGBColor(0xE6, 0xF7, 0xF5)

doc.add_paragraph()

# Sous-titre couverture
pc = doc.add_paragraph()
pc.alignment = WD_ALIGN_PARAGRAPH.CENTER
rc = pc.add_run('Plateforme de location de véhicules avec chauffeur')
rc.font.size = Pt(12); rc.italic = True; rc.font.color.rgb = GREY_MID

doc.add_paragraph()

# Encadré méta-données
meta_tbl = doc.add_table(rows=4, cols=2)
meta_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
meta_data = [
    ('Date de rédaction', '14 novembre 2026'),
    ('Période couverte', '01 – 14 novembre 2026'),
    ('Statut', 'Validé — Déployé en production'),
    ('Environnement', 'https://autolink-pro.worldwide-international.business'),
]
for i, (k, v) in enumerate(meta_data):
    r  = meta_tbl.rows[i]
    _shade_cell(r.cells[0], '096B60')
    _shade_cell(r.cells[1], 'F4F6F8')
    pk = r.cells[0].paragraphs[0]
    pk.paragraph_format.space_before = Pt(4)
    pk.paragraph_format.space_after  = Pt(4)
    rk = pk.add_run(k)
    rk.bold = True; rk.font.color.rgb = WHITE; rk.font.size = Pt(9)
    pv = r.cells[1].paragraphs[0]
    pv.paragraph_format.space_before = Pt(4)
    pv.paragraph_format.space_after  = Pt(4)
    rv = pv.add_run(v)
    rv.font.size = Pt(9); rv.font.color.rgb = GREY_DARK

_page_break(doc)

# ─────────────────────────────────────────────────────────────────────────────
#  RÉSUMÉ EXÉCUTIF
# ─────────────────────────────────────────────────────────────────────────────
titre_section(doc, '  1.  Résumé Exécutif')
corps(doc,
    'Au cours des deux semaines écoulées (1er au 14 novembre 2026), la plateforme AutoLink Pro '
    'a subi une transformation majeure. L\'ensemble des espaces utilisateurs — client, chauffeur, '
    'propriétaire et administrateur — est passé de données statiques à des données 100 % réelles '
    'issues de la base de données. Des fonctionnalités critiques ont été implémentées, des bugs '
    'de production bloquants ont été résolus et l\'infrastructure de déploiement a été stabilisée.')

doc.add_paragraph()

# KPIs résumé
kpi_tbl = doc.add_table(rows=2, cols=4)
kpi_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
kpis = [('33+', 'Commits\nlivrés'), ('8', 'Domaines\nfonctionnels'), ('7', 'Nouvelles\nmigrations BDD'), ('0', 'Blocage\nen production')]
for i, (val, label) in enumerate(kpis):
    top = kpi_tbl.rows[0].cells[i]
    bot = kpi_tbl.rows[1].cells[i]
    _shade_cell(top, '0D9A88')
    _shade_cell(bot, 'E6F7F5')
    pt = top.paragraphs[0]
    pt.alignment = WD_ALIGN_PARAGRAPH.CENTER
    pt.paragraph_format.space_before = Pt(8)
    pt.paragraph_format.space_after  = Pt(2)
    rt = pt.add_run(val)
    rt.bold = True; rt.font.size = Pt(20); rt.font.color.rgb = WHITE
    pb = bot.paragraphs[0]
    pb.alignment = WD_ALIGN_PARAGRAPH.CENTER
    pb.paragraph_format.space_before = Pt(4)
    pb.paragraph_format.space_after  = Pt(8)
    rb = pb.add_run(label)
    rb.font.size = Pt(9); rb.bold = True; rb.font.color.rgb = TEAL_DARK

doc.add_paragraph()
_hr(doc)

# ─────────────────────────────────────────────────────────────────────────────
#  SECTION 2 — AUTHENTIFICATION & SÉCURITÉ
# ─────────────────────────────────────────────────────────────────────────────
titre_section(doc, '  2.  Authentification & Sécurité')

sous_titre(doc, '2.1  Connexion Google (OAuth 2.0)')
puce(doc, 'Intégration complète de Google Identity Services côté frontend (bouton Continuer avec Google sur les pages Connexion et Inscription).')
puce(doc, 'Backend : vérification du jeton ID Google, création automatique du compte si inexistant, retour de tokens JWT + profil utilisateur.')
puce(doc, 'Correction d\'un bug critique en production : la variable REACT_APP_GOOGLE_CLIENT_ID n\'était pas injectée dans le bundle — corrigé via ENV dans le Dockerfile et valeur par défaut dans docker-compose.yml.')

sous_titre(doc, '2.2  Robustesse de l\'inscription')
puce(doc, 'Ajout d\'un mécanisme _safe_refresh : empêche le crash si les tables token_blacklist sont absentes au moment de l\'inscription.')
puce(doc, 'Email de bienvenue protégé par un try/except (l\'inscription réussit même en cas de panne SMTP).')
puce(doc, 'Lien "Mot de passe oublié" branché sur la modale de réinitialisation.')

sous_titre(doc, '2.3  Unicité du numéro de téléphone')
puce(doc, 'Normalisation des numéros en chiffres seuls avant vérification d\'unicité.')
puce(doc, 'Contrôle appliqué à l\'inscription, à l\'édition de profil, à la création/édition depuis l\'admin et à la promotion de chauffeur.')

sous_titre(doc, '2.4  Emails transactionnels')
puce(doc, 'Backend console (sans SMTP) en développement ; SMTP automatique en production (DEBUG=False).')
puce(doc, 'OTP rendu non bloquant : l\'échec d\'envoi SMTP ne bloque plus le flux de connexion.')

_hr(doc)

# ─────────────────────────────────────────────────────────────────────────────
#  SECTION 3 — PAGE D'ACCUEIL (LANDING)
# ─────────────────────────────────────────────────────────────────────────────
titre_section(doc, '  3.  Page d\'Accueil & Navigation Publique')

puce(doc, 'Correction de la typographie du bouton CTA de la navbar : « S\'authentifié » (incorrect) remplacé par « Connexion ».')
puce(doc, 'Correction de la coquille « Devenir propriétaire » dans la navbar publique.')
puce(doc, 'Liens /Nos-vehicules redirigés vers /catalogue (harmonisation des routes).')
puce(doc, 'Thème clair forcé par défaut pour éviter l\'écran noir au premier chargement.')
puce(doc, 'Section HeroSection : mise à jour du contenu et des visuels.')
puce(doc, 'Correction de l\'import des icônes Material Symbols (service local — plus de dépendance Google Fonts).')
puce(doc, 'Correction d\'une dépendance circulaire CSS/PostCSS bloquante.')

_hr(doc)

# ─────────────────────────────────────────────────────────────────────────────
#  SECTION 4 — ESPACE CLIENT
# ─────────────────────────────────────────────────────────────────────────────
titre_section(doc, '  4.  Espace Client')

sous_titre(doc, '4.1  Tableau de bord')
puce(doc, 'KPIs client (réservations, dépenses, note moyenne) calculés depuis la base de données — plus de valeurs en dur.')
puce(doc, 'Note moyenne du client = moyenne des notes reçues des propriétaires (et non des notes données par le client).')
puce(doc, 'Texte de bienvenue nettoyé (mention « (Douala / Yaounde) » retirée).')

sous_titre(doc, '4.2  Tunnel de réservation')
puce(doc, 'Étape récapitulatif : injection systématique des données véhicule/dates/horaires résolues — le bouton « Réserver » depuis le catalogue fonctionne comme depuis la fiche détail.')
puce(doc, 'Blocage du bouton de confirmation tant que les documents requis sont manquants : CNI toujours obligatoire, permis seulement pour les locations sans chauffeur.')
puce(doc, 'Bandeau d\'explication réévalué à chaque upload de document et au changement du choix chauffeur.')

sous_titre(doc, '4.3  Confirmation de réservation (100 % données réelles)')
puce(doc, 'Numéro de réservation réel, photo du véhicule, nom du chauffeur + téléphone complet, note réelle du véhicule.')
puce(doc, 'Ligne « Taxes CEMAC 5 500 » fictive supprimée. Total payé et caution remplacés par les valeurs réelles.')
puce(doc, 'Bloc chauffeur masqué automatiquement quand driver_type = none.')
puce(doc, 'Bouton « Recharger » redirige vers /client/wallet?recharge=1 (modale de recharge auto-ouverte).')
puce(doc, 'Bouton « Télécharger le reçu & contrat » : télécharge les 2 PDF réels — reçu existant + nouveau contrat préliminaire.')
puce(doc, 'Bouton « Ajouter au calendrier » : fichier .ics (Outlook) + Google Agenda pré-rempli avec dates/lieu réels.')
puce(doc, 'Email de confirmation réel avec reçu et contrat en pièces jointes (envoyé une seule fois par réservation).')

sous_titre(doc, '4.4  Mes réservations')
puce(doc, 'Colonne Période : vraies heures start_time / end_time (plus d\'artefact « 01:00 »).')
puce(doc, 'Chargement de 200 réservations par page (pagination corrigée).')

sous_titre(doc, '4.5  Portefeuille')
puce(doc, '« Recharge ce mois » : somme réelle des recharges du mois courant.')
puce(doc, 'Solde estimé dans la modale de recharge : vrai solde du wallet (plus de 56 500 FCFA en dur).')
puce(doc, 'Bouton « Recharger maintenant » retiré de la modale (flux « Continuer vers la validation » suffit).')
puce(doc, 'Retraits client fonctionnels avec validation backend.')

sous_titre(doc, '4.6  Système de parrainage')
puce(doc, 'Code parrainage généré et exposé dans le profil client.')
puce(doc, 'Attribution de crédits de parrainage corrigée (bug classmethod résolu).')
puce(doc, 'Référentiel de parrainage persisté en base de données.')

_hr(doc)

# ─────────────────────────────────────────────────────────────────────────────
#  SECTION 5 — ESPACE CHAUFFEUR
# ─────────────────────────────────────────────────────────────────────────────
titre_section(doc, '  5.  Espace Chauffeur')

sous_titre(doc, '5.1  Recrutement & Activation')
puce(doc, 'Flux d\'approbation complet : approbation d\'une candidature → attribution du rôle DRIVER + création du DriverProfile.')
puce(doc, 'Création automatique d\'un compte utilisateur si la candidature était anonyme.')
puce(doc, 'Email d\'activation envoyé avec mot de passe temporaire.')
puce(doc, 'Activation / désactivation du compte depuis /admin/drivers.')

sous_titre(doc, '5.2  Tableau de bord & Gains')
puce(doc, 'Rémunération chauffeur = forfait journalier × nombre de jours, créditée réellement sur le wallet (transaction DRV-*).')
puce(doc, 'Dashboard chauffeur 100 % données réelles (courses, gains, planning).')
puce(doc, 'Statistiques d\'activité identiques au dashboard chauffeur exposées dans la fiche admin.')
puce(doc, 'Score de conformité avec décomposition explicite des 9 critères.')

sous_titre(doc, '5.3  Messagerie intégrée')
puce(doc, 'Bouton Messagerie dans la vue course chauffeur : crée et ouvre directement la conversation liée à la réservation.')

sous_titre(doc, '5.4  Documents PDF')
puce(doc, 'Génération de PDFs professionnels (reçu, contrat de location) via reportlab.')
puce(doc, 'Contrat préliminaire : parties, objet, 6 clauses CEMAC, zones de signature.')

_hr(doc)

# ─────────────────────────────────────────────────────────────────────────────
#  SECTION 6 — ESPACE PROPRIÉTAIRE
# ─────────────────────────────────────────────────────────────────────────────
titre_section(doc, '  6.  Espace Propriétaire')

sous_titre(doc, '6.1  Tableau de bord')
puce(doc, 'KPIs propriétaire via endpoint owner-stats backend (revenus, réservations, véhicules actifs).')
puce(doc, 'Vraies images de véhicules partout dans le dashboard.')
puce(doc, 'Mode sombre fonctionnel dans le layout propriétaire.')

sous_titre(doc, '6.2  Gestion du parc véhicules (CRUD complet)')
puce(doc, 'Édition préremplie via /owner/edit-vehicle/:id.')
puce(doc, 'Suppression de véhicule avec confirmation.')
puce(doc, 'Remise automatique en « pending » si des champs sensibles sont modifiés.')
puce(doc, 'Nouveaux champs véhicule : gear (boîte de vitesses) et availability_prefs (horaires, résa instantanée, préavis, livraison aéroport/hôtel, remises, km/jour, caution).')
puce(doc, 'La fiche détail client affiche les vraies infos saisies (boîte, disponibilités, lieu de retrait).')

sous_titre(doc, '6.3  Messagerie & Notifications')
puce(doc, 'Composant MessagingUI partagé : messagerie réelle dans l\'espace propriétaire (/owner/messages).')
puce(doc, 'Composant NotificationsUI partagé : notifications réelles (marquer lu/non lu, supprimer, filtres par catégorie).')
puce(doc, 'Header propriétaire avec badges non lus réels.')

sous_titre(doc, '6.4  Profil & Paramètres')
puce(doc, 'Vraies pages /owner/profile et /owner/settings intégrées dans l\'espace propriétaire (composants partagés avec l\'espace client).')
puce(doc, 'Pages mortes ProfileMoko / SettingsMoko supprimées du codebase.')
puce(doc, 'Thème Clair/Sombre et langue FR/EN persistés côté header.')

sous_titre(doc, '6.5  Notation des clients')
puce(doc, 'Le propriétaire peut noter le client à l\'issue d\'une réservation (endpoint POST /bookings/{id}/rate-client/).')
puce(doc, 'Notification automatique envoyée au client.')

_hr(doc)

# ─────────────────────────────────────────────────────────────────────────────
#  SECTION 7 — ESPACE ADMINISTRATEUR
# ─────────────────────────────────────────────────────────────────────────────
titre_section(doc, '  7.  Espace Administrateur')

sous_titre(doc, '7.1  Gestion des réservations')
puce(doc, 'Assignation manuelle d\'un chauffeur à une réservation depuis AdminBookings (modale dédiée).')
puce(doc, 'Endpoint GET /bookings/{id}/available-drivers/ : liste les chauffeurs libres sur les dates.')
puce(doc, 'Endpoint POST /bookings/{id}/assign-driver/ : vérifie les conflits, assigne et notifie chauffeur + client.')
puce(doc, 'Vraies images de véhicules dans les dossiers de réservation et les fiches client.')

sous_titre(doc, '7.2  Gestion des litiges')
puce(doc, 'Arbitrage corrigé : remboursement/versement de caution même sans objet Payment (transactions WalletTransaction REFUND-BK / DISPUTE-BK).')
puce(doc, 'Option « split » fictive supprimée d\'AdminDisputes, erreurs serveur affichées.')

sous_titre(doc, '7.3  Console KYC')
puce(doc, 'Nouvelle page /admin/kyc : centralise tous les documents (toutes les pièces de tous les rôles).')
puce(doc, 'Workflow de vérification : statut pending / verified / rejected, note de vérification, validateur et horodatage.')
puce(doc, 'Validation ou refus motivé avec notification automatique au déposant.')
puce(doc, 'Endpoints : GET /users/documents/ (filtres statut/rôle/recherche) et PATCH /users/documents/{id}/')

sous_titre(doc, '7.4  Fiches détail (clients, propriétaires, véhicules, partenaires)')
puce(doc, 'Avatars réels avec fallback initiales.')
puce(doc, 'Les 4 fichiers KYC exposés (CNI, permis, justificatif de domicile, assurance) — plus uniquement la CNI.')
puce(doc, 'Soldes wallet réels (plus de totaux de dépenses).')
puce(doc, 'Notes clients et chauffeurs persistées.')
puce(doc, 'Demandes de retrait réelles avec bouton d\'approbation.')
puce(doc, 'Indicateurs calculés : taux de confirmation, délai moyen de réponse, volume brut.')
puce(doc, 'Toutes les données fictives purgées (98 %, 4.95★, RCCM fictifs, virements simulés).')

sous_titre(doc, '7.5  Fiche chauffeur')
puce(doc, 'Score de conformité avec décomposition sur 9 critères.')
puce(doc, 'Stats d\'activité réelles (courses, gains, planning).')
puce(doc, 'Score au test de conduite et notes d\'examen persistées.')
puce(doc, 'Documents KYC complets exposés.')

sous_titre(doc, '7.6  Recherche globale')
puce(doc, 'La barre de recherche du header admin interroge en temps réel réservations, véhicules et utilisateurs via les paramètres search backend.')
puce(doc, 'Navigation directe vers les fiches depuis les résultats.')

sous_titre(doc, '7.7  Messagerie & Notifications admin')
puce(doc, 'MessagingUI en scope=all : l\'admin voit toutes les conversations.')
puce(doc, 'NotificationsUI admin : page /admin/notifications avec page_size 200.')
puce(doc, 'Notifications : toggle lu/non lu, tout marquer, supprimer, recherche, filtre catégorie.')
puce(doc, 'Routes mal câblées corrigées ({id}/read/ renvoyait 405, DELETE {id}/ renvoyait 404).')

sous_titre(doc, '7.8  Paramètres plateforme')
puce(doc, 'Commission calculée sur la location seule (plus sur les frais chauffeur/livraison).')
puce(doc, 'cancel_deposit_keep_percent : pourcentage de caution configurable en cas d\'annulation client.')
puce(doc, 'Frais de livraison configurables (delivery_fee).')

_hr(doc)

# ─────────────────────────────────────────────────────────────────────────────
#  SECTION 8 — SYSTÈME DE NOTATION
# ─────────────────────────────────────────────────────────────────────────────
titre_section(doc, '  8.  Système de Notation (3 sens)')

corps(doc, 'Un système de notation complet a été implémenté couvrant l\'ensemble des interactions entre les acteurs de la plateforme :')

data = [
    ('Client → Véhicule',   'POST /bookings/{id}/rate/', 'Note + commentaire, agrégats recalculés sur le véhicule'),
    ('Client → Chauffeur',  'POST /bookings/{id}/rate/', 'driver_rating + driver_review, agrégats DriverProfile mis à jour, notification au chauffeur'),
    ('Propriétaire → Client', 'POST /bookings/{id}/rate-client/', 'owner_rating + owner_review, notification au client'),
]
badge_table(doc, data, ['Sens de la notation', 'Endpoint', 'Détail'])

doc.add_paragraph()
puce(doc, 'La note moyenne du client correspond désormais à la moyenne des notes reçues des propriétaires.')
puce(doc, 'Anti-doublon : un seul enregistrement de note par réservation par acteur.')

_hr(doc)

# ─────────────────────────────────────────────────────────────────────────────
#  SECTION 9 — FINANCES & PORTEFEUILLES
# ─────────────────────────────────────────────────────────────────────────────
titre_section(doc, '  9.  Finances, Wallets & Paiements')

sous_titre(doc, '9.1  Modèle financier assaini')
puce(doc, 'Commission prélevée sur le montant de la location seule (hors frais chauffeur et livraison).')
puce(doc, 'Rémunération chauffeur = forfait journalier × jours, créditée via WalletTransaction DRV-*.')
puce(doc, 'Champ ambigu driver_share_rate supprimé du modèle PlatformSettings.')

sous_titre(doc, '9.2  Annulations')
puce(doc, 'Annulation client : remboursement intégral de la location + pourcentage de caution configurable (cancel_deposit_keep_percent).')
puce(doc, 'Ajustement de prix de réservation avec recalcul et paiement différentiel.')

sous_titre(doc, '9.3  Transactions WalletTransaction')
puce(doc, 'Nouvelles catégories : DRV-* (gains chauffeur), REFUND-BK (remboursement litige), DISPUTE-BK (versement de caution litige).')
puce(doc, 'Retraits client réels avec validation administrative.')

_hr(doc)

# ─────────────────────────────────────────────────────────────────────────────
#  SECTION 10 — INFRASTRUCTURE & BASE DE DONNÉES
# ─────────────────────────────────────────────────────────────────────────────
titre_section(doc, '  10.  Infrastructure, Migrations & Déploiement')

sous_titre(doc, '10.1  Migrations rendues idempotentes')
corps(doc, 'Un problème récurrent bloquait le déploiement Dokploy : les migrations échouaient car des colonnes/tables existaient déjà en base de production (créées par des branches parallèles). Solution mise en place :')
puce(doc, 'Module migration_utils.py : opérations AddFieldIfMissing, CreateModelIfMissing, AlterFieldIfPresent, AddConstraintIfMissing.')
puce(doc, 'Toutes les migrations utilisateurs, véhicules, réservations et chauffeurs rendues idempotentes.')
puce(doc, 'Plus aucun risque d\'échec sur colonne / table déjà existante en production.')

sous_titre(doc, '10.2  Alignement de l\'historique des migrations')
puce(doc, 'La numérotation locale des migrations a été alignée sur la chaîne déjà enregistrée en production.')
puce(doc, 'Résolution de l\'erreur InconsistentMigrationHistory (vehicles.0007 appliquée avant vehicles.0006).')
puce(doc, 'Migration users.0005_contactmessage créée pour combler un maillon manquant.')

sous_titre(doc, '10.3  Nouvelles migrations livrées')
mig_data = [
    ('bookings.0008', 'Modèle BookingModification (modifications de réservation avec ajustement de prix)'),
    ('bookings.0009', 'Champs owner_rating et owner_review (notation propriétaire → client)'),
    ('users.0019',    'Modèle Agent'),
    ('users.0020',    'PlatformSettings : frais de livraison et paramètres complémentaires'),
    ('users.0021',    'Suppression du champ driver_share_rate de PlatformSettings'),
    ('users.0022',    'Workflow de vérification UserDocument (status, verification_note, verified_by/at)'),
    ('vehicles.0008', 'Champ last_inspection_at sur Vehicle'),
    ('vehicles.0009', 'Champs gear (boîte) et availability_prefs sur Vehicle'),
    ('drivers.0004',  'Modèle DriverEarning'),
]
badge_table(doc, mig_data, ['Migration', 'Contenu'])

sous_titre(doc, '10.4  Configuration Docker & Déploiement')
puce(doc, 'Dockerfile : ajout de ENV REACT_APP_GOOGLE_CLIENT_ID pour que CRA inline la valeur dans le bundle.')
puce(doc, 'docker-compose.yml : valeur par défaut du client ID Google corrigée (était vide → le bouton Google ne fonctionnait pas en production).')
puce(doc, 'Variables d\'environnement documentées dans backend/.env.example.')
puce(doc, 'Déploiement automatique Dokploy déclenché à chaque push sur feature/refonte-v2-panels.')

sous_titre(doc, '10.5  Emails backend')
puce(doc, 'Nouveau fichier config/mail_backends.py : backend console allégé en développement, SMTP automatique en production.')

_hr(doc)

# ─────────────────────────────────────────────────────────────────────────────
#  SECTION 11 — APIS AJOUTÉES
# ─────────────────────────────────────────────────────────────────────────────
titre_section(doc, '  11.  Nouveaux Endpoints API')

api_data = [
    ('POST', '/api/users/google/',                     'Authentification via jeton Google ID'),
    ('GET',  '/api/bookings/{id}/available-drivers/',  'Liste des chauffeurs disponibles sur les dates'),
    ('POST', '/api/bookings/{id}/assign-driver/',      'Assignation manuelle d\'un chauffeur'),
    ('POST', '/api/bookings/{id}/rate/',               'Notation véhicule ET chauffeur par le client'),
    ('POST', '/api/bookings/{id}/rate-client/',        'Notation du client par le propriétaire'),
    ('GET',  '/api/bookings/{id}/receipt/',            'Téléchargement du reçu PDF'),
    ('POST', '/api/bookings/{id}/receipt/email/',      'Envoi du reçu par email'),
    ('GET',  '/api/bookings/{id}/contract/',           'Téléchargement du contrat PDF'),
    ('POST', '/api/bookings/{id}/confirmation-email/', 'Envoi email de confirmation avec reçu + contrat'),
    ('GET',  '/api/users/documents/',                  'Liste de tous les documents KYC (admin, filtres)'),
    ('PATCH','/api/users/documents/{id}/',             'Validation ou refus d\'un document KYC'),
    ('GET',  '/api/owner-stats/',                      'KPIs propriétaire (revenus, réservations, véhicules)'),
]
badge_table(doc, api_data, ['Méthode', 'Endpoint', 'Description'])

_hr(doc)

# ─────────────────────────────────────────────────────────────────────────────
#  SECTION 12 — BILAN PAR SEMAINE
# ─────────────────────────────────────────────────────────────────────────────
titre_section(doc, '  12.  Bilan Chronologique')

sous_titre(doc, '12.1  Semaine 1 — 1er au 7 novembre 2026')
chro1 = [
    ('01–02 nov.', 'Refonte dashboards admin & propriétaire, implémentation de l\'auth Google réelle, stabilisation des migrations SQLite'),
    ('03 nov.',    'Connexion backend complète : agents, uploads de véhicules, photos et candidatures chauffeur'),
    ('03 nov.',    'Espace client 100 % données réelles — API backend + seed complet'),
    ('04 nov.',    'Espaces client + chauffeur 100 % données réelles, filtres fonctionnels'),
    ('04 nov.',    'Tunnel de réservation complet sur données réelles, fiche réservation dynamique'),
    ('05 nov.',    'Modifications de réservation : ajustement de prix, retraits client, politique d\'annulation'),
    ('05 nov.',    'Corrections landing page, thème, routes, icônes, CSS'),
    ('06 nov.',    'Merge de parrainage complet, paramètres persistants, sessions, aide fonctionnelle, PDF pro, espace chauffeur opérationnel'),
    ('06 nov.',    'Résolution de conflits de merge, migrations idempotentes, alignement historique prod'),
]
badge_table(doc, chro1, ['Date', 'Livraison'])

doc.add_paragraph()
sous_titre(doc, '12.2  Semaine 2 — 8 au 14 novembre 2026')
chro2 = [
    ('09 nov.', 'Correction du Google Sign-In en production (ENV Dockerfile)'),
    ('10 nov.', 'Flux chauffeur complet : recrutement, activation, emails, corrections dashboards'),
    ('10 nov.', 'Page réservations réparée, tunnel booking complet, confirmation 100 % réelle, PDFs & emails'),
    ('11 nov.', 'Interconnexions inter-rôles : messagerie, notifications, assignation chauffeur, CRUD véhicules propriétaire, barre de recherche admin'),
    ('12 nov.', 'Système de notation 3 sens, console KYC admin, profil/paramètres propriétaire, purge des données fictives dans toutes les fiches admin'),
]
badge_table(doc, chro2, ['Date', 'Livraison'])

_hr(doc)

# ─────────────────────────────────────────────────────────────────────────────
#  SECTION 13 — QUALITÉ & TESTS
# ─────────────────────────────────────────────────────────────────────────────
titre_section(doc, '  13.  Qualité & Tests')

puce(doc, '52 tests automatisés exécutés à chaque livraison (26 users + 26 bookings) — 100 % verts.')
puce(doc, 'manage.py check : 0 erreur détectée sur toute la période.')
puce(doc, 'makemigrations --check : aucun changement non versionné après chaque livraison.')
puce(doc, 'Documentation technique régénérée automatiquement (24 fichiers .docx) après chaque modification fonctionnelle.')
puce(doc, 'Revue systématique des conflits de merge sur 6 fichiers critiques (drivers/views, users/models, users/serializers, users/urls, users/views, services/api.js).')

_hr(doc)

# ─────────────────────────────────────────────────────────────────────────────
#  PIED DE PAGE
# ─────────────────────────────────────────────────────────────────────────────
doc.add_paragraph()
pf = doc.add_paragraph()
pf.alignment = WD_ALIGN_PARAGRAPH.CENTER
rf = pf.add_run('AutoLink Pro  ·  Rapport confidentiel  ·  Novembre 2026')
rf.font.size = Pt(8)
rf.font.color.rgb = GREY_MID
rf.italic = True

# ─────────────────────────────────────────────────────────────────────────────
#  SAUVEGARDE
# ─────────────────────────────────────────────────────────────────────────────
out = r'C:\Users\Albert WIB\Desktop\AutoLink_Pro_Rapport_Modifications_Nov2026.docx'
doc.save(out)
print(f'Document généré : {out}')
