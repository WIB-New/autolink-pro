/* Commission AutoLink — le taux configuré se lit via useCommissionRate()
   (endpoint site-config). Les montants réels d'une réservation
   (commission_amount, owner_amount) viennent toujours de l'API ;
   DEFAULT_* ne servent que de secours quand le champ manque ET que le
   taux configuré n'est pas encore chargé — alignés sur le défaut backend. */
export const DEFAULT_COMMISSION_RATE = 0.50;
export const DEFAULT_OWNER_SHARE = 1 - DEFAULT_COMMISSION_RATE;

/* Part nette propriétaire — montant calculé par le backend en priorité ;
   ownerShare = 1 − taux (configuré ou effectif) pour les réservations
   sans owner_amount. Quand le chauffeur est le sien (driver_type 'owner'),
   le propriétaire reçoit en plus le forfait chauffeur ET le rapatriement
   interville (carburant + retour chauffeur) — seule la marge reste
   chez AutoLink. */
export const ownerNet = (b, ownerShare = DEFAULT_OWNER_SHARE) =>
  Number(b?.owner_amount ?? Number(b?.subtotal || 0) * ownerShare)
  + (b?.driver_type === 'owner'
    ? Number(b?.driver_fee || 0) + Number(b?.intercity_fuel_cost || 0) + Number(b?.intercity_driver_cost || 0)
    : 0);
