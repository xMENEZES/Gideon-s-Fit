// Ambiente dos testes de segurança (gb-revisor). SÓ homologação: o arquivo de variáveis é lido do
// .env.local da raiz do repositório (ou de GB_ENV_FILE) e o teste aborta se a URL do Supabase não for a de testes.
// Nunca imprime valores de chaves.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ACCOUNTS_FILE = path.join(HERE, ".contas-teste.local.json");
export const APP = process.env.GB_APP_URL ?? "http://localhost:3010";
// Padrão: o .env.local da raiz do repositório (o mesmo que o app local usa).
const ENV_FILE = process.env.GB_ENV_FILE ?? path.join(HERE, "..", "..", ".env.local");
const HOMOLOG_REF_PREFIX = "aitkf"; // projeto de homologação; produção usa outro ref

function load() {
  const env = {};
  for (const line of fs.readFileSync(ENV_FILE, "utf8").split(/\r?\n/)) {
    if (!line || line.startsWith("#") || !line.includes("=")) continue;
    const i = line.indexOf("=");
    env[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^"|"$/g, "");
  }
  return env;
}

export const env = load();
export const SUPABASE_URL = env.NEXT_PUBLIC_SUPABASE_URL;
export const ANON_KEY = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const SERVICE_KEY = env.SUPABASE_SERVICE_ROLE_KEY;

const host = new URL(SUPABASE_URL).hostname;
if (!host.startsWith(HOMOLOG_REF_PREFIX) || !host.endsWith(".supabase.co")) {
  throw new Error("ABORTADO: o Supabase configurado não é o de homologação.");
}
const appHost = new URL(APP).hostname;
if (!["localhost", "127.0.0.1", "[::1]"].includes(appHost)) {
  throw new Error("ABORTADO: o app alvo não é local.");
}

export const PROJECT_REF = host.split(".")[0];
export const COOKIE_NAME = `sb-${PROJECT_REF}-auth-token`;

export function readAccounts() {
  return JSON.parse(fs.readFileSync(ACCOUNTS_FILE, "utf8"));
}
