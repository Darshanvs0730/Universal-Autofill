# Universal Autofill Project Summary
Version 1.0

## 1. What This Project Is

Universal Autofill is a local-first Chrome extension + companion website for universal form autofill.

The product exists to do one thing extremely well:
- understand forms
- map fields to canonical profile data
- autofill confidently
- let the user review and submit manually

It is not a job board, not a recruiter platform, not a resume builder, and not an auto-submit agent.

## 2. Core Product Goal

The core mission is:
> Fill every form correctly.

The product must:
- work on job application forms
- work on Google Forms
- work on Microsoft Forms
- work on custom company forms
- work on arbitrary HTML forms
- only act when the user clicks the extension and chooses Autofill
- never auto-submit
- never guess low-confidence answers
- never rely on brittle selectors alone

## 3. Locked Product Scope

We explicitly locked the product to autofill only.

### Not being built yet
- Resume builder
- ATS score checker
- Job tracker
- AI career coach
- Job search platform
- Browser automation agent
- Auto-submit flow
- Recruitment CRM

### Being built
- Universal autofill engine
- Website onboarding/profile setup
- Secure local storage
- Review and settings control surface
- Confidence-based field understanding

## 4. Product Philosophy

The product is designed around:
- accuracy first
- trust second
- privacy third
- maintainability fourth
- speed fifth

The user should:
- create profile once
- install extension once
- click Autofill forever

## 5. Architecture Overview

The system is split into two surfaces:

### Website
Used for:
- authentication
- profile management
- resume import
- billing
- settings
- privacy
- export/import
- API key management

### Extension
Used for:
- scanning the current page after user action
- understanding forms
- matching fields to profile data
- calculating confidence
- autofilling fields
- saving corrections
- review workflow

## 6. User Flow

### First-time user flow
1. User lands on the website
2. User signs up
3. User creates the master profile
4. User imports resume optionally
5. User reviews extracted data
6. User installs the extension
7. User connects the extension to the profile
8. User sees success/onboarding complete

### Daily user flow
1. User opens any form page
2. User clicks the extension icon
3. User clicks `Autofill`
4. Extension scans the page
5. Engine predicts field meanings
6. High-confidence fields fill automatically
7. Medium-confidence fields are highlighted for review
8. Low-confidence fields are skipped
9. User reviews if needed
10. User submits manually

## 7. App Flow

### Website flow
- landing page
- sign in / sign up
- profile onboarding wizard
- resume import screen
- profile dashboard
- billing page
- settings page
- extension install page

### Extension flow
- popup trigger
- background worker orchestration
- content-script page scan
- autofill engine execution
- review state saved locally
- options page for review/settings

## 8. Locked UX Rules

These rules are non-negotiable:
- manual trigger only
- no auto-detect on page load
- no auto-submit
- no low-confidence guessing
- no background filling without user action
- no data upload except optional NVIDIA calls for AI fallback
- user stays in control

## 9. Confidence System

The confidence system determines whether to:
- auto-fill
- fill and highlight for review
- ask the user
- skip completely

Current thresholds:
- `>= 0.95` -> auto-fill
- `>= 0.80` -> fill and mark for review
- `< 0.80` -> skip or ask for correction path depending on context

## 10. Intelligence Layer

The engine is built as a semantic form understanding engine.

### Layers
1. Rule engine
2. Semantic engine
3. Context engine
4. Confidence engine
5. Learning engine

### What it does
- maps labels like Phone, Mobile, Contact Number to the same canonical field
- understands nearby text and section headings
- handles choice fields like selects, radios, and checkboxes
- learns from user corrections locally

## 11. Canonical Profile Model

The app uses canonical profile fields like:
- personal.fullName
- contact.email
- contact.phone
- contact.linkedin
- contact.github
- contact.portfolio
- address.currentLocation
- address.currentCity
- address.country
- preferences.salary
- preferences.noticePeriod
- preferences.workMode
- workAuthorization.eligible
- visaStatus.required
- custom.answer

## 12. Features Already Built

### Product/UI
- premium light visual design system
- website landing/home mock
- onboarding sections on the website
- profile setup cards
- extension popup UI
- review panel UI
- settings UI
- dedicated options page
- buttons wired for Review Fields and Settings

### Extension runtime
- Manifest V3 setup
- background service worker
- content script
- popup bootstrap
- extension options page
- messaging bridge
- packaged icons
- build scripts

### Engine
- semantic graph
- intent classifier
- option resolver
- confidence scoring
- collector for field extraction
- fill pipeline
- learning/correction scaffolding
- validation helpers

### Storage/security
- IndexedDB local storage
- encrypted profile/session storage
- local secret derivation
- session persistence

### Testing
- semantic matching tests
- scoring tests
- prediction tests
- collector tests
- fill tests
- option resolver tests
- learner tests
- validation tests

## 13. Current Build Status

Verified successfully:
- `npm test` passes
- `npm run build` passes
- unpacked extension loads in Chrome
- popup renders in Chrome
- options page opens in Chrome
- warning about module preload was reduced/eliminated in the final packaging pass

## 14. Current Project Layout

Key directories/files:
- `src/app/` -> website shell
- `src/background/` -> service worker
- `src/content-script/` -> page scan handler
- `src/engine/` -> semantic autofill engine
- `src/extension/` -> popup/review/settings UI
- `src/options/` -> dedicated options page
- `src/shared/` -> types and messages
- `src/storage/` -> encrypted local storage
- `public/manifest.json` -> Chrome manifest
- `scripts/` -> build packaging scripts
- `dist/` -> build output for Chrome unpacked load

## 15. Packaging Flow

The build pipeline now outputs a Chrome-loadable extension bundle:
- `dist/index.html`
- `dist/extension.html`
- `dist/options.html`
- `dist/assets/background.js`
- `dist/assets/content.js`
- `dist/assets/extension.js`
- `dist/assets/options.js`
- `dist/assets/app.js`
- corresponding CSS/assets
- `dist/manifest.json`
- generated icons

## 16. Review Fields / Settings Behavior

Popup buttons:
- `Autofill` -> triggers background autofill flow
- `Review Fields` -> opens the dedicated options page
- `Settings` -> opens the dedicated options page

Options page behavior:
- Review Fields tab
- Settings tab
- status chips
- review stats
- action strip
- privacy/how-it-works panels

## 17. What Was Fixed During Development

- fixed test failures in the semantic and scoring pipeline
- improved confidence thresholds
- improved select/radio/checkbox logic
- improved collector field skipping
- encrypted local storage
- separated popup/options UX
- refined Chrome extension packaging
- fixed Chrome preload warning from the extension page

## 18. Current Product Positioning

The product feels like:
- a premium utility
- calm and precise
- local-first and privacy-aware
- manually triggered and trustworthy
- visually light, warm, and distinctive

## 19. What Remains For Future Work

Potential later work, not yet locked into MVP:
- smarter custom answer memory
- richer profile import/export
- live field correction learning on the options page
- site-specific template memory
- more robust edge-case handling for complex custom widgets
- real production telemetry/analytics if ever needed

## 20. Final Summary

This project is a universal form autofill extension with a companion website.

It is built to:
- understand fields semantically
- autofill accurately
- support choice controls
- keep the user in control
- remain local-first and privacy-aware

The MVP is implemented, tested, built, and Chrome-loadable.
