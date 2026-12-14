# Activation des sous-domaines de boutique

Le code prend en charge les adresses `nom-de-boutique.jaaymaa.com`. La fonction reste désactivée tant que le domaine n’est pas acheté et connecté; les liens de boutique actuels continuent donc de fonctionner.

## Quand `jaaymaa.com` sera prêt

1. Ajouter `jaaymaa.com` comme domaine personnalisé du Worker `jaayma-sn` dans Cloudflare.
2. Créer l’entrée DNS générique proxifiée et la route Worker `*.jaaymaa.com/*` vers ce même Worker afin de recevoir les requêtes des boutiques.
3. Mettre `SHOP_SUBDOMAINS_ENABLED` à `true` dans `wrangler.jsonc`, puis déployer.
4. Vérifier une boutique Pro+, une boutique Gratuit/Pro et une boutique Pro+ avec abonnement expiré.

Le code utilise automatiquement le sous-domaine pour un abonnement Pro+ actif. Gratuit et Pro conservent `jaaymaa.com/nom-de-boutique`; un abonnement Pro+ expiré revient à cette adresse.

Cloudflare associe un domaine personnalisé à un nom d’hôte exact, alors qu’une route Worker peut couvrir un motif générique avec un enregistrement DNS proxifié. Consulter [Domaines personnalisés](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) et [Routes Worker](https://developers.cloudflare.com/workers/configuration/routing/routes/) lors de la connexion du domaine.
