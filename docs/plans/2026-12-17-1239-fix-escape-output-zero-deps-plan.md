---
title: Escape Echo Output and Remove Dependencies - Plan
type: fix
date: 2026-12-17
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Escape Echo Output and Remove Dependencies - Plan

> Do not commit or push this file until 1.1.2 is on npm. The repo is public and this describes an unpatched vulnerability.

## Goal Capsule

- **Objective:** Users of `handlebars-echo` can echo untrusted data without it running as script, and the maintainer has no third-party packages to patch and can release without a local npm login.
- **Means:** Escape at every output point (KTD1, KTD2), drop all dependencies, and add GitHub Actions and CodeQL.
- **Execution profile:** Two pull requests. The security fix ships and is released first.
- **Stop conditions:** Stop and ask if the fix would change how ordinary data displays or searches, or if trusted publishing cannot be configured for the package.
- **Who finishes:** The maintainer (repo admin and npm owner) publishes 1.1.2 by hand and does the GitHub and npmjs.com settings.
- **Tickets:** [PR1](https://trello.com/c/QQotmGdy), [PR2](https://trello.com/c/G3rGxVRU).

---

## Product Contract

### Summary

Fix the unescaped output in `echo.js` and release 1.1.2.
Then remove all four development packages and automate tests, publishing and code scanning.

### Problem Frame

`echo.js` escapes string values only.
Object keys, the `data-path` attributes built from them, and the text of non-plain objects reach the page as raw HTML under the documented `{{{ echo ... }}}` usage.
The browser script also rebuilds autocomplete options from those paths with `innerHTML`.
Published 1.1.1 has the same code.
Separately, the package has no runtime dependencies, yet its development tools generate recurring audit findings.

### Requirements

**Security release**

- R1. No data passed to `echo` can create HTML elements or attributes, either in the returned markup or through the browser script.
- R2. Ordinary data displays, expands, searches and autocompletes as it does now.
- R3. The fix is published to npm as 1.1.2 and tagged.

**Upkeep**

- R4. The package has no dependencies of any kind, and tests use Node's built-in tooling.
- R5. Tests run on every pull request.
- R6. Publishing a GitHub release publishes the package to npm without a stored npm token.
- R7. CodeQL scans the repository.
- R8. The published package contains only what a user needs.

### Key Decisions

- **No security advisory** (session-settled: user-directed — chosen over publishing a GitHub advisory: the one known user is likely removing the package, and the maintainer does not want noise). Governs R3.
- **Remove ESLint as well as Cheerio** (session-settled: user-directed — chosen over keeping ESLint: high upkeep for little value). Governs R4.

### Scope Boundaries

Considered and not built:

- A test harness that runs the browser script. It would need a DOM library (against R4) or a hand-written fake. A source check plus one manual browser pass covers it.
- Disallowing token publishing on npmjs.com. npm recommends it after trusted publishing works; the maintainer can switch it on at any time.

Deferred to follow-up work:

- Search can throw when a key contains a double quote, because the browser script builds CSS selectors from paths.

---

## Planning Contract

### Key Technical Decisions

- KTD1. **Escape at the point of output, not while building paths.** Apply the existing `escapeHTML` to keys, to every `data-path` value, and to the fallback branch for other values. Paths stay raw during recursion so nothing is escaped twice.
- KTD2. **Build autocomplete options as DOM nodes.** Escaping the server markup is not enough: reading `data-path` in the browser returns the decoded text, and `innerHTML` would parse it again.
- KTD3. **Publish 1.1.2 by hand from a fresh clone** (session-settled: user-directed — chosen over waiting for the publishing workflow: the fix should not wait). A fresh clone matters because the repo has no `files` list, so an untracked file such as this plan would be packed.
- KTD4. **Add a `files` list in PR2.** The new `docs/` and `.github/` content would otherwise ship to users. This also drops `test/` and `example.png`; the README image still resolves from GitHub.
- KTD5. **npm trusted publishing, triggered by a published GitHub release** (session-settled: user-approved — chosen over a stored npm token: nothing secret to hold or rotate).
- KTD6. **Release 1.1.3 to prove the pipeline.** npm does not validate a trusted-publisher setup when saved, and a new one expires unless it publishes within 2 days.
- KTD7. **No install step in the workflows.** With no dependencies there is nothing to install.

### Risks

- The PR1 diff reveals the problem on a public repo before npm has the fix. Use a neutral title, and publish immediately after merging.
- The maintainer's `gh` login in this checkout lacks admin rights, so the settings steps must be done by an admin account.

### Sources

- [npm trusted publishing](https://docs.npmjs.com/trusted-publishers): needs Node 22.14+, npm 11.5.1+, `id-token: write`, a GitHub-hosted runner, and a `repository.url` matching the repo (it does today). New setups allow only staged publishing unless `npm publish` is also allowed.
- [CodeQL default setup](https://docs.github.com/en/code-security/code-scanning/enabling-code-scanning/configuring-default-setup-for-code-scanning): a repository setting; no workflow file needed.

---

## Implementation Units

### PR1: Security fix and 1.1.2

Waits on: nothing.

### U1. Escape all output

- **Goal:** Close the injection paths.
- **Requirements:** R1, R2
- **Dependencies:** none
- **Files:** `echo.js`, `test/echo-spec.js`
- **Approach:** KTD1 and KTD2. Work from `master`.
- **Execution note:** Write the failing tests first. Use `node:assert` only, so PR2 has less to rewrite.
- **Test scenarios:** For the markup cases, assert on the output with the `<style>` and `<script>` blocks removed.
  - A key of `<img src=x onerror=alert(1)>` appears only as entities.
  - A nested key containing `">` leaves no raw markup in text or in `data-path`.
  - The same key inside an array of objects is escaped.
  - A class instance whose `toString` returns markup is escaped.
  - A `Map` and a number still render as they do now.
  - Ordinary keys produce the same `data-path` values as before.
  - The generated script no longer assigns option markup through `innerHTML`.
- **Verification:** Tests pass. In a browser, with both a hostile and an ordinary object, nothing executes, and expand, search and autocomplete work.

### U2. Release 1.1.2

- **Goal:** Get the fix to npm.
- **Requirements:** R3
- **Dependencies:** U1 merged
- **Files:** `package.json`, `package-lock.json`
- **Approach:** Bump the version inside PR1. After merge, publish per KTD3 and tag `v1.1.2`.
- **Test expectation:** none -- version and release only.
- **Verification:** npm lists 1.1.2, and installing it into an empty project escapes a hostile key.

### PR2: Zero dependencies and automation

Waits on: PR1, needed before start (1.1.2 must be on npm). Kept separate because the security fix must reach users first.

### U3. Remove Cheerio and ESLint

- **Goal:** No dependencies.
- **Requirements:** R4
- **Dependencies:** U1
- **Files:** `package.json`, `package-lock.json`, `test/echo-spec.js`, `eslint.config.js` (delete)
- **Approach:** Remove the four dev dependencies and the `lint` script. Replace the Cheerio queries with `node:assert` and string matching.
- **Test scenarios:**
  - An array of three gives three `<li>` items, the first showing `"a"`.
  - An object with three keys gives three `<li>` items.
  - One `div.echo`, one path input and one datalist, with the input's `list` matching the datalist `id` and ending in the echo id.
- **Verification:** Tests pass from a fresh clone with no install, and `npm audit` reports nothing.

### U4. Tests on pull requests, and publish contents

- **Goal:** Catch breakage before merge and ship only the package.
- **Requirements:** R5, R8
- **Dependencies:** U3
- **Files:** `.github/workflows/test.yml`, `package.json`
- **Approach:** Run on pull requests and pushes to `master`, on Node 22, 24 and 26, with read-only permissions. Add the `files` list (KTD4). Pin `actions/checkout@v7` and `actions/setup-node@v7`.
- **Test expectation:** none -- configuration.
- **Verification:** The check passes on PR2 itself. A dry-run pack lists only `echo.js`, `README.md`, `LICENSE` and `package.json`.

### U5. Publish workflow

- **Goal:** Release from GitHub.
- **Requirements:** R6
- **Dependencies:** U4
- **Files:** `.github/workflows/publish.yml`, `package.json`, `package-lock.json`, `README.md`
- **Approach:**
  1. Trigger on a published release, on a GitHub-hosted runner with Node 24, `contents: read` and `id-token: write`.
  2. Fail if the tag is not `v` plus the `package.json` version, since a publish cannot be undone.
  3. Run tests, then publish.
  4. Note the release steps in the README and bump to 1.1.3.
- **Test expectation:** none -- proven by the 1.1.3 release.
- **Verification:** After merge, the maintainer adds the trusted publisher on npmjs.com (owner `TREFZ`, repo `handlebars-echo`, workflow `publish.yml`, allow `npm publish`) and releases `v1.1.3` within 2 days. npm shows 1.1.3 with provenance.

### U6. Enable CodeQL

- **Goal:** Scan the package's own code.
- **Requirements:** R7
- **Dependencies:** PR2 merged
- **Files:** none (repository setting)
- **Approach:** The maintainer turns on default setup under Settings, Advanced Security.
- **Test expectation:** none -- setting only.
- **Verification:** The first analysis of `master` completes and its alerts have been read.

---

## Verification Contract

| Check | Command or action | Applies to |
|---|---|---|
| Tests | `npm test` | U1, U3 |
| Lint | `npm run lint` | U1 (removed in U3) |
| Browser behavior | Open rendered output, try expand, search, autocomplete | U1 |
| Published contents | `npm pack --dry-run` | U2, U4 |
| Audit | `npm audit` | U3 |

---

## Definition of Done

- 1.1.2 is published, tagged and verified from a clean install.
- Both pull requests are merged, and 1.1.3 was published by the workflow.
- CodeQL has completed a run.
- No abandoned or experimental code remains in either diff.
