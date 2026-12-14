# Configuration 221 Pay pour les abonnements

Les paiements d’abonnement passent par l’API 221 Pay (`https://apps.orvlabs.com`). La clé API et le secret de signature du webhook restent des secrets serveur.

## Secrets Cloudflare

Créer une clé API avec la portée `payments`, puis l’ajouter au Worker `jaayma-sn` :

```powershell
npx wrangler secret put ORVLABS_221_PAY_API_KEY
npx wrangler secret put ORVLABS_221_PAY_WEBHOOK_SECRET
```

Chaque commande demande la valeur sans l’inscrire dans le dépôt. Utiliser une clé de test avec un webhook en mode test pour les essais, puis les identifiants du mode réel pour la production.

## Webhook de préproduction

Dans le tableau de bord 221 Pay, ouvrir **Développeurs > Webhooks** et créer un point de terminaison vers :

```text
https://jaayma-sn.jaayma.workers.dev/api/subscriptions/221pay/webhook
```

Activer les événements `payment.succeeded`, `payment.failed` et `payment.expired`. Copier le secret `whsec_…` du projet dans `ORVLABS_221_PAY_WEBHOOK_SECRET`.

En préproduction, le retour de paiement se fait sur `https://jaayma-sn.jaayma.workers.dev/espace/abonnement`. L’application reprend automatiquement le domaine qui sert la page d’abonnement. Elle relit le paiement auprès de 221 Pay avant d’activer l’abonnement ; le webhook signé est vérifié avec le corps brut et son horodatage.

Après avoir vérifié un paiement de bout en bout sur 221 Pay, supprimer l’ancien secret Cloudflare `UNITECHPAY_API_KEY`.

```powershell
npx wrangler secret delete UNITECHPAY_API_KEY
```
