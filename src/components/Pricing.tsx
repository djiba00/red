import { Card } from './ui';

const PLANS = [
  {
    name: 'Découverte', price: 'Gratuit', highlight: false,
    items: ['Profil personnel', 'Calcul des indicateurs', 'Programme de base', 'Suivi du poids'],
  },
  {
    name: 'Premium', price: '2 500 – 5 000 F CFA / mois', highlight: true,
    items: ['Nutrition personnalisée et menus locaux', 'Programmes sportifs adaptés', 'Liste de courses', 'Ajustements intelligents', 'Historique et statistiques'],
  },
  {
    name: 'Professionnel', price: 'Sur devis', highlight: false,
    items: ['Validation et suivi de clients', 'Gestion de plusieurs programmes', 'Espace clubs et centres sportifs'],
  },
];

export function Pricing() {
  return (
    <div className="pricing">
      {PLANS.map((p) => (
        <Card key={p.name} className={p.highlight ? 'plan plan-on' : 'plan'}>
          {p.highlight && <span className="eyebrow">Offre principale</span>}
          <h3>{p.name}</h3>
          <p className="price">{p.price}</p>
          <ul>{p.items.map((i) => <li key={i}>{i}</li>)}</ul>
        </Card>
      ))}
      <p className="muted small">Prix indicatifs à tester. Paiement prévu : Wave, Orange Money, cartes bancaires.</p>
    </div>
  );
}
