# -*- coding: utf-8 -*-
"""Corrige les fautes d'accent dans les chaines FR de mobile/App.js.
Remplacements contextuels verifies — ordre : plus long d'abord."""
import io, sys

PATH = r'mobile/App.js'
src = io.open(PATH, encoding='utf-8').read()
orig_len = len(src)

REPL = [
  # phrases completes (contextes verifies)
  ("Votre mobilite, notre mission", "Votre mobilité, notre mission"),
  ("Votre vehicule vous attend", "Votre véhicule vous attend"),
  ("Reservation en 2 minutes", "Réservation en 2 minutes"),
  ("Reserver mon vehicule", "Réserver mon véhicule"),
  ("Reservez votre vehicule", "Réservez votre véhicule"),
  ("Retour a la connexion classique", "Retour à la connexion classique"),
  ("Confirmation immediate", "Confirmation immédiate"),
  ("Caution securisee", "Caution sécurisée"),
  ("Un code a 6 chiffres a ete envoye a ", "Un code à 6 chiffres a été envoyé à "),
  ("Le code email n'a pas pu etre envoye", "Le code email n'a pas pu être envoyé"),
  ("Code envoye a ", "Code envoyé à "),
  ("Code a 6 chiffres", "Code à 6 chiffres"),
  ("Nom complet (1ere connexion)", "Nom complet (1ère connexion)"),
  ("Compte cree automatiquement", "Compte créé automatiquement"),
  ("'Compte cree'", "'Compte créé'"),
  ("// Compte cree", "// Compte créé"),
  ("ecran de saisie", "écran de saisie"),
  ("Mes reservations", "Mes réservations"),
  ("Aucune reservation", "Aucune réservation"),
  ("Annuler la reservation", "Annuler la réservation"),
  ("Reservation impossible", "Réservation impossible"),
  ("reservation creee", "réservation créée"),
  ("reservation est enregistree", "réservation est enregistrée"),
  ("Reservation confirmee", "Réservation confirmée"),
  ("Reservation enregistree", "Réservation enregistrée"),
  ("Catalogue vehicules", "Catalogue véhicules"),
  ("vehicule(s) — chauffeur certifie inclus", "véhicule(s) — chauffeur certifié inclus"),
  ("Mappe un vehicule API", "Mappe un véhicule API"),
  ("Aucun vehicule enregistre", "Aucun véhicule enregistré"),
  ("Date de depart", "Date de départ"),
  ("Signaler un probleme", "Signaler un problème"),
  ("caution du proprietaire sera gelee", "caution du propriétaire sera gelée"),
  ("Panne mecanique", "Panne mécanique"),
  ("Vehicule non conforme", "Véhicule non conforme"),
  ("Autre probleme", "Autre problème"),
  ("probleme signale", "problème signalé"),
  ("integralement rembourse", "intégralement remboursé"),
  ("Paiement securise — caution bloquee jusqu'a la fin", "Paiement sécurisé — caution bloquée jusqu'à la fin"),
  ("Canal securise", "Canal sécurisé"),
  ("canal securise", "canal sécurisé"),
  ("'Paiement securise',", "'Paiement sécurisé',"),
  ("etre redirige vers", "être redirigé vers"),
  ("sera credite automatiquement apres", "sera crédité automatiquement après"),
  ("litige(s) a arbitrer — caution gelee", "litige(s) à arbitrer — caution gelée"),
  ("Caution gelee — arbitrage", "Caution gelée — arbitrage"),
  ("'Caution gelee'", "'Caution gelée'"),
  ("'Proprio paye'", "'Proprio payé'"),
  ("'Client rembourse'", "'Client remboursé'"),
  ("Confirmees automatiquement apres paiement", "Confirmées automatiquement après paiement"),
  ("Aucune inspection enregistree", "Aucune inspection enregistrée"),
  ("soutenir mon activite", "soutenir mon activité"),
  ("commencer a gagner", "commencer à gagner"),
  ("Se deconnecter", "Se déconnecter"),
  ("Longue duree", "Longue durée"),
  ("'Approuve'", "'Approuvé'"),
  ("'Termine'", "'Terminé'"),
  ("'Confirme'", "'Confirmé'"),
  ("'Annule'", "'Annulé'"),
  ("l:'Confirmee'", "l:'Confirmée'"),
  ("l:'Termine'", "l:'Terminé'"),
  ("l:'Annulee'", "l:'Annulée'"),
  ("des ${", "dès ${"),
  # mots seuls restants dans les strings
  ("vehicules", "véhicules"),
  ("vehicule", "véhicule"),
  ("reservations", "réservations"),
  ("reservation", "réservation"),
]

count = 0
for old, new in REPL:
    n = src.count(old)
    if n:
        src = src.replace(old, new)
        count += n
        print(f"{n:>2}x  {old[:60]!r}")

io.open(PATH, 'w', encoding='utf-8').write(src)
print(f"\n{count} remplacements — {PATH}")
