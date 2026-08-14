# Universal Autofill Technical Architecture
Version 1.0

## 1. Purpose of This Document

This document describes the implementation architecture of the Universal Autofill product.

It is intended for development and maintenance. It explains:
- folder structure
- module responsibilities
- message contracts
- storage schema
- engine algorithms
- Chrome extension runtime flow

The architecture is designed to keep the product:
- local-first
- accurate
- conservative
- modular
- testable
- maintainable

## 2. High-Level System Architecture

The system is composed of:
- a website app for onboarding and profile control
- a Chrome extension popup for manual trigger
- a background service worker for orchestration
- a content script for page scanning and field collection
- a semantic engine for field understanding
- encrypted local storage for profile/session data
- a dedicated options page for review/settings

## 3. Folder Structure

Recommended project structure:

```txt
src/
  app/
    App.tsx
    App.css
  background/
    bootstrap.ts
    serviceWorker.ts
  content-script/
    bootstrap.ts
    index.ts
  content/
    siteCopy.ts
  engine/
    aliases.ts
    choice.ts
    collector.ts
    collector.test.ts
    controls.ts
    controls.test.ts
    fill.ts
    fill.test.ts
    index.ts
    intent.ts
    learner.ts
    learner.test.ts
    optionResolver.ts
    optionResolver.test.ts
    prediction.test.ts
    scoring.ts
    scoring.test.ts
    semanticGraph.ts
    semanticGraph.test.ts
    session.ts
    validation.ts
    validation.test.ts
  extension/
    bridge.ts
    bootstrap.tsx
    index.ts
    popup.tsx
    review.tsx
    settings.tsx
    ui.css
  options/
    App.tsx
    main.tsx
    options.css
  shared/
    messages.ts
    types.ts
  storage/
    encryption.ts
    index.ts
  styles.css
scripts/
  build-extension.mjs
public/
  manifest.json
index.html
extension.html
options.html
vite.config.ts
vitest.config.ts
```

## 4. Module Responsibilities

### 4.1 `src/app/`
Website shell and marketing/onboarding surface.

Responsibilities:
- hero page
- onboarding flow visualization
- profile setup screens
- status cards
- preview of extension/review surfaces

### 4.2 `src/background/`
Chrome service worker orchestration layer.

Responsibilities:
- respond to popup actions
- request page scans from content script
- run autofill pipeline
- store sessions
- handle profile read/write messages

### 4.3 `src/content-script/`
Injected runtime on web pages.

Responsibilities:
- scan current page when asked
- collect form fields
- report field contexts
- receive apply instructions
- avoid any background auto-execution

### 4.4 `src/engine/`
Semantic intelligence core.

Responsibilities:
- alias matching
- intent classification
- option resolution
- confidence scoring
- field collection helpers
- autofill decisions
- validation
- correction learning scaffolding

### 4.5 `src/extension/`
Popup UI and extension-side components.

Responsibilities:
- compact popup
- review cards
- settings cards
- runtime bridge
- extension styling

### 4.6 `src/options/`
Dedicated extension options/review/settings page.

Responsibilities:
- review workspace
- settings workspace
- tabbed control center
- action strip
- profile/privacy copy

### 4.7 `src/shared/`
Shared types and runtime contracts.

Responsibilities:
- canonical types
- message payload definitions
- response envelope types

### 4.8 `src/storage/`
Local storage and encryption layer.

Responsibilities:
- IndexedDB read/write
- profile storage
- session storage
- encryption/decryption
- secret generation

### 4.9 `scripts/`
Build packaging helpers.

Responsibilities:
- copy manifest to dist
- generate icons/placeholders
- prepare extension output

## 5. Message Contracts

All extension communication should use typed message objects.

### 5.1 Runtime messages
Defined in `src/shared/messages.ts`.

Current message types:
- `PING`
- `GET_PROFILE`
- `SAVE_PROFILE`
- `BEGIN_AUTOFILL`
- `SCAN_PAGE`
- `SCAN_PAGE_RESULT`
- `APPLY_RESULTS`
- `ANALYZE_FIELD`
- `FIELD_PREDICTION`
- `SESSION_COMPLETE`
- `SAVE_CORRECTION`

### 5.2 Message purpose

#### `PING`
Health check for runtime messaging.

#### `GET_PROFILE`
Fetch the encrypted local profile.

#### `SAVE_PROFILE`
Store the profile after setup changes.

#### `BEGIN_AUTOFILL`
Start the autofill flow from the popup.

#### `SCAN_PAGE`
Ask the content script to collect current page fields.

#### `SCAN_PAGE_RESULT`
Return scanned field targets and contexts.

#### `APPLY_RESULTS`
Instruct the content script to apply autofill decisions.

#### `ANALYZE_FIELD`
Request semantic prediction for one field.

#### `FIELD_PREDICTION`
Return the prediction for one field.

#### `SESSION_COMPLETE`
Mark a session complete and persist it.

#### `SAVE_CORRECTION`
Store a user correction into learning memory.

### 5.3 Response envelope
All responses should follow:

```ts
interface RuntimeResponse<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}
```

## 6. Storage Schema

Storage is local-first and encrypted.

### 6.1 IndexedDB database
- Database name: `universal-autofill`
- Object store: `kv`
- Version: `1`

### 6.2 Stored keys
- `secret` -> encryption secret
- `profile` -> encrypted profile blob
- `sessions` -> encrypted session list

### 6.3 Profile schema
Profile fields currently supported:
- id
- fullName
- email
- phone
- linkedin
- github
- portfolio
- currentLocation
- country
- salaryExpectation
- noticePeriod
- workMode
- workAuthorization
- visaStatus
- customAnswers

### 6.4 Session schema
Session fields:
- sessionId
- url
- createdAt
- results

### 6.5 Correction memory
The learning layer stores:
- site
- fieldSignature
- original prediction
- correctedValue
- createdAt

### 6.6 Encryption model
- secret is generated locally
- AES-GCM is used for encrypted JSON payloads
- secret is stored locally in IndexedDB
- no profile data is stored unencrypted

## 7. Engine Algorithms

### 7.1 Overall flow
1. collect form controls
2. extract labels and nearby text
3. normalize text
4. infer semantic meaning
5. classify intent
6. score confidence
7. resolve target answer
8. validate output
9. fill or skip
10. record session/corrections

### 7.2 Semantic graph
The semantic graph maps aliases to canonical fields.

Examples:
- phone / mobile / cell / contact number -> `contact.phone`
- github / github profile / developer profile -> `contact.github`
- location / current city / residence -> `address.currentLocation`
- salary / expected salary / compensation -> `preferences.salary`

### 7.3 Intent classifier
The intent classifier guesses the field family:
- identity
- contact
- location
- authorization
- compensation
- availability
- choice
- custom
- unknown

### 7.4 Option resolver
Handles:
- selects
- radios
- checkboxes
- yes/no questions
- work mode options
- sponsorship questions

It tries to find the best matching option from the available set using normalized string matching and boolean inference.

### 7.5 Confidence scoring
Confidence is derived from weighted evidence:
- exact/near-exact label match
- placeholder match
- aria-label match
- nearby context match
- section heading match
- option text match
- yes/no enum presence

The engine is conservative:
- if confidence is too low, it skips
- if an answer is missing, it skips
- if control type is unsupported, it skips

### 7.6 Validation layer
Before any fill, the engine checks:
- prediction exists
- answer exists
- confidence is above threshold
- control type is supported

### 7.7 Learning engine
When the user corrects a field, the correction record is stored locally and can be used later to improve matching confidence.

## 8. Chrome Extension Runtime Flow

### 8.1 Popup flow
1. user clicks extension icon
2. popup opens
3. user clicks `Autofill`
4. popup queries the active tab
5. popup sends `BEGIN_AUTOFILL` to the background worker

### 8.2 Background flow
1. receives `BEGIN_AUTOFILL`
2. loads profile
3. sends `SCAN_PAGE` to content script
4. receives scanned targets
5. passes fields to engine
6. generates results/session
7. stores session
8. sends `APPLY_RESULTS` back to content script

### 8.3 Content script flow
1. receives `SCAN_PAGE`
2. collects fields from the DOM
3. returns field targets and contexts
4. receives `APPLY_RESULTS`
5. applies autofill decisions to text/select/radio/checkbox controls where applicable

### 8.4 Options page flow
1. user clicks `Review Fields` or `Settings`
2. popup opens `options.html`
3. options page shows tabbed review/settings control center
4. review tab surfaces last run and correction actions
5. settings tab surfaces profile/privacy controls

## 9. Current Implementation Status

Implemented:
- Vite/React/TypeScript app shell
- MV3 extension scaffold
- popup UI
- options page
- encrypted local storage
- semantic engine
- confidence engine
- collector
- runtime messaging
- build scripts
- tests
- production build output

Verified:
- tests pass
- build passes
- unpacked extension loads in Chrome
- popup opens in Chrome
- options page opens in Chrome

## 10. Extension Build Outputs

Build generates:
- `dist/index.html`
- `dist/extension.html`
- `dist/options.html`
- `dist/assets/background.js`
- `dist/assets/content.js`
- `dist/assets/extension.js`
- `dist/assets/options.js`
- `dist/assets/app.js`
- CSS/assets
- `dist/manifest.json`
- icons

## 11. Safety Rules

The extension must never:
- auto-submit
- auto-run on page load
- guess low-confidence answers
- store profile data unencrypted
- send data anywhere except optional NVIDIA AI fallback

## 12. Future Extensibility

The architecture is intentionally modular so later work can add:
- better correction learning
- richer review state management
- more robust custom widgets
- site-specific calibrations
- multi-profile support
- richer export/import flows

## 13. Final Summary

The project is a modular, local-first, confidence-based universal autofill system.

It is architected to be:
- safe
- explainable
- extendable
- testable
- production-ready for MVP scope
