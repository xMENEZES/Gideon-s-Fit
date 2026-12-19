// Navegador real (Chrome headless) para as telas que só rodam no cliente. Toda resolução de nome
// fora do localhost e do Supabase de homologação é forçada a falhar: nenhum host externo é contatado.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PROJECT_REF } from "./_env.mjs";

const CHROME = process.env.GB_CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";

export async function openInChrome(url, { budgetMs = 15000 } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gbrev-chrome-"));
  const netlog = path.join(dir, "netlog.json");
  const args = [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    `--user-data-dir=${path.join(dir, "profile")}`,
    `--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1, EXCLUDE ${PROJECT_REF}.supabase.co`,
    `--log-net-log=${netlog}`,
    `--virtual-time-budget=${budgetMs}`,
    "--dump-dom",
    url,
  ];
  const dom = await new Promise((resolve, reject) => {
    const p = spawn(CHROME, args, { stdio: ["ignore", "pipe", "ignore"] });
    let out = "";
    p.stdout.on("data", (d) => (out += d));
    const t = setTimeout(() => p.kill(), budgetMs + 30000);
    p.on("close", () => { clearTimeout(t); resolve(out); });
    p.on("error", reject);
  });
  const log = fs.existsSync(netlog) ? fs.readFileSync(netlog, "utf8") : "";
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  return { dom, netlog: log };
}
