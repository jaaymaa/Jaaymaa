import http from "node:http";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import pino from "pino";
import QRCode from "qrcode";
import qrcodeTerminal from "qrcode-terminal";
import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestWaWebVersion,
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
let isStarting = false;

function isSocketReady() {
  return Boolean(isConnected && sock?.user);
}

function scheduleReconnect(delayMs) {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
  }
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    startWhatsApp().catch((err) => {
      logger.error({ err }, "Erreur de reconnexion Baileys");
      scheduleReconnect(5000);
    });
  }, delayMs);
}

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
  if (isStarting) return;
  isStarting = true;

  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  try {
    if (sock) {
      const previousSock = sock;
      sock = null;
      isConnected = false;
      try {
        previousSock.ev.removeAllListeners();
        previousSock.end(undefined);
      } catch {
        // Ignore cleanup errors on previous socket
      }
    }

    const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
    const { version, isLatest, error: versionError } = await fetchLatestWaWebVersion();
    logger.info(
      {
        version,
        isLatest,
        ...(versionError ? { fallbackReason: String(versionError?.message || versionError) } : {}),
      },
      "Version WhatsApp Web sélectionnée"
    );

    const currentSock = makeWASocket({
      version,
      auth: state,
      logger: pino({ level: process.env.BAILEYS_LOG_LEVEL || "warn" }),
      browser: Browsers.ubuntu("Chrome"),
      defaultQueryTimeoutMs: 60000,
      syncFullHistory: false,
    });
    sock = currentSock;

    currentSock.ev.on("creds.update", () => {
      if (sock !== currentSock) return;
      saveCreds().catch((err) => logger.error({ err }, "Erreur sauvegarde credentials Baileys"));
    });

    currentSock.ev.on("connection.update", async (update) => {
      if (sock !== currentSock) return;
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        latestQr = qr;
        isConnected = false;
        logger.info("Nouveau QR code généré. Scanne-le dans WhatsApp > Appareils connectés.");
        qrcodeTerminal.generate(qr, { small: true });

        if (PAIRING_PHONE && !state.creds.registered && !pairingRequested) {
          pairingRequested = true;
          try {
            const code = await currentSock.requestPairingCode(PAIRING_PHONE);
            logger.info({ code }, "Code de jumelage WhatsApp (Pairing Code) à saisir sur le téléphone");
          } catch (err) {
            pairingRequested = false;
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
          scheduleReconnect(2000);
          return;
        }

        const delayMs = statusCode === DisconnectReason.restartRequired ? 1000 : 4000;
        logger.warn({ statusCode, delayMs }, "Connexion WhatsApp fermée, reconnexion planifiée...");
        scheduleReconnect(delayMs);
      }
    });
  } finally {
    isStarting = false;
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

  if (req.method === "GET" && url.pathname === "/health") {
    return sendJson(res, 200, { ok: true, connected: isSocketReady() });
  }

  if (req.method === "GET" && url.pathname === "/qr") {
    if (!isAuthorized(req, url)) {
      return sendJson(res, 401, { error: "Unauthorized" });
    }
    const connected = isSocketReady();
    if (url.searchParams.get("format") === "html") {
      res.setHeader("Referrer-Policy", "no-referrer");
      if (connected) {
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
      connected,
      hasQr: Boolean(latestQr),
      qr: latestQr,
    });
  }

  if (req.method === "POST" && url.pathname === "/send") {
    if (!isAuthorized(req, url)) {
      return sendJson(res, 401, { error: "Unauthorized" });
    }
    if (!isSocketReady()) {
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

    const activeSock = sock;
    if (!isSocketReady() || !activeSock) {
      return sendJson(res, 503, { error: "WhatsApp non connecté" });
    }

    try {
      lastSentAt = Date.now();
      const result = await activeSock.sendMessage(jid, { text });
      return sendJson(res, 200, { ok: true, id: result?.key?.id || null });
    } catch (err) {
      const statusCode = err?.output?.statusCode ?? null;
      const dataCode = typeof err?.data === "number" ? err.data : null;
      const detail = String(err?.message || "Erreur inconnue").slice(0, 200);
      logger.error({ err, jid, statusCode, dataCode, detail }, "Erreur envoi message WhatsApp");
      return sendJson(res, 502, {
        error: "Échec envoi WhatsApp",
        code: dataCode ?? statusCode,
        detail,
      });
    }
  }

  return sendJson(res, 404, { error: "Not found" });
});

server.listen(PORT, () => {
  logger.info({ port: PORT }, "Jaaymaa WhatsApp Gateway prêt");
  startWhatsApp().catch((err) => {
    logger.error({ err }, "Échec démarrage Baileys");
    scheduleReconnect(5000);
  });
});
