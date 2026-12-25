import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  extractReleaseNotes,
  promoteUnreleasedInChangelog,
} from "./release-notes.mjs";
import { checkScreenshots } from "./screenshots.mjs";

const SEMVER_RE = /^(\d+)\.(\d+)\.(\d+)$/;
const TAG_RE = /^v(\d+\.\d+\.\d+)$/;

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const packageJsonPath = path.join(repoRoot, "package.json");
const packageLockPath = path.join(repoRoot, "package-lock.json");
const appJsonPath = path.join(repoRoot, "app.json");

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function writeJson(filePath, data) {
  const raw = fs.readFileSync(filePath, "utf8");
  const eol = raw.includes("\r\n") ? "\r\n" : "\n";
  const serialized = JSON.stringify(data, null, 2).replace(/\n/g, eol) + eol;
  fs.writeFileSync(filePath, serialized, "utf8");
}

function assertSemver(version, label) {
  if (typeof version !== "string" || !SEMVER_RE.test(version)) {
    throw new Error(`Invalid SemVer in ${label}: ${JSON.stringify(version)} (expected MAJOR.MINOR.PATCH)`);
  }
}

function bumpSemver(current, target) {
  if (SEMVER_RE.test(target)) {
    return target;
  }
  const match = SEMVER_RE.exec(current);
  if (!match) {
    throw new Error(`Current version is not valid SemVer: ${current}`);
  }
  const major = Number.parseInt(match[1], 10);
  const minor = Number.parseInt(match[2], 10);
  const patch = Number.parseInt(match[3], 10);

  if (target === "major") return `${major + 1}.0.0`;
  if (target === "minor") return `${major}.${minor + 1}.0`;
  if (target === "patch") return `${major}.${minor}.${patch + 1}`;
  throw new Error(`Unsupported bump target "${target}". Use major, minor, patch, or X.Y.Z.`);
}

function parseTagArg(args) {
  const tagIdx = args.indexOf("--tag");
  if (tagIdx === -1) return null;
  const raw = args[tagIdx + 1];
  if (!raw) {
    throw new Error("Missing value after --tag (expected vMAJOR.MINOR.PATCH).");
  }
  const match = TAG_RE.exec(raw.trim());
  if (!match) {
    throw new Error(`Invalid release tag "${raw}". Expected format vMAJOR.MINOR.PATCH.`);
  }
  return match[1];
}

function runCheck(args) {
  const pkg = readJson(packageJsonPath);
  const app = readJson(appJsonPath);
  const lock = fs.existsSync(packageLockPath) ? readJson(packageLockPath) : null;
  const tagVersion = parseTagArg(args);

  assertSemver(pkg.version, "package.json");
  assertSemver(app?.expo?.version, "app.json (expo.version)");

  const errors = [];
  if (pkg.version !== app.expo.version) {
    errors.push(`package.json (${pkg.version}) != app.json expo.version (${app.expo.version})`);
  }
  if (lock) {
    if (lock.version !== pkg.version) {
      errors.push(`package-lock.json version (${lock.version}) != package.json (${pkg.version})`);
    }
    const rootPkg = lock.packages?.[""];
    if (rootPkg && rootPkg.version !== pkg.version) {
      errors.push(
        `package-lock.json packages[""].version (${rootPkg.version}) != package.json (${pkg.version})`
      );
    }
  }
  if (tagVersion && tagVersion !== pkg.version) {
    errors.push(`git tag (v${tagVersion}) != package.json (${pkg.version})`);
  }

  const targetVersion = tagVersion ?? pkg.version;
  try {
    extractReleaseNotes({
      version: targetVersion,
      includeCompareLink: false,
    });
  } catch (err) {
    errors.push(err instanceof Error ? err.message : String(err));
  }

  const shotCheck = checkScreenshots({
    repoRoot,
    strictVersion: Boolean(tagVersion),
    targetVersion,
  });
  for (const warn of shotCheck.warnings) {
    console.warn(`[version:check:warn] ${warn}`);
  }
  if (!shotCheck.ok) {
    errors.push(...shotCheck.errors);
  }

  if (errors.length > 0) {
    console.error("Version check failed:\n- " + errors.join("\n- "));
    process.exit(1);
  }

  const tagNote = tagVersion ? ` (matches tag v${tagVersion})` : "";
  console.log(`Version check passed: v${pkg.version}${tagNote} with release notes and screenshots`);
}

function runBump(args) {
  const target = args[0];
  if (!target) {
    throw new Error("Usage: node scripts/version.mjs bump <major|minor|patch|X.Y.Z>");
  }

  const pkg = readJson(packageJsonPath);
  const app = readJson(appJsonPath);
  const lock = fs.existsSync(packageLockPath) ? readJson(packageLockPath) : null;

  assertSemver(pkg.version, "package.json");
  const nextVersion = bumpSemver(pkg.version, target.trim());
  const prevVersion = pkg.version;

  pkg.version = nextVersion;
  app.expo.version = nextVersion;
  writeJson(packageJsonPath, pkg);
  writeJson(appJsonPath, app);

  if (lock) {
    lock.version = nextVersion;
    if (lock.packages?.[""]) {
      lock.packages[""].version = nextVersion;
    }
    writeJson(packageLockPath, lock);
  }

  const promoteResult = promoteUnreleasedInChangelog({ nextVersion });

  console.log(`Bumped version: ${prevVersion} -> ${nextVersion} (package.json, app.json, package-lock.json)`);
  if (promoteResult.status === "promoted") {
    console.log(`Promoted [Unreleased] release notes to v${nextVersion} in CHANGELOG.md.`);
  } else if (promoteResult.status === "already-exists") {
    console.log(`CHANGELOG.md already contains a section for v${nextVersion}.`);
  } else {
    console.warn(
      `[ACTION REQUIRED] [Unreleased] in CHANGELOG.md was empty; scaffolded a placeholder section for v${nextVersion}. Fill in release notes before running npm run version:check or tagging the release.`
    );
  }
  console.log(
    `[ACTION REQUIRED] Run "npm run screenshots" before tagging v${nextVersion} so docs/screenshots/ and manifest.json match the new release.`
  );
  console.log(`Next steps on main when releasing: git tag v${nextVersion} && git push origin v${nextVersion}`);
}

try {
  const [command, ...rest] = process.argv.slice(2);
  if (command === "check") {
    runCheck(rest);
  } else if (command === "bump") {
    runBump(rest);
  } else {
    throw new Error("Usage: node scripts/version.mjs <check [--tag vX.Y.Z] | bump <major|minor|patch|X.Y.Z>>");
  }
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
}
