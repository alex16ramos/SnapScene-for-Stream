import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const ROOT = process.cwd();
const NEXT_BIN = path.resolve(ROOT, "node_modules", "next", "dist", "bin", "next");
const WATCH_TARGETS = ["src", "next.config.mjs", "tailwind.config.ts", "public"];
const IGNORED_PARTS = [".next", "node_modules", ".git", "tsconfig.tsbuildinfo"];
const DEBOUNCE_MS = 600;

const startArgs = process.argv.slice(2);

let serverProc = null;
let buildProc = null;
let isBuilding = false;
let pendingRebuild = false;
let isShuttingDown = false;
let debounceTimer = null;
let lastChangedFile = "";
const watchers = [];

function shouldIgnore(filename) {
  if (!filename) return false;
  const normalized = filename.replace(/\\/g, "/");
  return IGNORED_PARTS.some((part) => normalized.includes(part));
}

function killProcessTree(proc) {
  return new Promise((resolve) => {
    if (!proc || proc.exitCode !== null || proc.killed) {
      resolve();
      return;
    }

    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(fallbackTimer);
      resolve();
    };

    proc.once("exit", finish);

    const fallbackTimer = setTimeout(() => {
      try {
        proc.kill("SIGKILL");
      } catch {
        // Ignore if already exited
      }
      finish();
    }, 3000);

    if (process.platform === "win32" && proc.pid) {
      const killer = spawn("taskkill", ["/PID", String(proc.pid), "/T", "/F"], {
        stdio: "ignore",
      });
      killer.once("error", () => {
        try {
          proc.kill("SIGTERM");
        } catch {
          finish();
        }
      });
      killer.once("exit", finish);
    } else {
      try {
        proc.kill("SIGTERM");
      } catch {
        finish();
      }
    }
  });
}

async function stopServer() {
  if (!serverProc) return;
  const proc = serverProc;
  serverProc = null;
  console.log("\n[watch-start] Deteniendo servidor anterior...");
  await killProcessTree(proc);
}

function startServer() {
  if (isShuttingDown) return;
  console.log("[watch-start] Iniciando servidor (next start)...");
  const proc = spawn(process.execPath, [NEXT_BIN, "start", ...startArgs], {
    cwd: ROOT,
    stdio: "inherit",
    env: process.env,
  });
  serverProc = proc;

  proc.once("exit", (code, signal) => {
    if (serverProc === proc) {
      serverProc = null;
    }
    if (!isShuttingDown && !isBuilding && code !== 0 && signal === null) {
      console.error(`[watch-start] El servidor se cerró con código ${code}. Esperando cambios...`);
    }
  });
}

function runNextBuild() {
  return new Promise((resolve) => {
    console.log("[watch-start] Compilando cambios (next build)...");
    const proc = spawn(process.execPath, [NEXT_BIN, "build"], {
      cwd: ROOT,
      stdio: "inherit",
      env: process.env,
    });
    buildProc = proc;

    proc.once("exit", (code) => {
      if (buildProc === proc) {
        buildProc = null;
      }
      resolve(code === 0);
    });

    proc.once("error", (err) => {
      if (buildProc === proc) {
        buildProc = null;
      }
      console.error("[watch-start] No se pudo ejecutar next build:", err.message);
      resolve(false);
    });
  });
}

async function runBuildAndStart(reason) {
  if (isShuttingDown) return;

  if (isBuilding) {
    pendingRebuild = true;
    lastChangedFile = reason;
    return;
  }

  isBuilding = true;
  console.log(`\n[watch-start] ${reason}`);

  await stopServer();
  const ok = await runNextBuild();
  isBuilding = false;

  if (isShuttingDown) return;

  if (pendingRebuild) {
    const nextReason = lastChangedFile
      ? `Nuevos cambios detectados (${lastChangedFile}). Recompilando...`
      : "Nuevos cambios detectados. Recompilando...";
    pendingRebuild = false;
    lastChangedFile = "";
    runBuildAndStart(nextReason);
    return;
  }

  if (ok) {
    startServer();
  } else {
    console.error(
      "[watch-start] La compilación falló. Corrige el error y guarda para reintentar automáticamente."
    );
  }
}

function scheduleRebuild(target, filename) {
  const rel = filename ? path.join(target, filename) : target;
  if (shouldIgnore(rel)) return;

  lastChangedFile = rel;
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    const reason = `Cambio detectado en ${lastChangedFile}. Reiniciando...`;
    lastChangedFile = "";
    runBuildAndStart(reason);
  }, DEBOUNCE_MS);
}

function setupWatchers() {
  for (const target of WATCH_TARGETS) {
    const fullPath = path.resolve(ROOT, target);
    if (!fs.existsSync(fullPath)) continue;

    try {
      const stat = fs.statSync(fullPath);
      const options = stat.isDirectory() ? { recursive: true } : {};
      const watcher = fs.watch(fullPath, options, (_eventType, filename) => {
        if (stat.isDirectory()) {
          scheduleRebuild(target, filename ? String(filename) : "");
        } else {
          scheduleRebuild(target, "");
        }
      });
      watcher.on("error", (err) => {
        console.error(`[watch-start] Error observando ${target}:`, err.message);
      });
      watchers.push(watcher);
    } catch (err) {
      console.error(`[watch-start] No se pudo observar ${target}:`, err.message);
    }
  }
}

async function shutdown() {
  if (isShuttingDown) return;
  isShuttingDown = true;

  if (debounceTimer) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }

  for (const watcher of watchers) {
    try {
      watcher.close();
    } catch {
      // Ignore
    }
  }

  console.log("\n[watch-start] Cerrando watcher y procesos activos...");
  await Promise.all([killProcessTree(buildProc), killProcessTree(serverProc)]);
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

if (!fs.existsSync(NEXT_BIN)) {
  console.error("[watch-start] No se encontró node_modules/next/dist/bin/next.");
  process.exit(1);
}

setupWatchers();
runBuildAndStart("Inicio automático con vigilancia de cambios...");
