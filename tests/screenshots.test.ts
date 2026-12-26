import assert from "node:assert/strict";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const repoRoot = path.resolve(__dirname, "..", "..");
const screenshotsScript = path.join(repoRoot, "scripts", "screenshots.mjs");
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const LOCALES = ["en", "zh-CN"] as const;
const SHOTS = [
  "01-today-light.png",
  "02-today-dark.png",
  "03-quick-log.png",
  "04-food-library.png",
  "05-calendar.png",
  "06-weight-trend.png",
  "07-plan-adaptive.png",
  "08-onboarding.png",
] as const;

function runCheck(cwd: string, args: string[] = []) {
  return spawnSync(process.execPath, [screenshotsScript, "check", ...args], {
    cwd,
    encoding: "utf8",
  });
}

function makeFakePng(size = 9000): Buffer {
  const buf = Buffer.alloc(size, 0x42);
  PNG_MAGIC.copy(buf, 0);
  return buf;
}

function sha256(buf: Buffer): string {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function withFixtureRepo(fn: (dir: string) => void) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "calorie-tracker-shots-test-"));
  try {
    fs.writeFileSync(
      path.join(dir, "package.json"),
      JSON.stringify({ name: "fixture", version: "1.2.0" }, null, 2),
      "utf8"
    );
    const files: Record<string, { bytes: number; sha256: string }> = {};
    for (const locale of LOCALES) {
      const localeDir = path.join(dir, "docs", "screenshots", locale);
      fs.mkdirSync(localeDir, { recursive: true });
      for (const shot of SHOTS) {
        const buf = makeFakePng(9000 + shot.length);
        const rel = `docs/screenshots/${locale}/${shot}`;
        fs.writeFileSync(path.join(dir, rel), buf);
        files[rel] = { bytes: buf.length, sha256: sha256(buf) };
      }
    }
    fs.writeFileSync(
      path.join(dir, "docs", "screenshots", "manifest.json"),
      JSON.stringify(
        {
          version: "1.2.0",
          generatedAt: "2026-12-26T00:00:00.000Z",
          viewport: { width: 390, height: 844, deviceScaleFactor: 2 },
          uiHash: "a".repeat(64),
          files,
        },
        null,
        2
      ),
      "utf8"
    );
    const enRefs = SHOTS.map((s) => `<img src="docs/screenshots/en/${s}" />`).join("\n");
    const zhRefs = SHOTS.map((s) => `<img src="docs/screenshots/zh-CN/${s}" />`).join("\n");
    fs.writeFileSync(path.join(dir, "README.md"), `# App\n${enRefs}\n`, "utf8");
    fs.writeFileSync(path.join(dir, "README.zh-CN.md"), `# 应用\n${zhRefs}\n`, "utf8");
    fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("repo docs/screenshots passes strict version check", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, "package.json"), "utf8"));
  const res = runCheck(repoRoot, ["--strict-version", "--tag", `v${pkg.version}`]);
  assert.equal(res.status, 0, res.stderr || res.stdout);
});

test("screenshots check fails when manifest.json is missing", () => {
  withFixtureRepo((dir) => {
    fs.rmSync(path.join(dir, "docs", "screenshots", "manifest.json"));
    const mod = require(screenshotsScript) as {
      checkScreenshots: (opts: { repoRoot: string }) => { ok: boolean; errors: string[] };
    };
    const result = mod.checkScreenshots({ repoRoot: dir });
    assert.equal(result.ok, false);
    assert.ok(result.errors.some((e) => e.includes("Missing screenshot manifest")));
  });
});

test("screenshots check fails on corrupt non-PNG file or SHA mismatch", () => {
  withFixtureRepo((dir) => {
    const target = path.join(dir, "docs", "screenshots", "en", "01-today-light.png");
    fs.writeFileSync(target, Buffer.alloc(1024, 0x00));
    const mod = require(screenshotsScript) as {
      checkScreenshots: (opts: { repoRoot: string }) => { ok: boolean; errors: string[] };
    };
    const result = mod.checkScreenshots({ repoRoot: dir });
    assert.equal(result.ok, false);
    assert.ok(result.errors.some((e) => e.includes("PNG header")));
    assert.ok(result.errors.some((e) => e.includes("SHA-256 mismatch")));
  });
});

test("screenshots check fails on broken README screenshot link", () => {
  withFixtureRepo((dir) => {
    fs.appendFileSync(
      path.join(dir, "README.md"),
      `\n<img src="docs/screenshots/en/99-missing.png" />\n`,
      "utf8"
    );
    const mod = require(screenshotsScript) as {
      checkScreenshots: (opts: { repoRoot: string }) => { ok: boolean; errors: string[] };
    };
    const result = mod.checkScreenshots({ repoRoot: dir });
    assert.equal(result.ok, false);
    assert.ok(result.errors.some((e) => e.includes("99-missing.png")));
  });
});

test("screenshots check enforces strict version parity for releases", () => {
  withFixtureRepo((dir) => {
    const mod = require(screenshotsScript) as {
      checkScreenshots: (opts: {
        repoRoot: string;
        strictVersion?: boolean;
        targetVersion?: string;
      }) => { ok: boolean; errors: string[]; warnings: string[] };
    };
    const nonStrict = mod.checkScreenshots({
      repoRoot: dir,
      strictVersion: false,
      targetVersion: "1.3.0",
    });
    assert.equal(nonStrict.ok, true);
    assert.ok(nonStrict.warnings.some((w) => w.includes("v1.2.0")));

    const strict = mod.checkScreenshots({
      repoRoot: dir,
      strictVersion: true,
      targetVersion: "1.3.0",
    });
    assert.equal(strict.ok, false);
    assert.ok(strict.errors.some((e) => e.includes("v1.3.0")));
  });
});

test("computeUiHash normalizes CRLF and LF line endings identically", () => {
  const mod = require(screenshotsScript) as {
    computeUiHash: (repoRoot: string) => string;
  };
  const makeDir = (eol: string) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "calorie-tracker-uihash-"));
    fs.mkdirSync(path.join(dir, "src", "app"), { recursive: true });
    fs.mkdirSync(path.join(dir, "src", "constants"), { recursive: true });
    fs.writeFileSync(
      path.join(dir, "src", "app", "index.tsx"),
      `export default function App() {${eol}  return null;${eol}}${eol}`,
      "utf8"
    );
    fs.writeFileSync(
      path.join(dir, "src", "constants", "theme.ts"),
      `export const COLOR = "#fff";${eol}export const PAD = 8;${eol}`,
      "utf8"
    );
    return dir;
  };

  const lfDir = makeDir("\n");
  const crlfDir = makeDir("\r\n");
  try {
    assert.equal(mod.computeUiHash(lfDir), mod.computeUiHash(crlfDir));
  } finally {
    fs.rmSync(lfDir, { recursive: true, force: true });
    fs.rmSync(crlfDir, { recursive: true, force: true });
  }
});
