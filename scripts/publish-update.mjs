#!/usr/bin/env node
/**
 * Publishes a signed Alf NSIS update + latest.json to Cloudflare R2 (bucket: alf-releases).
 * Usage:
 *   node scripts/publish-update.mjs --notes "Nouveautés de cette version"
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const TAURI_CONF = JSON.parse(fs.readFileSync(path.join(ROOT, "src-tauri", "tauri.conf.json"), "utf-8"));
const VERSION = TAURI_CONF.version;
const NSIS_DIR = path.join(ROOT, "src-tauri", "target", "release", "bundle", "nsis");
const ENV_PATH =
  process.env.TFM_ENV_PATH?.trim() ||
  "D:\\Documents\\2026 - Web\\2026.09_DEV_GEMINI\\mcp-servers\\.env";

const BUCKET = "alf-releases";
const PUBLIC_BASE = "https://pub-628528c6315b4a0c8f80c07b99393618.r2.dev";

function parseNotes() {
  const idx = process.argv.indexOf("--notes");
  if (idx !== -1 && process.argv[idx + 1]) return process.argv[idx + 1];
  return `Mise à jour Alf ${VERSION}`;
}

function parseEnvFile(filePath) {
  const out = {};
  const raw = fs.readFileSync(filePath, "utf-8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const k = trimmed.slice(0, eq).trim();
    let v = trimmed.slice(eq + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    out[k] = v;
  }
  return out;
}

function hmac(key, data) {
  return crypto.createHmac("sha256", key).update(data, "utf8").digest();
}

function sha256Hex(data) {
  return crypto.createHash("sha256").update(data).digest("hex");
}

function encodeRfc3986(str) {
  return encodeURIComponent(str).replace(/[!'()*]/g, (c) =>
    `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

async function putToR2(env, key, body, contentType) {
  const endpointUrl = new URL(env.R2_ENDPOINT);
  const host = endpointUrl.host;
  const encodedKey = key.split("/").map(encodeRfc3986).join("/");
  const basePath = endpointUrl.pathname.replace(/\/+$/, "");
  const canonicalUri = `${basePath}/${encodeRfc3986(BUCKET)}/${encodedKey}`;

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(body);

  const canonicalHeaders =
    `content-type:${contentType}\n` +
    `host:${host}\n` +
    `x-amz-content-sha256:${payloadHash}\n` +
    `x-amz-date:${amzDate}\n`;
  const signedHeaders = "content-type;host;x-amz-content-sha256;x-amz-date";

  const canonicalRequest = ["PUT", canonicalUri, "", canonicalHeaders, signedHeaders, payloadHash].join("\n");
  const scope = `${dateStamp}/auto/s3/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256Hex(canonicalRequest)].join("\n");

  const kDate = hmac(`AWS4${env.R2_SECRET_ACCESS_KEY}`, dateStamp);
  const kRegion = hmac(kDate, "auto");
  const kService = hmac(kRegion, "s3");
  const kSigning = hmac(kService, "aws4_request");
  const sig = crypto.createHmac("sha256", kSigning).update(stringToSign, "utf8").digest("hex");

  const auth = `AWS4-HMAC-SHA256 Credential=${env.R2_ACCESS_KEY_ID}/${scope}, SignedHeaders=${signedHeaders}, Signature=${sig}`;
  const res = await fetch(`${endpointUrl.origin}${canonicalUri}`, {
    method: "PUT",
    headers: {
      "Content-Type": contentType,
      "x-amz-content-sha256": payloadHash,
      "x-amz-date": amzDate,
      Authorization: auth,
    },
    body: new Uint8Array(body),
  });

  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`R2 PUT ${key} failed (${res.status}): ${txt.slice(0, 200)}`);
  }
  return `${PUBLIC_BASE}/${encodedKey}`;
}

async function main() {
  const env = parseEnvFile(ENV_PATH);
  if (!env.R2_ENDPOINT || !env.R2_ACCESS_KEY_ID || !env.R2_SECRET_ACCESS_KEY) {
    throw new Error("R2 credentials missing in mcp-servers/.env");
  }

  const exeName = `Alf_${VERSION}_x64-setup.exe`;
  const exePath = path.join(NSIS_DIR, exeName);
  const sigPath = `${exePath}.sig`;

  if (!fs.existsSync(exePath)) throw new Error(`Missing installer: ${exePath}`);
  if (!fs.existsSync(sigPath)) throw new Error(`Missing signature: ${sigPath} (build with TAURI_SIGNING_PRIVATE_KEY_PATH set)`);

  const signature = fs.readFileSync(sigPath, "utf-8").trim();
  const exeBuf = fs.readFileSync(exePath);
  const key = `releases/${exeName}`;
  console.log(`Uploading ${exeName} (${(exeBuf.length / 1024 / 1024).toFixed(2)} MB)...`);
  const exeUrl = await putToR2(env, key, exeBuf, "application/octet-stream");

  const manifest = {
    version: VERSION,
    notes: parseNotes(),
    pub_date: new Date().toISOString(),
    platforms: {
      "windows-x86_64": {
        signature,
        url: exeUrl,
      },
    },
  };

  console.log("Uploading latest.json...");
  const manifestUrl = await putToR2(
    env,
    "latest.json",
    Buffer.from(JSON.stringify(manifest, null, 2) + "\n", "utf-8"),
    "application/json"
  );

  console.log(`OK! Update published:\n  Manifest : ${manifestUrl}\n  Installer: ${exeUrl}`);
}

main().catch((err) => {
  console.error("[ERREUR]", err.message);
  process.exit(1);
});
