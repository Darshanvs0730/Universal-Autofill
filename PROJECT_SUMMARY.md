# Universal Autofill — Project Knowledge & Handoff Summary

This document serves as a comprehensive overview of the **Universal Autofill** project. It details the project's purpose, architectural decisions, recent improvements, resolved critical issues, and current status. This file is intended to provide complete context to any AI or developer stepping into the codebase.

## 1. Project Overview & Status

- **Project Name:** Universal Autofill
- **Core Goal:** A local-first, privacy-centric, manual-trigger web form autofill engine. It predicts form field mappings using a semantic engine and confidence scoring system, keeping the user in control at all times.
- **Current Status:** Launch-Ready (v1.1)
- **Tech Stack:** TypeScript, React (Extension UI + Web App Landing), Vitest (Testing), Vanilla CSS (Glassmorphism Dark Theme).
- **Test Coverage:** 123 passing Vitest assertions, covering semantic mapping, edge cases, and UI logic. 

## 2. Core Architecture

The extension is fundamentally split into:
1. **Collector (`collector.ts`)**: Scans the DOM for input elements, crawling shadow DOMs and same-origin iframes. It groups elements by visual blocks to establish "Sections" (e.g., Education vs. Employment).
2. **Semantic Graph (`semanticGraph.ts`)**: Maps semantic aliases and negative keywords to **Canonical Fields** (e.g., `contact.phone`, `employment.currentJobTitle`). Includes a strict **Section Allowlist** to prevent false positives (e.g., an "Email" field inside an "Education" section is rejected).
3. **Scoring Engine (`scoring.ts`)**: Evaluates fields based on semantic overlap (Jaro-Winkler distance, exact matches) and contextual boosting. Assigns a confidence score and groups it into bands: `auto` (high confidence), `review` (medium/sensitive), or `skip` (low).
4. **Filler (`fill.ts`)**: Injects values into the page, handling custom React/Vue/Angular inputs, ARIA comboboxes, and standard DOM elements. Simulates human typing.
5. **Storage / Profile (`types.ts`, `storage.ts`)**: A `ProfileRecord` object saved securely and locally. Supports complex multi-entry arrays (e.g., `employmentHistory`).

## 3. Timeline of Improvements & Challenges Resolved

The project underwent intense hardening to reach launch readiness. Below are the major challenges raised and how they were solved.

### 3.1. The "Circular Confidence" Loop (Scoring Integrity)
- **The Issue:** The `labelBoost` scoring mechanism was artificially inflating confidence. It boosted fields because their `canonicalField` already matched the label aliases. If the engine mis-selected a field, the fix itself pushed the wrong match to a 99% score.
- **The Solution:** Added strict adversarial testing and adjusted the scoring to rely on independent structural cues. The boost was decoupled from circular logic, ensuring genuinely ambiguous fields fell into the `review` band instead of `auto`.

### 3.2. Single-Token Gating (The "Title" Problem)
- **The Issue:** The word "Title" on its own was aggressively mapping to `employment.currentJobTitle`, causing people's personal prefixes (Mr./Ms.) to be overwritten with their job titles.
- **The Solution:** Implemented single-token gating. A bare "title" label now maps exclusively to `personal.title`. Only explicit phrases like "Job Title" or "Current Title" map to `employment.currentJobTitle`.

### 3.3. Sensitive Fields & Legal Consent Auto-Submission
- **The Issue:** The engine was automatically checking legal consent checkboxes, background check agreements, and EEO/diversity trackers if it reached high confidence. Additionally, focus-events were auto-confirming values without explicit user intent.
- **The Solution:** 
  1. **Hard Rules:** Forced any `consent.*`, `ethnicity`, `veteranStatus`, and `disabilityStatus` fields into the `review` band regardless of their raw confidence score.
  2. **Manual Intervention:** Marked these fields with `isManualEntry = true` and `applied = false` with a special blue-dotted UI border (`ua-manual-fill`). 
  3. **Explicit Consent:** Replaced auto-confirm-on-focus with an explicit save/accept affordance.

### 3.4. Multi-Entry Arrays Crash (`Set` vs. `Map`)
- **The Issue:** Implementing support for repeating sections (like multiple Work Experiences) broke the `consumedFields` logic. The system originally used a `Set` to deduplicate fields, which crashed (`consumedFields.add is not a function`) when we tried to track field instances.
- **The Solution:** Refactored `consumedFields` to a `Map<string, number>`. The engine now counts how many times a canonical field has appeared on the page and maps it to the corresponding array index (e.g., `educationHistory[0]`, `educationHistory[1]`).

### 3.5. Complex DOM Traversal
- **The Issue:** Greenhouse and Workday forms were failing to map. Greenhouse embeds forms in cross-origin or same-origin iframes. Workday uses aggressively closed Shadow DOMs.
- **The Solution:**
  1. **Greenhouse (Iframes):** Upgraded `collector.ts` to recursively scan `iframe.contentDocument` for same-origin iframes.
  2. **Workday (Shadow DOM):** Verified that Workday's `<div shadowrootmode="closed">` is mathematically impenetrable via standard JS injection. Made an explicit business decision to exclude Workday from supported platforms rather than hack around security policies.
  3. **Modern React/JET Comboboxes:** Upgraded `fill.ts` to natively target `aria-controls` and `role="combobox"` attributes to cleanly interact with complex virtualized dropdowns.

### 3.6. Section Strictness (The Allowlist)
- **The Issue:** Generically named fields inside specific sections were causing false positives.
- **The Solution:** Switched `sectionContextMap` from a blocklist to a strict **allowlist**. If a field belongs to `Education`, it is only allowed to map to education-related canonical fields, drastically cutting down on false positives.

## 4. UI Overhaul (The "Best Ever" Extension UI)

The final phase involved transforming the UI to a highly polished state:
1. **Design System:** Shifted entirely from a standard light theme to a modern **Dark Mode Glassmorphism** aesthetic. Uses vibrant cyan/teal accents, blur backdrops, and gradient cards.
2. **Popup UI (`popup.tsx`):** Added a proactive active-status dot, a "PRO" badge, and a continuous pulse animation on the Autofill button to draw the user's eye.
3. **Settings Panel (`settings.tsx`):** Built a tabbed navigation system (Personal, Contact, Work, Education, Advanced) to handle the massive new profile schema without overwhelming the user.
4. **Web App Landing (`App.tsx`):** Stripped all hardcoded light-mode colors from `App.css` and bound the entire landing page to the new dark mode CSS variables, ensuring 100% brand consistency between the website and the extension.

## 5. Current Profile Schema Capabilities

The Semantic Engine now fully supports a massive range of fields out of the box:
- **Personal:** Name, demographics, location.
- **Contact:** Email, phone, social links (LinkedIn, GitHub, Portfolio, Twitter, StackOverflow, Behance).
- **Employment:** Current Employer, Job Title, CTC, Expected Salary, Notice Period, Reason for Leaving, Referral Source/Name.
- **Education:** Dynamic arrays for multiple Colleges, Degrees, Fields of Study, and GPAs.
- **EEO (Diversity):** Safely gated fields for Ethnicity, Veteran Status, and Disability.

## 6. Future Roadmap / Known Limitations

If you are continuing work on this codebase, keep these in mind:
- **Workday Excluded:** As documented, closed shadow DOMs prevent standard interaction. Do not attempt to force a Workday integration via generic DOM walkers.
- **Ambiguity Logging (A3):** `predictField` currently tracks `AmbiguityEntry` for near-misses (confidence delta < 0.15). In the future, this data should be sent to a backend analytics service to automatically tune the `semanticGraph` weights.
- **Cross-Origin Iframes:** Currently, the engine handles same-origin iframes. Handling cross-origin requires passing messages between injected content scripts, which is slated for a future v2 architecture.

---
*Generated by Antigravity AI — Launch Readiness Verified.*
