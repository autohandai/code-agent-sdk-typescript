# Changelog

## v1.1.0-alpha.38.70ad0d8 - 2026-12-03

> Bleeding edge alpha build from main.

Compare: https://github.com/autohandai/code-agent-sdk-typescript/compare/v1.1.0...v1.1.0-alpha.38.70ad0d8

### Changes

- Pair the TypeScript SDK with Autohand Code CLI 0.9.13 (70ad0d8)
- Preserve auto-commit when the CLI assigns -c to continue (4d8d750)
- Align the SDK with the current ordinary CLI contract (12aafce)
- Ship pinned CLI platform packages and respect SDK executable overrides (61bc80a)

## 1.1.1

- Ship the checksum-verified CLI 0.9.8 release in five optional platform packages so each install downloads only its matching binary.
- Honor `AUTOHAND_CLI_PATH` from the session or inherited environment, preserve explicit `cliPath` precedence, and fall back to `autohand` on PATH.
- Prepare and verify platform packages from pinned release checksums without Git LFS, and publish them before the SDK.

## Unreleased

### Added

- Added a typed `WekaClient` for structured `noul`, `choice`, and `score`
  decisions through `/v1/decisions`, including request/response validation,
  safe HTTP errors, and a runnable example.
- Added typed skill registry discovery and installation APIs.
- Added typed MCP server, tool, and persisted-configuration inspection APIs.
- Added a reproducible p95 startup benchmark with a strict 50 ms budget.
- Added typed concurrent-session configuration, peer snapshots, ordered lifecycle
  events, and recoverable registry-error events.
- Added a session-awareness guide and runnable coordinate-tier example.
- Added ten executable session-awareness integration examples with spawned-CLI
  end-to-end coverage, including sub-agent and team workflows.
- Added a read-only Autohand, Cursor Agent, and Pi comparison harness with
  normalized commands, timing, output, availability, timeout, and vendor-error
  reporting.

### Fixed

- Updated the lint command for ESLint 10 flat-config compatibility.
- Refreshed every bundled CLI target with concurrent-session publishing, warnings,
  collision detection, repository-drift reporting, and coordinate-tier claims.
- Removed the 500 ms startup delay and made process startup, shutdown, and retries race-safe.
- Reject pending requests immediately on child exit, write failure, timeout, or stdout closure.
- Forward the documented generic `env` option and retain bounded stderr diagnostics.
- Roll back partially initialized SDK sessions instead of leaving a poisoned live process.
- Broadcast events to independent bounded subscribers, close iterators on shutdown, and prevent stale prompt-stream reads from consuming later notifications.
- Serialize prompt operations without blocking control RPCs, abort abandoned streams before admitting the next prompt, and fail immediately if stdout closes while the child remains alive.
- Reap TERM-ignoring children after stdout EOF, including when their final JSON frame has no newline, and ship the startup benchmark in the npm package that references it.
- Wait for terminal work in non-streaming prompts and isolate each prompt from stale pre-request event backlog.
- Coordinate `stop()` with pre-spawn startup work so deferred binary detection or skill copying cannot create an orphan child after shutdown returns.
- Make every caller of a coalesced start observe the same spawn failure, and drain all complete buffered JSON frames before applying stdout-EOF termination.
- Reject malformed matching JSON-RPC result/error envelopes explicitly instead of clearing their timeout and orphaning the caller.
- Make SDK `start()` wait for an in-flight `stop()` and coalesce every post-stop restart caller onto the fresh session.
- Refuse to commit SDK startup if the CLI terminates immediately after acknowledging its final configuration RPC.

## v1.0.3 - 2026-07-16

> Stable release.

### Changes

- Added a published autoresearch and replayable-ledger guide with a runnable TypeScript example.
- Documented the complete typed lifecycle across initialization, evaluation, replay, rescoring, comparison, Pareto analysis, pinning, and pruning.
- Added strict example typechecking and clean-checkout bundling for the SDK's public self-import.
- Added durable v1.0.2 and v1.0.3 release notes plus protected-branch recovery guidance.
- Kept GitHub releases in draft state until npm publication succeeds and made historical note refreshes target the requested tag.

## v1.0.2-alpha.15.dbdc851 - 2026-07-15

> Bleeding edge alpha build from main.

### Changes

- Keep published SDK examples buildable from clean checkouts (dbdc851)
- Document replayable autoresearch SDK workflows (eb58e35)

## v1.0.2-alpha.13.eb58e35 - 2026-07-15

> Bleeding edge alpha build from main.

### Changes

- Document replayable autoresearch SDK workflows (eb58e35)

## v1.0.2 - 2026-07-15

> Stable release.

### Changes

- Expose replayable autoresearch decisions through the SDK (c2177f5)
- Refresh bundled CLI binaries with autoresearch support (5a66849)
- Expose typed autoresearch lifecycle in the TypeScript SDK (5af03fe)
- Bring the TypeScript SDK to current CLI feature parity (bb23840)
- ci: fix npm access preflight (10e6aca)
- ci: preflight npm publish permissions (072d08c)
- ci: automate alpha and stable sdk releases (2ff35ae)
- ci: allow publishing existing sdk releases (f249ed3)
- docs: clarify npm trusted publisher setup (d868449)
- ci: use trusted publishing for npm releases (68bb73d)
- ci: publish npm from sdk release workflow (9392e36)

## v1.0.1-alpha.9.c2177f5 - 2026-07-15

> Bleeding edge alpha build from main.

### Changes

- Expose replayable autoresearch decisions through the SDK (c2177f5)
- Refresh bundled CLI binaries with autoresearch support (5a66849)
- Expose typed autoresearch lifecycle in the TypeScript SDK (5af03fe)
- Bring the TypeScript SDK to current CLI feature parity (bb23840)
- ci: fix npm access preflight (10e6aca)
- ci: preflight npm publish permissions (072d08c)
- ci: automate alpha and stable sdk releases (2ff35ae)
- ci: allow publishing existing sdk releases (f249ed3)
- docs: clarify npm trusted publisher setup (d868449)
- ci: use trusted publishing for npm releases (68bb73d)
- ci: publish npm from sdk release workflow (9392e36)

## v1.0.1-alpha.2.2ff35ae - 2026-06-26

> Bleeding edge alpha build from main.

### Changes

- ci: automate alpha and stable sdk releases (2ff35ae)
- ci: allow publishing existing sdk releases (f249ed3)
- docs: clarify npm trusted publisher setup (d868449)
- ci: use trusted publishing for npm releases (68bb73d)
- ci: publish npm from sdk release workflow (9392e36)

All notable changes to `@autohandai/agent-sdk` are recorded here.

## v1.0.1 - 2026-06-26

### Changes

- Added versioned GitHub release automation for the TypeScript SDK.
- Added npm package artifact and README packaging checks.
- Expanded SDK hook event coverage.
