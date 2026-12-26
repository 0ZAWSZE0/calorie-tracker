import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { execSync, spawn } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const DEFAULT_REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MANIFEST_REL_PATH = "docs/screenshots/manifest.json";
const WEB_EXPORT_REL_DIR = ".test-dist/screenshots-web";
const STORAGE_KEY = "calorieTrackerData.v1";
const LANG_STORAGE_KEY = "calorieTrackerLanguage.v1";
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MIN_PNG_BYTES = 8192;
const SEMVER_RE = /^\d+\.\d+\.\d+$/;
const TAG_RE = /^v(\d+\.\d+\.\d+)$/;

export const SCREENSHOT_LOCALES = ["en", "zh-CN"];
export const SCREENSHOT_SHOTS = [
  "01-today-light.png",
  "02-today-dark.png",
  "03-quick-log.png",
  "04-food-library.png",
  "05-calendar.png",
  "06-weight-trend.png",
  "07-plan-adaptive.png",
  "08-onboarding.png",
];

export const EXPECTED_SCREENSHOT_PATHS = SCREENSHOT_LOCALES.flatMap((locale) =>
  SCREENSHOT_SHOTS.map((file) => `docs/screenshots/${locale}/${file}`)
);

const UI_HASH_DIRS = ["src/app", "src/components"];
const UI_HASH_FILES = ["src/constants/theme.ts", "src/context/ThemeContext.tsx"];

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".map": "application/json; charset=utf-8",
};

function toPosix(relPath) {
  return relPath.split(path.sep).join("/");
}

function sha256Buffer(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function collectFilesRecursive(absDir, repoRoot, out = []) {
  if (!fs.existsSync(absDir)) return out;
  const entries = fs.readdirSync(absDir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(absDir, entry.name);
    if (entry.isDirectory()) {
      collectFilesRecursive(full, repoRoot, out);
    } else if (entry.isFile()) {
      out.push(toPosix(path.relative(repoRoot, full)));
    }
  }
  return out;
}

export function computeUiHash(repoRoot = DEFAULT_REPO_ROOT) {
  const relFiles = [];
  for (const dir of UI_HASH_DIRS) {
    collectFilesRecursive(path.join(repoRoot, dir), repoRoot, relFiles);
  }
  for (const file of UI_HASH_FILES) {
    if (fs.existsSync(path.join(repoRoot, file))) {
      relFiles.push(toPosix(file));
    }
  }
  relFiles.sort();
  const hash = crypto.createHash("sha256");
  for (const rel of relFiles) {
    hash.update(rel);
    hash.update("\0");
    const normalizedContent = fs
      .readFileSync(path.join(repoRoot, rel), "utf8")
      .replace(/\r\n/g, "\n");
    hash.update(normalizedContent, "utf8");
    hash.update("\0");
  }
  return hash.digest("hex");
}

function readPackageVersion(repoRoot) {
  const pkgPath = path.join(repoRoot, "package.json");
  const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
  return pkg.version;
}

function extractReadmeScreenshotRefs(markdown) {
  const refs = new Set();
  const re = /docs\/screenshots\/[A-Za-z0-9._/-]+\.png/g;
  let match;
  while ((match = re.exec(markdown)) !== null) {
    refs.add(match[0]);
  }
  return [...refs];
}

export function checkScreenshots({
  repoRoot = DEFAULT_REPO_ROOT,
  strictVersion = false,
  targetVersion = null,
} = {}) {
  const errors = [];
  const warnings = [];
  const manifestPath = path.join(repoRoot, MANIFEST_REL_PATH);

  if (!fs.existsSync(manifestPath)) {
    errors.push(`Missing screenshot manifest: ${MANIFEST_REL_PATH}`);
    return { ok: false, errors, warnings, manifest: null };
  }

  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  } catch (err) {
    errors.push(`Invalid JSON in ${MANIFEST_REL_PATH}: ${err instanceof Error ? err.message : String(err)}`);
    return { ok: false, errors, warnings, manifest: null };
  }

  if (!manifest || typeof manifest !== "object") {
    errors.push(`${MANIFEST_REL_PATH} must be a JSON object.`);
    return { ok: false, errors, warnings, manifest: null };
  }

  if (typeof manifest.version !== "string" || !SEMVER_RE.test(manifest.version)) {
    errors.push(`Manifest "version" must be valid SemVer (got ${JSON.stringify(manifest.version)}).`);
  }
  if (typeof manifest.generatedAt !== "string" || !Number.isFinite(Date.parse(manifest.generatedAt))) {
    errors.push(`Manifest "generatedAt" must be a valid ISO timestamp.`);
  }
  if (typeof manifest.uiHash !== "string" || !/^[a-f0-9]{64}$/.test(manifest.uiHash)) {
    errors.push(`Manifest "uiHash" must be a 64-char hex SHA-256 string.`);
  }
  if (!manifest.files || typeof manifest.files !== "object") {
    errors.push(`Manifest "files" must be an object mapping POSIX paths to metadata.`);
  }

  const manifestFiles = manifest.files && typeof manifest.files === "object" ? manifest.files : {};

  for (const relPath of EXPECTED_SCREENSHOT_PATHS) {
    const absPath = path.join(repoRoot, relPath);
    if (!fs.existsSync(absPath)) {
      errors.push(`Missing screenshot file: ${relPath}`);
      continue;
    }
    const buf = fs.readFileSync(absPath);
    if (buf.length < MIN_PNG_BYTES) {
      errors.push(`Screenshot too small (${buf.length} bytes < ${MIN_PNG_BYTES}): ${relPath}`);
    }
    if (buf.length < PNG_MAGIC.length || !buf.subarray(0, PNG_MAGIC.length).equals(PNG_MAGIC)) {
      errors.push(`Invalid PNG header magic bytes: ${relPath}`);
    }
    const meta = manifestFiles[relPath];
    if (!meta || typeof meta !== "object") {
      errors.push(`Screenshot missing from manifest.files: ${relPath}`);
      continue;
    }
    const actualSha = sha256Buffer(buf);
    if (meta.sha256 !== actualSha) {
      errors.push(
        `SHA-256 mismatch for ${relPath} (manifest=${meta.sha256}, actual=${actualSha}). Run npm run screenshots.`
      );
    }
    if (typeof meta.bytes === "number" && meta.bytes !== buf.length) {
      errors.push(`Byte size mismatch for ${relPath} (manifest=${meta.bytes}, actual=${buf.length}).`);
    }
  }

  for (const readmeName of ["README.md", "README.zh-CN.md"]) {
    const readmePath = path.join(repoRoot, readmeName);
    if (!fs.existsSync(readmePath)) {
      errors.push(`Missing ${readmeName}`);
      continue;
    }
    const content = fs.readFileSync(readmePath, "utf8");
    const refs = extractReadmeScreenshotRefs(content);
    if (refs.length === 0) {
      errors.push(`${readmeName} does not reference any docs/screenshots/*.png showcase images.`);
    }
    for (const ref of refs) {
      const absRef = path.join(repoRoot, ref);
      if (!fs.existsSync(absRef)) {
        errors.push(`${readmeName} references missing screenshot: ${ref}`);
      }
      if (!manifestFiles[ref]) {
        errors.push(`${readmeName} references screenshot not tracked in manifest.json: ${ref}`);
      }
    }
  }

  const expectedVersion = targetVersion ?? readPackageVersion(repoRoot);
  if (strictVersion && manifest.version !== expectedVersion) {
    errors.push(
      `Screenshot manifest version (v${manifest.version}) does not match target release version (v${expectedVersion}). Run npm run screenshots before releasing.`
    );
  } else if (manifest.version && manifest.version !== expectedVersion) {
    warnings.push(
      `Screenshot manifest is at v${manifest.version} while package.json is v${expectedVersion}. Refresh with npm run screenshots before tagging a release.`
    );
  }

  const currentUiHash = computeUiHash(repoRoot);
  if (manifest.uiHash && manifest.uiHash !== currentUiHash) {
    warnings.push(
      `UI sources changed since screenshots were last generated (manifest=${manifest.uiHash.slice(0, 8)}, current=${currentUiHash.slice(0, 8)}). Consider running npm run screenshots.`
    );
  }

  return { ok: errors.length === 0, errors, warnings, manifest };
}

function findBrowserExecutable() {
  const envPath = process.env.CHROME_PATH || process.env.PUPPETEER_EXECUTABLE_PATH;
  if (envPath && fs.existsSync(envPath)) return envPath;

  const candidates = [];
  if (process.platform === "win32") {
    candidates.push(
      "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
      "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
      "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
      "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe"
    );
    const localAppData = process.env.LOCALAPPDATA;
    if (localAppData) {
      candidates.push(path.join(localAppData, "Google", "Chrome", "Application", "chrome.exe"));
      const pwDir = path.join(localAppData, "ms-playwright");
      if (fs.existsSync(pwDir)) {
        for (const sub of fs.readdirSync(pwDir)) {
          if (sub.startsWith("chromium-")) {
            candidates.push(path.join(pwDir, sub, "chrome-win", "chrome.exe"));
            candidates.push(path.join(pwDir, sub, "chrome-win64", "chrome.exe"));
          } else if (sub.startsWith("chromium_headless_shell-")) {
            candidates.push(path.join(pwDir, sub, "chrome-win", "headless_shell.exe"));
            candidates.push(path.join(pwDir, sub, "chrome-win64", "headless_shell.exe"));
          }
        }
      }
    }
  } else if (process.platform === "darwin") {
    candidates.push(
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      "/Applications/Chromium.app/Contents/MacOS/Chromium",
      "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"
    );
  } else {
    candidates.push(
      "/usr/bin/google-chrome",
      "/usr/bin/google-chrome-stable",
      "/usr/bin/chromium",
      "/usr/bin/chromium-browser",
      "/snap/bin/chromium"
    );
    const pwDir = path.join(os.homedir(), ".cache", "ms-playwright");
    if (fs.existsSync(pwDir)) {
      for (const sub of fs.readdirSync(pwDir)) {
        if (sub.startsWith("chromium-")) {
          candidates.push(path.join(pwDir, sub, "chrome-linux", "chrome"));
          candidates.push(path.join(pwDir, sub, "chrome-linux64", "chrome"));
        } else if (sub.startsWith("chromium_headless_shell-")) {
          candidates.push(path.join(pwDir, sub, "chrome-linux", "headless_shell"));
          candidates.push(path.join(pwDir, sub, "chrome-linux64", "headless_shell"));
        }
      }
    }
  }

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }

  for (const bin of ["google-chrome", "chromium", "chromium-browser", "chrome", "msedge"]) {
    try {
      const cmd = process.platform === "win32" ? `where ${bin}` : `which ${bin}`;
      const resolved = execSync(cmd, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })
        .split(/\r?\n/)[0]
        ?.trim();
      if (resolved && fs.existsSync(resolved)) return resolved;
    } catch {
      // Ignore lookup miss
    }
  }

  throw new Error(
    "Could not find Chrome, Edge, or Chromium. Set CHROME_PATH to a browser executable."
  );
}

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const rawUrl = req.url || "/";
      const urlPath = decodeURIComponent(rawUrl.split("?")[0]);
      const normalized = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, "");
      let filePath = path.join(rootDir, normalized);

      if (!filePath.startsWith(rootDir)) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
      }

      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        const idx = path.join(filePath, "index.html");
        if (fs.existsSync(idx)) filePath = idx;
      }

      if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
        const spaHtml = path.join(rootDir, normalized.replace(/^\//, "") + ".html");
        if (fs.existsSync(spaHtml) && fs.statSync(spaHtml).isFile()) {
          filePath = spaHtml;
        } else {
          filePath = path.join(rootDir, "index.html");
        }
      }

      try {
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
        fs.createReadStream(filePath).pipe(res);
      } catch (err) {
        res.writeHead(500);
        res.end(String(err));
      }
    });

    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      if (!addr || typeof addr === "string") {
        reject(new Error("Failed to bind HTTP server."));
        return;
      }
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForFile(filePath, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (fs.existsSync(filePath)) {
      const text = fs.readFileSync(filePath, "utf8").trim();
      if (text) return text;
    }
    await sleep(100);
  }
  throw new Error(`Timed out waiting for ${filePath}`);
}

class CdpSession {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.nextId = 1;
    this.pending = new Map();
  }

  async connect() {
    await new Promise((resolve, reject) => {
      const ws = new WebSocket(this.wsUrl);
      this.ws = ws;
      const timer = setTimeout(() => reject(new Error("CDP WebSocket connect timeout")), 15000);
      ws.addEventListener("open", () => {
        clearTimeout(timer);
        resolve();
      });
      ws.addEventListener("error", (ev) => {
        clearTimeout(timer);
        reject(new Error(`CDP WebSocket error: ${ev?.message || "connection failed"}`));
      });
      ws.addEventListener("message", (event) => {
        const msg = JSON.parse(String(event.data));
        if (typeof msg.id === "number" && this.pending.has(msg.id)) {
          const { resolve: res, reject: rej } = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          if (msg.error) {
            rej(new Error(`CDP error (${msg.error.code}): ${msg.error.message}`));
          } else {
            res(msg.result);
          }
        }
      });
    });
  }

  send(method, params = {}, timeoutMs = 20000) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP timeout calling ${method}`));
      }, timeoutMs);
      this.pending.set(id, {
        resolve: (result) => {
          clearTimeout(timer);
          resolve(result);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression, awaitPromise = true) {
    const result = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise,
      returnByValue: true,
    });
    if (result?.exceptionDetails) {
      throw new Error(
        `Page eval exception: ${result.exceptionDetails.text} ${result.exceptionDetails.exception?.description || ""}`
      );
    }
    return result?.result?.value;
  }

  close() {
    try {
      this.ws?.close();
    } catch {
      // ignore close errors
    }
  }
}

async function launchBrowser(executablePath, userDataDir) {
  const args = [
    "--headless=new",
    "--disable-gpu",
    "--disable-dev-shm-usage",
    "--no-first-run",
    "--no-default-browser-check",
    "--hide-scrollbars",
    "--disable-background-networking",
    "--disable-extensions",
    "--disable-sync",
    "--window-size=390,844",
    "--remote-debugging-port=0",
    `--user-data-dir=${userDataDir}`,
    "about:blank",
  ];
  if (process.platform === "linux" && typeof process.getuid === "function" && process.getuid() === 0) {
    args.push("--no-sandbox", "--disable-setuid-sandbox");
  } else if (process.env.CI) {
    args.push("--no-sandbox", "--disable-setuid-sandbox");
  }

  const proc = spawn(executablePath, args, {
    stdio: ["ignore", "ignore", "pipe"],
  });

  const activePortPath = path.join(userDataDir, "DevToolsActivePort");
  let stderrBuf = "";
  proc.stderr?.on("data", (chunk) => {
    stderrBuf += String(chunk);
  });

  let debugPort = null;
  try {
    const content = await waitForFile(activePortPath, 15000);
    debugPort = Number.parseInt(content.split(/\r?\n/)[0], 10);
  } catch {
    const m = /DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//.exec(stderrBuf);
    if (m) debugPort = Number.parseInt(m[1], 10);
  }

  if (!debugPort || !Number.isFinite(debugPort)) {
    proc.kill("SIGKILL");
    throw new Error(`Failed to resolve Chrome debugging port. stderr=${stderrBuf.slice(0, 500)}`);
  }

  const deadline = Date.now() + 10000;
  let targets = null;
  while (Date.now() < deadline) {
    try {
      const resp = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
      if (resp.ok) {
        targets = await resp.json();
        if (Array.isArray(targets) && targets.some((t) => t.type === "page" && t.webSocketDebuggerUrl)) {
          break;
        }
      }
    } catch {
      // retry until ready
    }
    await sleep(150);
  }

  const pageTarget = targets?.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
  if (!pageTarget) {
    proc.kill("SIGKILL");
    throw new Error("Could not find page target in Chrome DevTools.");
  }

  const cdp = new CdpSession(pageTarget.webSocketDebuggerUrl);
  await cdp.connect();
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true,
  });

  return { proc, cdp };
}

function buildSeedState(sampleMod, dateMod, lang, overrides = {}) {
  const now = new Date();
  const todayISO = dateMod.getTodayISO(now);
  const base = sampleMod.buildSampleDataset(todayISO, lang);
  const isZh = lang === "zh-CN";
  const nowMs = now.getTime();
  const fastStartISO = new Date(nowMs - 11.5 * 3600 * 1000).toISOString();

  const state = {
    ...base,
    isSampleData: false,
    clearedByUser: true,
    themeMode: "light",
    lastAdaptiveCheckInDate: todayISO,
    dayModeByDate: {
      ...(base.dayModeByDate || {}),
      [todayISO]: "training",
    },
    fastingState: {
      protocol: "16:8",
      startedAt: fastStartISO,
      completedCount: 6,
      history: [
        {
          id: "shot-fast-1",
          protocol: "16:8",
          startedAt: new Date(nowMs - 36 * 3600 * 1000).toISOString(),
          endedAt: new Date(nowMs - 19.6 * 3600 * 1000).toISOString(),
          durationMin: 984,
          reached: true,
        },
        {
          id: "shot-fast-2",
          protocol: "16:8",
          startedAt: new Date(nowMs - 60 * 3600 * 1000).toISOString(),
          endedAt: new Date(nowMs - 44.5 * 3600 * 1000).toISOString(),
          durationMin: 930,
          reached: false,
        },
      ],
    },
    customFoods: [
      {
        id: "shot-custom-1",
        name: isZh ? "高蛋白燕麦碗" : "Protein Oats Bowl",
        servingLabel: isZh ? "1 碗" : "1 bowl",
        defaultServingG: 260,
        category: "Breakfast",
        per100g: {
          calories: 138,
          proteinG: 11.5,
          carbsG: 16.2,
          fatG: 2.8,
          fiberG: 2.4,
          sodiumMg: 72,
        },
        isRecipe: true,
        servings: 1,
        createdAt: `${todayISO}T07:30:00.000Z`,
      },
    ],
    ...overrides,
  };

  return { state, todayISO };
}

function buildOnboardingSeedState() {
  return {
    goal: 2000,
    entriesByDate: {},
    goalByDate: {},
    weightsByDate: {},
    targetWeightKg: null,
    exerciseByDate: {},
    eatBackExerciseCalories: false,
    savedMeals: [],
    customFoods: [],
    measurementsByDate: {},
    dayModeByDate: {},
    waterMlByDate: {},
    waterGoalMl: 2000,
    fastingState: {
      protocol: "16:8",
      startedAt: null,
      completedCount: 0,
    },
    favoriteFoods: [],
    profile: null,
    plannedGoalType: "",
    unitSystem: "metric",
    themeMode: "light",
    lastAdaptiveCheckInDate: null,
    hasCompletedOnboarding: false,
    isSampleData: false,
    clearedByUser: true,
  };
}

async function waitForText(cdp, text, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  const serialized = JSON.stringify(text);
  while (Date.now() < deadline) {
    const found = await cdp.evaluate(
      `document.body && document.body.innerText.includes(${serialized})`,
      false
    );
    if (found) return;
    await sleep(150);
  }
  const snippet = await cdp.evaluate(
    `(document.body?.innerText || "").slice(0, 400)`,
    false
  );
  throw new Error(`Timed out waiting for text ${serialized}. Page snippet: ${JSON.stringify(snippet)}`);
}

async function clickButtonByText(cdp, label) {
  const serialized = JSON.stringify(label);
  const clicked = await cdp.evaluate(
    `(() => {
      const target = ${serialized};
      const buttons = Array.from(document.querySelectorAll('[role="button"], button, a'));
      const exact = buttons.find((el) => (el.innerText || el.textContent || "").trim() === target);
      const match = exact || buttons.find((el) => (el.innerText || el.textContent || "").includes(target));
      if (!match) return false;
      match.click();
      return true;
    })()`,
    false
  );
  if (!clicked) {
    throw new Error(`Could not find clickable button with text ${serialized}`);
  }
}

async function setReactInputByPlaceholder(cdp, placeholderSubstring, value) {
  const phJson = JSON.stringify(placeholderSubstring);
  const valJson = JSON.stringify(value);
  const ok = await cdp.evaluate(
    `(() => {
      const sub = ${phJson};
      const inputs = Array.from(document.querySelectorAll('input, textarea'));
      const el = inputs.find((inp) => (inp.placeholder || "").includes(sub) || (inp.getAttribute("aria-label") || "").includes(sub));
      if (!el) return false;
      el.focus();
      const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, "value").set;
      setter.call(el, ${valJson});
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    })()`,
    false
  );
  if (!ok) {
    throw new Error(`Could not find input matching placeholder/aria-label ${phJson}`);
  }
}

async function navigateAndWait(cdp, url, colorScheme, seedState, lang, expectText) {
  await cdp.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-color-scheme", value: colorScheme }],
  });

  // Prime origin localStorage safely
  const currentOrigin = await cdp.evaluate("location.origin", false);
  const targetOrigin = new URL(url).origin;
  if (currentOrigin !== targetOrigin) {
    await cdp.send("Page.navigate", { url: `${targetOrigin}/` });
    await sleep(400);
  }

  const seedJson = JSON.stringify(JSON.stringify(seedState));
  const langJson = JSON.stringify(lang);
  await cdp.evaluate(
    `(() => {
      localStorage.clear();
      localStorage.setItem(${JSON.stringify(STORAGE_KEY)}, ${seedJson});
      localStorage.setItem(${JSON.stringify(LANG_STORAGE_KEY)}, ${langJson});
    })()`,
    false
  );

  await cdp.send("Page.navigate", { url });
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    const ready = await cdp.evaluate("document.readyState === 'complete'", false);
    if (ready) break;
    await sleep(100);
  }

  await cdp.evaluate("document.fonts.ready.then(() => true)", true);
  if (expectText) {
    await waitForText(cdp, expectText, 15000);
  }
  await cdp.evaluate(
    "new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 450))))",
    true
  );
}

async function capturePng(cdp, outPath) {
  const result = await cdp.send("Page.captureScreenshot", {
    format: "png",
    fromSurface: true,
    captureBeyondViewport: false,
  });
  const buf = Buffer.from(result.data, "base64");
  if (buf.length < MIN_PNG_BYTES || !buf.subarray(0, PNG_MAGIC.length).equals(PNG_MAGIC)) {
    throw new Error(`Captured screenshot invalid or too small for ${outPath} (${buf.length} bytes)`);
  }
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, buf);
  return { bytes: buf.length, sha256: sha256Buffer(buf) };
}

async function runGenerate() {
  const repoRoot = DEFAULT_REPO_ROOT;
  const version = readPackageVersion(repoRoot);
  const webDir = path.join(repoRoot, WEB_EXPORT_REL_DIR);

  console.log("[screenshots] Compiling TypeScript helpers...");
  execSync("npx tsc -p tsconfig.test.json", { cwd: repoRoot, stdio: "inherit" });

  console.log("[screenshots] Exporting production Expo Web bundle...");
  execSync(`npx expo export --platform web --output-dir ${WEB_EXPORT_REL_DIR} --clear`, {
    cwd: repoRoot,
    stdio: "inherit",
  });

  const require = createRequire(import.meta.url);
  const sampleMod = require(path.join(repoRoot, ".test-dist/src/lib/sampleData.js"));
  const dateMod = require(path.join(repoRoot, ".test-dist/src/lib/date.js"));

  const tmpUserDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "calorie-tracker-shots-"));
  let server = null;
  let browserProc = null;
  let cdp = null;

  const files = {};

  try {
    const started = await startStaticServer(webDir);
    server = started.server;
    const baseUrl = started.url;
    const executablePath = findBrowserExecutable();
    console.log(`[screenshots] Using browser: ${executablePath}`);
    console.log(`[screenshots] Serving ${WEB_EXPORT_REL_DIR} at ${baseUrl}`);

    const launched = await launchBrowser(executablePath, tmpUserDataDir);
    browserProc = launched.proc;
    cdp = launched.cdp;

    for (const lang of SCREENSHOT_LOCALES) {
      const isZh = lang === "zh-CN";
      const { state: lightState, todayISO } = buildSeedState(sampleMod, dateMod, lang);
      const darkState = {
        ...lightState,
        themeMode: "dark",
        lastAdaptiveCheckInDate: null,
        goal: 2350,
        goalByDate: {
          ...lightState.goalByDate,
          [todayISO]: 2350,
        },
      };
      const onboardingState = buildOnboardingSeedState();

      const labels = isZh
        ? {
            todayReady: "今日",
            logMealBtn: "记一餐",
            foodLibraryBtn: "常见食物库",
            quickParsePlaceholder: "快速解析",
            quickParseQuery: "200g 米饭、2 鸡蛋",
            calendarReady: "达标",
            weightReady: "趋势",
            planReady: "自适应",
            onboardingReady: "每日热量记录",
          }
        : {
            todayReady: "Today",
            logMealBtn: "Log Meal",
            foodLibraryBtn: "Food Library",
            quickParsePlaceholder: "Quick parse",
            quickParseQuery: "200g rice, 2 egg",
            calendarReady: "Logged",
            weightReady: "Trend",
            planReady: "Adaptive",
            onboardingReady: "Daily Calorie Tracker",
          };

      const record = async (shotFile) => {
        const relPath = `docs/screenshots/${lang}/${shotFile}`;
        const absPath = path.join(repoRoot, relPath);
        const meta = await capturePng(cdp, absPath);
        files[relPath] = meta;
        console.log(`[screenshots] Captured ${relPath} (${Math.round(meta.bytes / 1024)} KB)`);
      };

      // 01: Today (Light)
      await navigateAndWait(cdp, `${baseUrl}/`, "light", lightState, lang, labels.todayReady);
      await record("01-today-light.png");

      // 02: Today (Dark + Adaptive Check-In Banner)
      await navigateAndWait(cdp, `${baseUrl}/`, "dark", darkState, lang, labels.todayReady);
      await record("02-today-dark.png");

      // 03: Quick-Parse Batch Log Sheet
      await navigateAndWait(cdp, `${baseUrl}/`, "light", lightState, lang, labels.logMealBtn);
      await clickButtonByText(cdp, labels.logMealBtn);
      await waitForText(cdp, labels.quickParsePlaceholder, 10000).catch(() => {});
      await sleep(300);
      await setReactInputByPlaceholder(cdp, labels.quickParsePlaceholder, labels.quickParseQuery);
      await sleep(450);
      await record("03-quick-log.png");

      // 04: Food Library Modal (GI + Protein Density)
      await navigateAndWait(cdp, `${baseUrl}/`, "light", lightState, lang, labels.foodLibraryBtn);
      await clickButtonByText(cdp, labels.foodLibraryBtn);
      await sleep(600);
      await record("04-food-library.png");

      // 05: Calendar
      await navigateAndWait(cdp, `${baseUrl}/calendar`, "light", lightState, lang, labels.calendarReady);
      await record("05-calendar.png");

      // 06: Weight Trend
      await navigateAndWait(cdp, `${baseUrl}/weight`, "light", lightState, lang, labels.weightReady);
      await record("06-weight-trend.png");

      // 07: Plan & Adaptive TDEE
      await navigateAndWait(cdp, `${baseUrl}/plan`, "light", lightState, lang, labels.planReady);
      await record("07-plan-adaptive.png");

      // 08: Onboarding Wizard
      await navigateAndWait(cdp, `${baseUrl}/onboarding`, "light", onboardingState, lang, labels.onboardingReady);
      await record("08-onboarding.png");
    }

    const uiHash = computeUiHash(repoRoot);
    const sortedFiles = {};
    for (const key of Object.keys(files).sort()) {
      sortedFiles[key] = files[key];
    }

    const manifest = {
      version,
      generatedAt: new Date().toISOString(),
      viewport: { width: 390, height: 844, deviceScaleFactor: 2 },
      uiHash,
      files: sortedFiles,
    };

    const manifestPath = path.join(repoRoot, MANIFEST_REL_PATH);
    fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
    console.log(`[screenshots] Wrote ${MANIFEST_REL_PATH} (v${version}, ${Object.keys(sortedFiles).length} files)`);
  } finally {
    try {
      cdp?.close();
    } catch {
      // ignore
    }
    try {
      if (browserProc && !browserProc.killed) {
        browserProc.kill("SIGTERM");
        await sleep(300);
        if (!browserProc.killed) browserProc.kill("SIGKILL");
      }
    } catch {
      // ignore
    }
    try {
      server?.close();
    } catch {
      // ignore
    }
    try {
      fs.rmSync(tmpUserDataDir, { recursive: true, force: true });
    } catch {
      // ignore temp cleanup failure on Windows
    }
  }
}

function parseCliCheckArgs(args) {
  let strictVersion = args.includes("--strict-version");
  let targetVersion = null;
  const tagIdx = args.indexOf("--tag");
  if (tagIdx !== -1) {
    const raw = args[tagIdx + 1];
    if (!raw) throw new Error("Missing value after --tag (expected vMAJOR.MINOR.PATCH).");
    const m = TAG_RE.exec(raw.trim());
    if (!m) throw new Error(`Invalid release tag "${raw}". Expected vMAJOR.MINOR.PATCH.`);
    targetVersion = m[1];
    strictVersion = true;
  }
  return { strictVersion, targetVersion };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const [command, ...rest] = process.argv.slice(2);
  (async () => {
    if (command === "generate") {
      await runGenerate();
    } else if (command === "check") {
      const opts = parseCliCheckArgs(rest);
      const result = checkScreenshots(opts);
      for (const warn of result.warnings) {
        console.warn(`[screenshots:warn] ${warn}`);
      }
      if (!result.ok) {
        console.error("Screenshot check failed:\n- " + result.errors.join("\n- "));
        process.exit(1);
      }
      const modeLabel = opts.strictVersion
        ? `strict v${opts.targetVersion ?? readPackageVersion(DEFAULT_REPO_ROOT)}`
        : `v${result.manifest.version}`;
      console.log(
        `Screenshot check passed: ${EXPECTED_SCREENSHOT_PATHS.length} images verified (${modeLabel})`
      );
    } else {
      throw new Error(
        "Usage: node scripts/screenshots.mjs <generate | check [--strict-version] [--tag vX.Y.Z]>"
      );
    }
  })().catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
