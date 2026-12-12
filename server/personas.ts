import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import os from "os";
import { dirname, join, resolve } from "path";
import {
  listAllModes,
  registerCustomPersona,
  removeCustomPersona,
  type CustomPersona,
} from "./prompts/index.js";

export function resolvePersonasPath(): string {
  if (process.env.ALF_PERSONAS_PATH?.trim()) {
    return resolve(process.env.ALF_PERSONAS_PATH.trim());
  }
  const appData =
    process.env.APPDATA || join(os.homedir(), "AppData", "Roaming");
  return resolve(join(appData, "Alf", "data", "personas.json"));
}

function readPersonasFile(): CustomPersona[] {
  const filePath = resolvePersonasPath();
  if (!existsSync(filePath)) return [];
  try {
    const parsed = JSON.parse(readFileSync(filePath, "utf-8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writePersonasFile(items: CustomPersona[]): void {
  const filePath = resolvePersonasPath();
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, JSON.stringify(items, null, 2) + "\n", "utf-8");
}

function slugifyPersonaId(raw: string): string {
  return raw
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
}

/**
 * Recharge les personas personnalisés depuis le disque dans le registre des prompts.
 */
export function loadAndRegisterCustomPersonas(): CustomPersona[] {
  const list = readPersonasFile();
  for (const p of list) {
    if (p && typeof p.id === "string" && typeof p.label === "string") {
      registerCustomPersona(p);
    }
  }
  return list;
}

export function upsertCustomPersona(input: {
  id?: string;
  label: string;
  description?: string;
  systemPrompt: string;
}): CustomPersona {
  const label = String(input.label || "").trim();
  const systemPrompt = String(input.systemPrompt || "").trim();
  if (!label) throw new Error("Le nom du persona est requis.");
  if (!systemPrompt) throw new Error("Les instructions du persona sont requises.");

  const id = (input.id && slugifyPersonaId(input.id)) || `custom-${slugifyPersonaId(label)}`;
  const persona: CustomPersona = {
    id,
    label,
    description: String(input.description || "Persona personnalisé").trim(),
    systemPrompt,
    createdAt: Date.now(),
  };

  const list = readPersonasFile().filter((p) => p.id !== id);
  list.push(persona);
  writePersonasFile(list);
  registerCustomPersona(persona);
  return persona;
}

export function deleteCustomPersona(id: string): boolean {
  const before = readPersonasFile();
  const after = before.filter((p) => p.id !== id);
  if (after.length === before.length) return false;
  writePersonasFile(after);
  removeCustomPersona(id);
  return true;
}

export function getModesWithCustomPersonas() {
  return listAllModes();
}
