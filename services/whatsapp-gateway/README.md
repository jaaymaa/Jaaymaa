# Jaaymaa WhatsApp Gateway (Prototype Baileys)

Service Node.js autonome pour tester l'envoi de messages WhatsApp via Baileys sans impacter le build Cloudflare Workers de Jaaymaa.

## 1. Test rapide en local (+ `cloudflared`)
```bash
cd services/whatsapp-gateway
npm install
WHATSAPP_GATEWAY_SECRET=mon-secret-test npm start
```
Un QR code s'affiche dans le terminal : scanne-le avec un **numéro WhatsApp secondaire de test** (*Appareils connectés*).

Pour le relier à ton Worker Cloudflare :
```bash
cloudflared tunnel --url http://localhost:3001
```
Puis configure ces 2 variables sur Cloudflare :
- `WHATSAPP_GATEWAY_URL=https://<ton-tunnel>.trycloudflare.com`
- `WHATSAPP_GATEWAY_SECRET=mon-secret-test`

## 2. Déploiement sur Render
- **Root Directory :** `services/whatsapp-gateway`
- **Build Command :** `npm install`
- **Start Command :** `npm start`
- **Variables d'environnement :**
  - `NODE_ENV=production`
  - `WHATSAPP_GATEWAY_SECRET=<secret-long-aléatoire>`
  - *(Optionnel)* `PAIRING_PHONE=22177xxxxxxx` pour obtenir un code à 8 chiffres dans les logs au lieu de scanner un QR code.
- **Scan du QR sur Render :** ouvre `https://<ton-service>.onrender.com/qr?format=html` avec le header `Authorization: Bearer <SECRET>` (ou lis les logs Render).
