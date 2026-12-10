# BTime Refactor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans. Steps use checkbox syntax for tracking.

**Goal:** Make the first-party code easier to follow while preserving the contracts in the approved design.

**Architecture:** Native modules own feature state and expose explicit operations. The static application entry point wires browser events and feature callbacks.

**Tech Stack:** Browser JavaScript, IndexedDB, service workers, CSS, Node test runner.

**Spec:** [Approved refactor design](../specs/2026-12-11-readable-project-refactor-design.md)

## Global constraints

Preserve static root hosting, public paths, preferences and database schema, visible output, event order, worker limits, and stylesheet cascade. Protect the user's working changes.

## Tasks

- [x] Fix the version parser and simulated update in both PWA tests. Run the three Node suites and capture browser availability.
- [x] Extract pure event, time, solve and statistics policy. Run existing numeric and legacy fixture cases, including chronological ties and DNF exclusions.
- [x] Extract preferences, drawing, clipboard and scramble coordination. Keep event aliases, retries and pending refresh identity. Run app and worker tests.
- [x] Extract history and timer responsibilities. Preserve transaction timing, retry, pointer ownership and clock boundaries. Run existing deterministic input tests and the IndexedDB oracle where available.
- [x] Make startup and PWA update wiring explicit. Check all module imports are present in the worker cache and run offline/update coverage.
- [x] Organize authored CSS and supporting scripts where it improves traceability. Compare CSS rule order and browser appearance, and update the repository map.
- [x] Review the diff, run the available checks, and record browser coverage gaps.

## Verification record

- 80 Node tests passed on Node 24.20.0.
- Chromium passed 260 IndexedDB mutation checks and the 20,000-solve history fixture. Solve UI dispatch p95 was 4.3 ms in that run.
- A focused Chromium check installed the previous shell, served the new release, accepted the update, and verified that the saved solve and palette survived. An additional run verified that a failed history write blocked the update until Retry succeeded.
- WebKit passed native timer touch coverage and safe-area checks. It generated fresh offline scrambles for all 11 generator events.
- Computed styles, geometry and screenshots matched for 17 palettes at four viewport sizes. Screenshot comparisons masked scramble drawings to keep asynchronous SVG paint out of the image comparison.
- The extended statistics test reached a 320 px viewport overflow and the installed WebKit test reached a Clear button hit-test failure. Both issues also occurred on the untouched baseline. The standalone Chromium PWA runner timed out after launching Chromium, so the focused Playwright checks verified the update path instead.
- The Java bridge and generated TNoodle assets were reviewed and retained as-is. A local Java compile probe could not resolve the required cached dependencies.
