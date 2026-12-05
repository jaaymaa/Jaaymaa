import http from "node:http";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import pino from "pino";
import QRCode from "qrcode";
import qrcodeTerminal from "qrcode-terminal";
import makeWASocket, {
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
} from "@whiskeysockets/baileys";

const PORT = Number.parseInt(process.env.PORT || "3001", 10);
const AUTH_DIR = path.resolve(process.env.AUTH_DIR || "./auth_info");
const GATEWAY_SECRET = (process.env.WHATSAPP_GATEWAY_SECRET || "").trim();
const PAIRING_PHONE = (process.env.PAIRING_PHONE || "").replace(/\D/g, "");

const logger = pino({ level: process.env.LOG_LEVEL || "info" });

let sock = null;
let isConnected = false;
let latestQr = null;
let reconnectTimer = null;
let pairingRequested = false;
let lastSentAt = 0;

function isAuthorized(req, url) {
  if (!GATEWAY_SECRET) {
    return process.env.NODE_ENV !== "production";
  }
  const authHeader = req.headers.authorization || "";
  const prefix = "Bearer ";
  const tokenFromHeader = authHeader.startsWith(prefix) ? authHeader.slice(prefix.length).trim() : "";
  const tokenFromQuery = url?.searchParams?.get("token")?.trim() || "";
  const providedToken = tokenFromHeader || tokenFromQuery;
  if (!providedToken) return false;

  const provided = Buffer.from(providedToken);
  const expected = Buffer.from(GATEWAY_SECRET);
  if (provided.length !== expected.length) return false;
  return crypto.timingSafeEqual(provided, expected);
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req, maxBytes = 16_384) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function normalizeWhatsAppJid(rawPhone) {
  const digits = String(rawPhone || "").replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) return null;
  return `${digits}@s.whatsapp.net`;
}

async function startWhatsApp() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
  const { version } = await fetchLatestBaileysVersion();

  sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: "silent" }),
    printQRInTerminal: false,
    browser: ["Jaaymaa Prototype", "Chrome", "1.0.0"],
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      latestQr = qr;
      isConnected = false;
      logger.info("Nouveau QR code généré. Scanne-le dans WhatsApp > Appareils connectés.");
      qrcodeTerminal.generate(qr, { small: true });

      if (PAIRING_PHONE && !state.creds.registered && !pairingRequested) {
        pairingRequested = true;
        try {
          const code = await sock.requestPairingCode(PAIRING_PHONE);
          logger.info({ code }, "Code de jumelage WhatsApp (Pairing Code) à saisir sur le téléphone");
        } catch (err) {
          logger.error({ err }, "Échec de génération du Pairing Code");
        }
      }
    }

    if (connection === "open") {
      isConnected = true;
      latestQr = null;
      pairingRequested = false;
      logger.info("WhatsApp connecté via Baileys.");
    }

    if (connection === "close") {
      isConnected = false;
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const isLoggedOut = statusCode === DisconnectReason.loggedOut;

      if (isLoggedOut) {
        logger.warn("Session WhatsApp déconnectée (loggedOut). Nettoyage de auth_info et régénération du QR...");
        latestQr = null;
        pairingRequested = false;
        await fs.rm(AUTH_DIR, { recursive: true, force: true }).catch((err) => {
          logger.error({ err }, "Impossible de supprimer auth_info");
        });
        reconnectTimer = setTimeout(() => {
          startWhatsApp().catch((err) => logger.error({ err }, "Erreur de reconnexion Baileys"));
        }, 2000);
        return;
      }

      logger.warn({ statusCode }, "Connexion WhatsApp fermée, reconnexion dans 4s...");
      reconnectTimer = setTimeout(() => {
        startWhatsApp().catch((err) => logger.error({ err }, "Erreur de reconnexion Baileys"));
      }, 4000);
    }
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

  if (req.method === "GET" && url.pathname === "/health") {
    return sendJson(res, 200, { ok: true, connected: isConnected });
  }

  if (req.method === "GET" && url.pathname === "/qr") {
    if (!isAuthorized(req, url)) {
      return sendJson(res, 401, { error: "Unauthorized" });
    }
    if (url.searchParams.get("format") === "html") {
      res.setHeader("Referrer-Policy", "no-referrer");
      if (isConnected) {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
        return res.end("<html><body style='font-family:sans-serif;padding:24px;text-align:center'><h2>WhatsApp connecté ✅</h2><p>Tu peux fermer cette page.</p></body></html>");
      }
      if (!latestQr) {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
        return res.end("<html><head><meta http-equiv='refresh' content='3'></head><body style='font-family:sans-serif;padding:24px;text-align:center'><p>QR en cours de génération… actualisation automatique.</p></body></html>");
      }
      const dataUrl = await QRCode.toDataURL(latestQr, { width: 360, margin: 2 });
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      return res.end(
        `<html><head><meta http-equiv='refresh' content='10'></head><body style='font-family:sans-serif;padding:24px;text-align:center'><h2>Scanne avec WhatsApp</h2><img src='${dataUrl}' alt='QR WhatsApp' style='border:1px solid #ddd;border-radius:12px'/><p>WhatsApp &gt; Appareils connectés &gt; Connecter un appareil</p></body></html>`
      );
    }

    return sendJson(res, 200, {
      connected: isConnected,
      hasQr: Boolean(latestQr),
      qr: latestQr,
    });
  }

  if (req.method === "POST" && url.pathname === "/send") {
    if (!isAuthorized(req, url)) {
      return sendJson(res, 401, { error: "Unauthorized" });
    }
    if (!isConnected || !sock) {
      return sendJson(res, 503, { error: "WhatsApp non connecté" });
    }

    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }

    const jid = normalizeWhatsAppJid(body?.to);
    const text = typeof body?.text === "string" ? body.text.trim() : "";
    if (!jid || !text) {
      return sendJson(res, 400, { error: "Paramètres 'to' et 'text' requis." });
    }
    if (text.length > 2000) {
      return sendJson(res, 400, { error: "Message trop long (max 2000 caractères)." });
    }

    // Petit espacement anti-rafale pour le prototype
    const elapsed = Date.now() - lastSentAt;
    if (elapsed < 1000) {
      await new Promise((r) => setTimeout(r, 1000 - elapsed));
    }

    try {
      lastSentAt = Date.now();
      const result = await sock.sendMessage(jid, { text });
      return sendJson(res, 200, { ok: true, id: result?.key?.id || null });
    } catch (err) {
      logger.error({ err, jid }, "Erreur envoi message WhatsApp");
      return sendJson(res, 502, { error: "Échec envoi WhatsApp" });
    }
  }

  return sendJson(res, 404, { error: "Not found" });
});

server.listen(PORT, () => {
  logger.info({ port: PORT }, "Jaaymaa WhatsApp Gateway prêt");
  startWhatsApp().catch((err) => logger.error({ err }, "Échec démarrage Baileys"));
});
