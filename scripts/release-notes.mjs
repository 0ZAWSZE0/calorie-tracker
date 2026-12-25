import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SEMVER_RE = /^(\d+)\.(\d+)\.(\d+)$/;
const TAG_RE = /^v(\d+\.\d+\.\d+)$/;
const HEADING_RE = /^##\s+(?:\[([^\]]+)\]|(v?\d+\.\d+\.\d+))(?:\s*[-–—]\s*(\d{4}-\d{2}-\d{2}))?\s*$/;
const LINK_DEF_RE = /^\[[^\]]+\]:\s+/;

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const DEFAULT_CHANGELOG_PATH = path.join(repoRoot, "CHANGELOG.md");

const DEFAULT_CHANGELOG_HEADER = [
  "# Changelog",
  "",
  "All notable changes to **Calorie Tracker** are documented in this file.",
  "",
  "The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),",
  "and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).",
];

function parseSemverTuple(version) {
  const match = SEMVER_RE.exec(version);
  if (!match) return null;
  return [
    Number.parseInt(match[1], 10),
    Number.parseInt(match[2], 10),
    Number.parseInt(match[3], 10),
  ];
}

function compareSemverTuples(a, b) {
  for (let i = 0; i < 3; i += 1) {
    if (a[i] < b[i]) return -1;
    if (a[i] > b[i]) return 1;
  }
  return 0;
}

export function normalizeVersion(raw) {
  if (typeof raw !== "string") {
    throw new Error(`Invalid version: ${JSON.stringify(raw)} (expected X.Y.Z or vX.Y.Z).`);
  }
  const trimmed = raw.trim().replace(/^v/, "");
  if (!SEMVER_RE.test(trimmed)) {
    throw new Error(`Invalid version "${raw}" (expected MAJOR.MINOR.PATCH or vMAJOR.MINOR.PATCH).`);
  }
  return trimmed;
}

export function parseChangelog(markdown) {
  const normalized = String(markdown).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const lines = normalized.split("\n");

  let unreleased = null;
  const releases = new Map();

  let current = null;

  function flushCurrent() {
    if (!current) return;
    const body = current.lines.join("\n").trim();
    if (current.type === "unreleased") {
      unreleased = body;
    } else if (current.type === "release") {
      releases.set(current.version, {
        version: current.version,
        date: current.date,
        body,
      });
    }
    current = null;
  }

  for (const line of lines) {
    if (LINK_DEF_RE.test(line)) {
      flushCurrent();
      continue;
    }

    const match = HEADING_RE.exec(line);
    if (match) {
      flushCurrent();
      const bracketed = match[1]?.trim();
      const bare = match[2]?.trim();
      const date = match[3]?.trim() || null;

      if (bracketed && bracketed.toLowerCase() === "unreleased") {
        current = { type: "unreleased", lines: [] };
      } else {
        const candidate = (bracketed || bare || "").replace(/^v/, "");
        if (SEMVER_RE.test(candidate)) {
          current = { type: "release", version: candidate, date, lines: [] };
        }
      }
      continue;
    }

    if (line.startsWith("## ")) {
      flushCurrent();
      continue;
    }

    if (current) {
      current.lines.push(line);
    }
  }

  flushCurrent();

  return { unreleased, releases };
}

export function hasMeaningfulNotes(body) {
  if (typeof body !== "string" || body.trim().length === 0) return false;
  const withoutComments = body.replace(/<!--[\s\S]*?-->/g, "");
  const lines = withoutComments.split(/\r?\n/);

  for (const rawLine of lines) {
    let line = rawLine.trim();
    if (!line) continue;
    if (/^#{1,6}\s+/.test(line)) continue;
    if (/^[-*_]{3,}$/.test(line)) continue;
    if (/^\*\*full changelog\*\*:/i.test(line)) continue;

    // Strip leading list markers (bullets or numbered items) before checking content.
    line = line.replace(/^[-*+]\s+/, "").replace(/^\d+\.\s+/, "").trim();
    if (!line) continue;
    if (/^(tbd|todo|n\/a|none)\.?$/i.test(line)) continue;

    if (line.replace(/\s+/g, "").length >= 5) {
      return true;
    }
  }

  return false;
}

export function findPreviousTag(currentTag, cwd = repoRoot) {
  try {
    const normalizedCurrent = normalizeVersion(currentTag);
    const currentTuple = parseSemverTuple(normalizedCurrent);
    if (!currentTuple) return null;

    const stdout = execFileSync("git", ["tag"], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });

    let bestTag = null;
    let bestTuple = null;

    for (const raw of stdout.split(/\r?\n/)) {
      const tag = raw.trim();
      const match = TAG_RE.exec(tag);
      if (!match) continue;
      const tuple = parseSemverTuple(match[1]);
      if (!tuple) continue;
      if (compareSemverTuples(tuple, currentTuple) >= 0) continue;
      if (!bestTuple || compareSemverTuples(tuple, bestTuple) > 0) {
        bestTuple = tuple;
        bestTag = tag;
      }
    }

    return bestTag;
  } catch {
    return null;
  }
}

export function detectGitHubRepo(cwd = repoRoot) {
  try {
    const remoteUrl = execFileSync("git", ["remote", "get-url", "origin"], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();

    const httpsMatch = /^https?:\/\/(?:[^@/]+@)?github\.com\/([^/\s]+\/[^/\s]+?)(?:\.git)?\/?$/i.exec(
      remoteUrl
    );
    if (httpsMatch) return httpsMatch[1];

    const sshMatch = /^(?:ssh:\/\/)?git@github\.com[:/]([^/\s]+\/[^/\s]+?)(?:\.git)?\/?$/i.exec(
      remoteUrl
    );
    if (sshMatch) return sshMatch[1];

    return null;
  } catch {
    return null;
  }
}

export function extractReleaseNotes({
  version,
  changelogPath = DEFAULT_CHANGELOG_PATH,
  repo,
  previousTag,
  includeCompareLink = true,
  cwd = repoRoot,
} = {}) {
  const normalized = normalizeVersion(version);
  if (!fs.existsSync(changelogPath)) {
    throw new Error(
      `Missing changelog file at ${changelogPath}. Create CHANGELOG.md with a "## [${normalized}]" section before releasing.`
    );
  }

  const raw = fs.readFileSync(changelogPath, "utf8");
  const parsed = parseChangelog(raw);
  const entry = parsed.releases.get(normalized);

  if (!entry) {
    throw new Error(
      `Missing release notes for v${normalized} in ${path.basename(changelogPath)}. Add a "## [${normalized}] - YYYY-MM-DD" section with meaningful release notes.`
    );
  }

  if (!hasMeaningfulNotes(entry.body)) {
    throw new Error(
      `Release notes for v${normalized} in ${path.basename(changelogPath)} are empty or contain only placeholders. Add user-facing release notes before releasing.`
    );
  }

  let prevTag = null;
  let formatted = entry.body;

  if (includeCompareLink) {
    prevTag =
      previousTag !== undefined
        ? previousTag
        : findPreviousTag(`v${normalized}`, cwd);
    const resolvedRepo = repo ?? detectGitHubRepo(cwd);
    if (prevTag && resolvedRepo && !/\*\*Full Changelog\*\*:/i.test(entry.body)) {
      formatted = `${entry.body}\n\n**Full Changelog**: https://github.com/${resolvedRepo}/compare/${prevTag}...v${normalized}`;
    }
  }

  return {
    version: normalized,
    date: entry.date,
    body: entry.body,
    previousTag: prevTag ?? null,
    formatted,
  };
}

function getLocalTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function promoteUnreleasedInChangelog({
  changelogPath = DEFAULT_CHANGELOG_PATH,
  nextVersion,
  releaseDate = getLocalTodayISO(),
} = {}) {
  const normalized = normalizeVersion(nextVersion);

  if (!fs.existsSync(changelogPath)) {
    const content =
      [
        ...DEFAULT_CHANGELOG_HEADER,
        "",
        "## [Unreleased]",
        "",
        `## [${normalized}] - ${releaseDate}`,
        "",
        `<!-- TODO: Add release notes for v${normalized} before releasing -->`,
        "",
      ].join("\n");
    fs.mkdirSync(path.dirname(changelogPath), { recursive: true });
    fs.writeFileSync(changelogPath, content, "utf8");
    return { status: "scaffolded-empty", hasNotes: false };
  }

  const raw = fs.readFileSync(changelogPath, "utf8");
  const eol = raw.includes("\r\n") ? "\r\n" : "\n";
  const parsed = parseChangelog(raw);

  if (parsed.releases.has(normalized)) {
    const existing = parsed.releases.get(normalized);
    return {
      status: "already-exists",
      hasNotes: hasMeaningfulNotes(existing.body),
    };
  }

  const lines = raw.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  const unreleasedIdx = lines.findIndex((line) => /^##\s+\[unreleased\]\s*$/i.test(line));

  if (unreleasedIdx === -1) {
    const scaffold = [
      ...DEFAULT_CHANGELOG_HEADER,
      "",
      "## [Unreleased]",
      "",
      `## [${normalized}] - ${releaseDate}`,
      "",
      `<!-- TODO: Add release notes for v${normalized} before releasing -->`,
      "",
      ...lines,
    ];
    fs.writeFileSync(changelogPath, scaffold.join("\n").replace(/\n/g, eol), "utf8");
    return { status: "scaffolded-empty", hasNotes: false };
  }

  let endIdx = lines.length;
  for (let i = unreleasedIdx + 1; i < lines.length; i += 1) {
    if (lines[i].startsWith("## ") || LINK_DEF_RE.test(lines[i])) {
      endIdx = i;
      break;
    }
  }

  const unreleasedBody = lines.slice(unreleasedIdx + 1, endIdx).join("\n").trim();
  const hasNotes = hasMeaningfulNotes(unreleasedBody);

  const insertedSection = hasNotes
    ? [
        lines[unreleasedIdx],
        "",
        `## [${normalized}] - ${releaseDate}`,
        "",
        ...unreleasedBody.split("\n"),
      ]
    : [
        lines[unreleasedIdx],
        "",
        `## [${normalized}] - ${releaseDate}`,
        "",
        `<!-- TODO: Add release notes for v${normalized} before releasing -->`,
      ];

  const afterLines = lines.slice(endIdx);
  const needsSpacer = afterLines.length > 0 && afterLines[0].trim() !== "";
  const updatedLines = [
    ...lines.slice(0, unreleasedIdx),
    ...insertedSection,
    ...(needsSpacer ? [""] : [""]),
    ...afterLines,
  ];

  // Collapse excess blank lines immediately before a trailing empty endIdx
  const output = updatedLines.join("\n").replace(/\n{3,}/g, "\n\n");
  const withFinalNewline = output.endsWith("\n") ? output : `${output}\n`;
  fs.writeFileSync(changelogPath, withFinalNewline.replace(/\n/g, eol), "utf8");

  return {
    status: hasNotes ? "promoted" : "scaffolded-empty",
    hasNotes,
  };
}

function getPackageJsonVersion() {
  const pkgPath = path.join(repoRoot, "package.json");
  const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
  return pkg.version;
}

function parseFlagValue(args, flag) {
  const idx = args.indexOf(flag);
  if (idx === -1) return undefined;
  const val = args[idx + 1];
  if (val === undefined || val.startsWith("--")) {
    throw new Error(`Missing value after ${flag}.`);
  }
  return val;
}

function resolveVersionFromArgs(args) {
  const tag = parseFlagValue(args, "--tag");
  const version = parseFlagValue(args, "--version");
  if (tag && version) {
    throw new Error("Pass either --tag or --version, not both.");
  }
  if (tag) {
    if (!TAG_RE.test(tag.trim())) {
      throw new Error(`Invalid release tag "${tag}". Expected vMAJOR.MINOR.PATCH.`);
    }
    return tag.trim();
  }
  if (version) {
    return version.trim();
  }
  return getPackageJsonVersion();
}

function runCli(argv) {
  const [command, ...rest] = argv;
  if (command === "check") {
    const versionArg = resolveVersionFromArgs(rest);
    const changelogPath = parseFlagValue(rest, "--changelog") ?? DEFAULT_CHANGELOG_PATH;
    const result = extractReleaseNotes({
      version: versionArg,
      changelogPath,
      includeCompareLink: false,
    });
    console.log(`Release notes check passed: v${result.version} (${path.basename(changelogPath)})`);
    return;
  }

  if (command === "extract") {
    const versionArg = resolveVersionFromArgs(rest);
    const changelogPath = parseFlagValue(rest, "--changelog") ?? DEFAULT_CHANGELOG_PATH;
    const repo = parseFlagValue(rest, "--repo");
    const noCompare = rest.includes("--no-compare");
    const prevTagArg = parseFlagValue(rest, "--prev-tag");
    const outFile = parseFlagValue(rest, "--out");

    const result = extractReleaseNotes({
      version: versionArg,
      changelogPath,
      repo,
      previousTag: prevTagArg,
      includeCompareLink: !noCompare,
    });

    const content = `${result.formatted}\n`;
    if (outFile) {
      fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true });
      fs.writeFileSync(path.resolve(outFile), content, "utf8");
    } else {
      process.stdout.write(content);
    }
    return;
  }

  if (command === "promote") {
    const versionArg = rest.find((arg) => !arg.startsWith("--"));
    if (!versionArg) {
      throw new Error("Usage: node scripts/release-notes.mjs promote <X.Y.Z> [--date YYYY-MM-DD] [--changelog path]");
    }
    const changelogPath = parseFlagValue(rest, "--changelog") ?? DEFAULT_CHANGELOG_PATH;
    const dateArg = parseFlagValue(rest, "--date") ?? getLocalTodayISO();
    const res = promoteUnreleasedInChangelog({
      changelogPath,
      nextVersion: versionArg,
      releaseDate: dateArg,
    });

    if (res.status === "promoted") {
      console.log(`Promoted [Unreleased] notes to v${normalizeVersion(versionArg)} in ${path.basename(changelogPath)}.`);
    } else if (res.status === "already-exists") {
      console.log(
        `Section v${normalizeVersion(versionArg)} already exists in ${path.basename(changelogPath)} (hasNotes=${res.hasNotes}).`
      );
    } else {
      console.log(
        `Warning: [Unreleased] was empty; scaffolded placeholder section for v${normalizeVersion(versionArg)} in ${path.basename(changelogPath)}. Add release notes before releasing.`
      );
    }
    return;
  }

  throw new Error(
    "Usage: node scripts/release-notes.mjs <check | extract | promote> [options]"
  );
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    runCli(process.argv.slice(2));
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}
