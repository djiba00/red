'use strict';

const ROLES = ['admin', 'gestionnaire', 'lecteur'];
const ACTIVITIES = ['match', 'entrainement', 'tournoi', 'evenement', 'autre'];
const PAYMENT_METHODS = ['especes', 'wave', 'orange_money', 'free_money', 'virement', 'cheque'];
const BOOKING_STATUSES = ['en_attente', 'confirmee', 'annulee'];

const RECETTE_CATEGORIES = ['Location terrain', 'Subvention', 'Publicité / sponsoring', 'Buvette', 'Autre recette'];
const DEPENSE_CATEGORIES = [
  'Entretien pelouse', 'Électricité / éclairage', 'Eau', 'Gardiennage / sécurité',
  'Salaires / indemnités', 'Matériel', 'Réparations', 'Nettoyage', 'Remboursement', 'Autre dépense',
];

module.exports = {
  ROLES, ACTIVITIES, PAYMENT_METHODS, BOOKING_STATUSES, RECETTE_CATEGORIES, DEPENSE_CATEGORIES,
};
