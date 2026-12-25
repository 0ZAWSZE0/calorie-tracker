import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const repoRoot = path.resolve(__dirname, "..", "..");
const releaseNotesScript = path.join(repoRoot, "scripts", "release-notes.mjs");
const versionScript = path.join(repoRoot, "scripts", "version.mjs");

function runNode(scriptPath: string, args: string[], cwd: string = repoRoot) {
  return spawnSync(process.execPath, [scriptPath, ...args], {
    cwd,
    encoding: "utf8",
  });
}

function withTempDir(fn: (dir: string) => void) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "calorie-tracker-rn-"));
  try {
    fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("repo CHANGELOG.md passes release notes and version checks for published versions", () => {
  const check120 = runNode(releaseNotesScript, ["check", "--tag", "v1.2.0"]);
  assert.equal(check120.status, 0, check120.stderr || check120.stdout);

  const check111 = runNode(releaseNotesScript, ["check", "--tag", "v1.1.1"]);
  assert.equal(check111.status, 0, check111.stderr || check111.stdout);

  const versionCheck = runNode(versionScript, ["check"]);
  assert.equal(versionCheck.status, 0, versionCheck.stderr || versionCheck.stdout);
  assert.match(versionCheck.stdout, /with release notes/);
});

test("extract appends compare link for v1.2.0 and omits bogus link for v1.1.1", () => {
  const ext120 = runNode(releaseNotesScript, [
    "extract",
    "--tag",
    "v1.2.0",
    "--repo",
    "0ZAWSZE0/calorie-tracker",
  ]);
  assert.equal(ext120.status, 0, ext120.stderr || ext120.stdout);
  assert.ok(ext120.stdout.startsWith("### Added"), `Unexpected start: ${ext120.stdout.slice(0, 40)}`);
  assert.ok(ext120.stdout.includes("5-screen bilingual"));
  assert.ok(
    ext120.stdout.includes(
      "**Full Changelog**: https://github.com/0ZAWSZE0/calorie-tracker/compare/v1.1.1...v1.2.0"
    )
  );

  const ext111 = runNode(releaseNotesScript, [
    "extract",
    "--tag",
    "v1.1.1",
    "--repo",
    "0ZAWSZE0/calorie-tracker",
  ]);
  assert.equal(ext111.status, 0, ext111.stderr || ext111.stdout);
  assert.ok(ext111.stdout.includes("expo-sqlite"));
  assert.ok(!ext111.stdout.includes("v1.1.0...v1.1.1"));
});

test("check and extract fail on missing, empty, heading-only, comment-only, TBD, or compare-only notes", () => {
  withTempDir((dir) => {
    const changelogPath = path.join(dir, "CHANGELOG.md");
    const cases: Array<{ name: string; content: string }> = [
      {
        name: "missing version",
        content: "# Changelog\n\n## [Unreleased]\n\n## [1.0.0] - 2026-01-01\n\n### Added\n- Initial release notes.\n",
      },
      {
        name: "empty section",
        content: "# Changelog\n\n## [1.2.0] - 2026-12-25\n\n## [1.1.1] - 2026-12-23\n\n- Old release.\n",
      },
      {
        name: "heading only",
        content: "# Changelog\n\n## [1.2.0] - 2026-12-25\n\n### Added\n\n### Fixed\n",
      },
      {
        name: "html comment only",
        content: "# Changelog\n\n## [1.2.0] - 2026-12-25\n\n<!-- TODO: write release notes -->\n",
      },
      {
        name: "TBD placeholder",
        content: "# Changelog\n\n## [1.2.0] - 2026-12-25\n\n- TBD\n",
      },
      {
        name: "compare link only",
        content:
          "# Changelog\n\n## [1.2.0] - 2026-12-25\n\n**Full Changelog**: https://github.com/o/r/compare/v1.1.1...v1.2.0\n",
      },
    ];

    for (const tc of cases) {
      fs.writeFileSync(changelogPath, tc.content, "utf8");
      const checkRes = runNode(releaseNotesScript, [
        "check",
        "--version",
        "1.2.0",
        "--changelog",
        changelogPath,
      ]);
      assert.notEqual(checkRes.status, 0, `check should fail for: ${tc.name}`);

      const extractRes = runNode(releaseNotesScript, [
        "extract",
        "--version",
        "1.2.0",
        "--changelog",
        changelogPath,
        "--no-compare",
      ]);
      assert.notEqual(extractRes.status, 0, `extract should fail for: ${tc.name}`);
    }
  });
});

test("extract stops cleanly before markdown footer link reference definitions", () => {
  withTempDir((dir) => {
    const changelogPath = path.join(dir, "CHANGELOG.md");
    fs.writeFileSync(
      changelogPath,
      [
        "# Changelog",
        "",
        "## [1.1.1] - 2026-12-23",
        "",
        "### Fixed",
        "- Removed demo data from production builds.",
        "",
        "[1.1.1]: https://github.com/0ZAWSZE0/calorie-tracker/releases/tag/v1.1.1",
        "[unreleased]: https://github.com/0ZAWSZE0/calorie-tracker/compare/v1.1.1...HEAD",
        "",
      ].join("\n"),
      "utf8"
    );

    const res = runNode(releaseNotesScript, [
      "extract",
      "--version",
      "1.1.1",
      "--changelog",
      changelogPath,
      "--no-compare",
    ]);
    assert.equal(res.status, 0, res.stderr || res.stdout);
    assert.ok(res.stdout.includes("Removed demo data from production builds."));
    assert.ok(!res.stdout.includes("[1.1.1]:"));
    assert.ok(!res.stdout.includes("[unreleased]:"));
  });
});

test("promote moves Unreleased notes, scaffolds when empty, and is idempotent", () => {
  withTempDir((dir) => {
    // 1. Promote non-empty [Unreleased]
    const withNotesPath = path.join(dir, "CHANGELOG-notes.md");
    fs.writeFileSync(
      withNotesPath,
      [
        "# Changelog",
        "",
        "## [Unreleased]",
        "",
        "### Added",
        "- Added batch quick-parse meal logging.",
        "",
        "## [1.2.0] - 2026-12-25",
        "",
        "### Added",
        "- Added onboarding wizard.",
        "",
      ].join("\r\n"),
      "utf8"
    );

    const promote1 = runNode(releaseNotesScript, [
      "promote",
      "1.3.0",
      "--date",
      "2026-12-26",
      "--changelog",
      withNotesPath,
    ]);
    assert.equal(promote1.status, 0, promote1.stderr || promote1.stdout);
    const afterPromote = fs.readFileSync(withNotesPath, "utf8");
    assert.ok(afterPromote.includes("\r\n"), "should preserve CRLF line endings");
    assert.ok(afterPromote.includes("## [Unreleased]\r\n\r\n## [1.3.0] - 2026-12-26"));
    assert.ok(afterPromote.includes("- Added batch quick-parse meal logging."));

    const check130 = runNode(releaseNotesScript, [
      "check",
      "--version",
      "1.3.0",
      "--changelog",
      withNotesPath,
    ]);
    assert.equal(check130.status, 0, check130.stderr || check130.stdout);

    // Idempotent second call
    const promoteAgain = runNode(releaseNotesScript, [
      "promote",
      "1.3.0",
      "--date",
      "2026-12-27",
      "--changelog",
      withNotesPath,
    ]);
    assert.equal(promoteAgain.status, 0, promoteAgain.stderr || promoteAgain.stdout);
    assert.equal(fs.readFileSync(withNotesPath, "utf8"), afterPromote);

    // 2. Scaffold placeholder when [Unreleased] is empty -> check must fail
    const emptyPath = path.join(dir, "CHANGELOG-empty.md");
    fs.writeFileSync(
      emptyPath,
      [
        "# Changelog",
        "",
        "## [Unreleased]",
        "",
        "## [1.2.0] - 2026-12-25",
        "",
        "- Added onboarding wizard.",
        "",
      ].join("\n"),
      "utf8"
    );

    const promoteEmpty = runNode(releaseNotesScript, [
      "promote",
      "1.3.0",
      "--date",
      "2026-12-26",
      "--changelog",
      emptyPath,
    ]);
    assert.equal(promoteEmpty.status, 0, promoteEmpty.stderr || promoteEmpty.stdout);
    const scaffolded = fs.readFileSync(emptyPath, "utf8");
    assert.ok(scaffolded.includes("## [1.3.0] - 2026-12-26"));
    assert.ok(scaffolded.includes("TODO: Add release notes"));

    const checkEmpty = runNode(releaseNotesScript, [
      "check",
      "--version",
      "1.3.0",
      "--changelog",
      emptyPath,
    ]);
    assert.notEqual(checkEmpty.status, 0, "placeholder section must fail check");
  });
});
