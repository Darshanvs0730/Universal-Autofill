# Universal Autofill — India-First Launch Blueprint and Antigravity Handoff

**Document status:** implementation handoff

**Scope:** product direction, launch UX, technical guardrails, commercial packaging, and an evidence-based build plan.

**Repository under discussion:** `/Users/darshan/Desktop/Extension`

**Important:** this document describes the verified state of the project as of the handoff. It is not permission to rewrite the extension, replace its existing engine, add a backend, collect user data, or make claims that have not been tested.

---

## 1. The product in one sentence

Universal Autofill should become an **India-first Application Passport**: a privacy-first Chrome extension that helps students and early-career applicants complete job forms accurately, transparently, and under their control.

It must not be positioned as a reckless “apply to 100 jobs automatically” bot. That positioning is crowded, produces low-quality applications, increases platform-account risk, and undermines the product’s strongest asset: trust.

The durable promise is:

> Apply faster without losing control. Your profile stays on your device; every sensitive answer stays yours.

The core outcome is not “more clicks.” It is **less repetitive data entry, fewer missed fields, better role-specific applications, and a clear record of what happened**.

---

## 2. Non-negotiable product principles

Every future feature, UI decision, monetization decision, and implementation must obey these principles.

1. **User remains the applicant.** The extension may discover, suggest, fill, verify, and organize. It must not submit an application, accept legal terms, answer sensitive demographic questions, or send messages without an explicit user action.

2. **No deceptive success states.** Setting a DOM value or dispatching an event is an attempt, not proof. The UI may say “verified,” “not verified,” “needs review,” or “could not be filled.” It must never say “filled successfully” unless the observable control state confirms it.

3. **Local-first by default.** A basic usable profile, core filling, review, and session history should work without an account and without transferring profile data to a server. If a future cloud or AI feature needs data, it must ask clearly and scope the request narrowly.

4. **Sensitive is review-only.** Legal agreements, marketing/SMS/WhatsApp consent, background checks, drug tests, disability, veteran status, ethnicity/race, gender/sex, national IDs, and similarly sensitive questions must never be batch-autofilled. They can be surfaced with a user-visible explanation and an optional explicit action.

5. **Accuracy before apparent coverage.** Do not turn every low-confidence match into an automatic fill. Missing a field is better than filling the wrong one. “Need review” is a valuable product state, not a defect to hide.

6. **Platform-neutral architecture.** Do not add `if Cisco`, `if Phenom`, `if Workday`, or CSS-class-specific hacks in core logic. If a recurring component pattern deserves specialized behavior, introduce a named, testable interaction adapter with capability detection and a generic fallback.

7. **Evidence over marketing.** Do not claim “works on every job site,” “100% accurate,” “AI verifies every form,” “secure/encrypted,” or “saves X hours” without repeatable evidence, definition, and a truthful scope.

8. **Indian students are not a single persona.** The product must accommodate freshers, final-year students, internship seekers, career switchers, off-campus applicants, campus-placement applicants, and early-career professionals. It should be useful even for applicants with no employment history.

---

## 3. Verified current technical state

The extension is a TypeScript/React/Vite Chrome Manifest V3 project. It has a popup, options page, background service worker, content script, local profile storage, a collector, semantic classifier, fill engine, session model, and Vitest tests.

### Existing architecture retained

| Layer | Current responsibility |
|---|---|
| Popup | Scans the active application form, previews planned fills, and applies the user-confirmed safe batch. |
| Options page | Presents review/history information and profile settings. |
| Background service worker | Gets/saves profile state, targets active tabs and frames, routes messages, and controls badges. |
| Content script | Collects fields from the page, performs predictions/fills, observes post-fill DOM changes, and maintains undo state. |
| Collector | Finds standard form controls, accessible ARIA controls, open Shadow DOM controls, and same-origin iframe controls. |
| Semantic/scoring engine | Maps context such as labels, nearby text, options, sections, IDs, and names to canonical profile fields with confidence bands. |
| Fill engine | Sets values on native controls, supports custom controls through interaction strategies, and records fill state. |
| Storage | Stores profile and session information locally. |

### Known hard platform boundaries

The following are browser-security or product boundaries, not bugs to conceal:

- A content script cannot inspect or manipulate a closed Shadow DOM through ordinary page JavaScript.
- Cross-origin iframe contents cannot be inspected directly by the parent frame. Extension injection and frame messaging may help where the extension has permission, but direct DOM access remains origin-limited.
- Synthetic events are not `isTrusted`. A website that deliberately requires trusted user activation or blocks automation cannot be reliably overridden with more event types.
- A “custom select,” custom radio, or custom checkbox may expose a state on an ARIA widget, a hidden native input, a parent label, or a sibling trigger. No single selector is universal.
- A virtualized page may unmount off-screen fields. Traversal can encourage rendering but cannot guarantee access to every application’s internal state.

No future implementer may claim to have solved these boundaries without a precise test case and real-world evidence.

---

## 4. Changes already implemented in this handoff

These changes have already been made and must be preserved unless an evidence-backed replacement is approved.

### 4.1 Collector and identity reliability

- Anonymous controls no longer rely only on the index of a scan. They receive a stable in-memory identity through a `WeakMap` for the lifetime of the mounted DOM node.
- This reduces preview-to-apply mismatches when a framework inserts a new field before another field.
- Label lookup is scoped to `element.ownerDocument`, so controls in same-origin frames resolve labels against their own document instead of the top document.
- Selector escaping was adjusted for compatibility with the existing test environment.

### 4.2 Bounded active traversal

- A user-initiated scan traverses the document scroller in bounded steps.
- The traversal yields briefly for lazy-rendering/IntersectionObserver work, caps the number of passes, and restores the initial scroll position.
- It **only discovers fields**. It does not silently apply values while scrolling.

### 4.3 Conditional and dynamic fields

- After a user-approved fill, a debounced `MutationObserver` watches for newly mounted fields.
- Newly discovered fields cause a notification/badge signal; they are not automatically filled.
- This supports common dependent behavior such as a State selector appearing after Country is chosen while preserving user confirmation.

### 4.4 Framework-agnostic checkbox/radio interaction

- Controls are modeled as `HTMLElement`s, not only native input elements, so ARIA controls can participate.
- The filler chooses a visible semantic target from associated labels, ARIA widgets, native inputs, or nearby siblings.
- It uses one activation path, specifically avoiding the old “click both label and input” double-toggle failure.
- Native input state has a controlled setter/event fallback when activation did not update it.
- A short verification/recovery step detects whether the observable `checked` or `aria-checked` state reached the intended result.
- The control receives a transient fill status: `pending`, `verified`, or `verification-failed`. The latter is logged and emits a custom verification event for later telemetry/UI handling.

### 4.5 User-flow improvements

- A new user with no minimally viable profile now sees a setup state rather than “no fields detected.” The minimum setup is name, email, and phone.
- The popup now separates the count of fields that are “safe to fill” from fields that “need review.”
- It hides skipped/unclassified fields from the normal batch list rather than making them look equivalent to safe fields.
- The main action is now “Fill N safe fields,” not a vague global autofill action.
- Programmatic fills are tracked separately from actual user edits. They are no longer mislabeled as user edits.
- The post-fill action asks the user to scan for new fields, which better fits conditional forms.
- The setting that offered to auto-check SMS/email/WhatsApp notifications was removed. Communication, legal, and diversity questions are stated as review-only.

### 4.6 Validation already completed

The project has passed, at the point of this handoff:

- `npm run check`
- `npm test` — **131 tests passed**
- `npm run build`

These checks prove type integrity, existing test behavior, and buildability. They do **not** prove every ATS page works. Live ATS validation remains necessary.

---

## 5. Product gap: what exists versus what should exist

The current extension is no longer merely “scan → predict → fill → stop,” but it is not yet a complete Application Passport.

| Capability | Current status | Product decision |
|---|---|---|
| Local candidate profile | Present | Keep; improve setup and India-specific fields. |
| Form discovery | Present, with bounded page traversal | Keep; add nested-scroll strategy only after measurement. |
| Open Shadow DOM | Present | Keep; do not promise closed-shadow support. |
| Same-origin iframe handling | Present | Keep; report inaccessible frames honestly. |
| Semantic field matching | Present, rules/context driven | Keep; add role-aware context before adding generative AI. |
| Custom check/radio interaction | Improved | Validate against real sites; evolve adapters by pattern, not vendor. |
| Native/select/combobox filling | Present but uneven | Add outcome verification and adapter tests. |
| Dynamic fields | Discover/notify only | Add explicit “rescan new fields” workflow. |
| Post-fill verification | Present for binary choices | Extend to text/select/combobox and user-visible proof. |
| Multi-step persistence | Missing | Build a local application session state machine. |
| Application history | Session model exists but UI is minimal | Build an applicant-owned tracker, local-first. |
| Role-specific profiles | Missing | Highest-value paid feature. |
| Resume selection | Profile stores resume URL only | Build explicit resume variants and manual upload handoff; do not pretend upload is universal. |
| India-specific answers | Partial | Build an Application Passport schema. |
| Pricing/entitlements | Missing | Design after value gates are built; no fake paywall. |
| Live ATS matrix | Missing | Must exist before public “supported sites” claims. |

---

## 6. Market position: Jobright comparison and unique wedge

Jobright publicly presents one-click autofill as part of a much broader job-search product that includes job discovery, matching, tracking, resume AI, and related career features. It emphasizes high-volume speed and broad ATS coverage. See its [autofill product page](https://jobright.ai/job-autofill) for the current public positioning.

The Indian market already contains multiple tools claiming some variation of AI autofill, auto-apply, India-first student targeting, application tracking, or Naukri/LinkedIn support. Examples include [Arzi](https://arzi.app/), [Fillix](https://fillix.in/privacy), and [Nxtreach](https://nxtreach.tech/). This means copying “AI autofill for students” is not enough.

### Do not try to win by copying Jobright

Do not make Universal Autofill a thin clone with:

- a generic job board before its core form quality is proven;
- aggressive auto-submission or mass application claims;
- vague “AI” badges on ordinary heuristics;
- impossible 100% accuracy claims;
- a huge dashboard before the extension’s application moment is excellent;
- US-first terminology and profiles that feel foreign to Indian applicants.

### The differentiator to build

Universal Autofill should own four ideas together:

1. **Indian Application Passport.** A reusable profile deliberately modeled for Indian students and early-career applications, not a repackaged US résumé form.
2. **Proof Mode.** The extension distinguishes detected, planned, applied, verified, failed, inaccessible, and review-required states. Reliability becomes visible.
3. **Role-aware profiles.** Users choose a profile/resume/answer set for a target role before filling. The job form receives answers appropriate to that role rather than one generic identity.
4. **Applicant control.** No application submission, legal agreement, or marketing consent is automated. This makes the product more trustworthy for students, colleges, and parents.

The concise launch promise:

> **Your Application Passport for India. Fill forms faster, keep sensitive answers in your control, and know exactly what was accepted.**

---

## 7. India-first user model

### Primary launch persona: final-year student or recent fresher

- Applies to internships, graduate trainee roles, entry-level jobs, off-campus drives, and company career pages.
- Has multiple profiles: e.g., frontend developer, data analyst, QA, or general internship.
- Re-enters college, branch, graduation date, CGPA, projects, links, location, notice period, and authorization details repeatedly.
- May have no formal employment history, so “experience-first” onboarding is a poor fit.
- Is cost-sensitive, often pays with UPI, and values a simple annual student plan more than a high monthly subscription.
- Fears incorrect answers and account/platform problems more than they want a fully autonomous bot.

### Secondary personas

- **Internship seeker:** needs course/year/availability/project details and a concise portfolio/resume selection flow.
- **Early-career professional:** needs notice period, current CTC, expected CTC, current employer, and work authorization; must control sensitive financial answers.
- **Career switcher:** needs multiple role profiles and answer variants, not duplicated browser profiles.
- **Placement-cell partner:** needs a non-invasive tool with privacy assurance and no mass-application behavior.

### India-specific Application Passport fields

Do not add every field immediately. Start with fields that are high-frequency, user-controlled, and semantically defensible.

**Identity and contact**

- Full, first, middle, last, and preferred name
- Email, primary phone with country code, city, state, PIN code, country
- LinkedIn, GitHub, portfolio, coding profile links

**Education**

- Institution, university, degree, specialization/branch, course type, CGPA/percentage, graduation month/year, start/end dates
- Class 10 and Class 12 details only as an optional structured section after evidence shows enough portals need them
- Backlog/arrears count and “cleared all backlogs” only as review-required answers, because wording and user circumstances vary

**Career and availability**

- Fresher/experience level, years of experience, current employer/job title where applicable
- Current location, preferred locations, willing to relocate, work mode, notice period, internship availability, start date
- Expected CTC/salary range only in review mode by default

**Role profile content**

- Target role label
- Selected résumé variant
- Selected project highlights
- Role-specific skills
- Role-specific cover-letter paragraphs / short answers, never generated or sent automatically without review

**Do not store by default**

- Aadhaar number, PAN, passport, bank information, OTPs, passwords, social-security/national IDs, government IDs, credit information, health data, or any file contents beyond what the user explicitly chooses for a feature.

---

## 8. The launch user journey

This is the product flow to implement. Keep it compact; the popup is a quick utility, not a dashboard squeezed into a small window.

### Journey A: First-time setup

1. User installs the extension.
2. Popup says: “Your profile is not ready yet.” It explains that name, email, and phone are required, data remains local, and sensitive answers stay under review.
3. User opens setup.
4. Setup uses a short completion bar and starts with **Identity**, **Contact**, and **Education**, not work experience.
5. The user may skip advanced sections. Completion should say “Ready for basic forms” rather than block use.
6. User creates an optional first role profile, such as “Frontend Internship.”
7. The product explains one behavior in plain language: “Open an application, scan it, review anything sensitive, then fill safe fields.”

**Acceptance criteria**

- A user can reach a usable basic profile within three minutes without supplying a résumé URL, employer history, gender, consent preference, or salary.
- A fresher does not see an empty work-history form as the primary setup task.
- The UI never implies that profile completion is required for fields that are optional.

### Journey B: Opening a job application

1. User opens a supported or unknown job application page.
2. The popup identifies the selected active role profile and provides a one-click way to switch it.
3. User clicks Scan. The extension traverses bounded content, discovers fields, predicts mappings, and does not mutate the form.
4. The popup presents three concise groups:
   - **Safe to fill:** high-confidence, non-sensitive answers.
   - **Review before filling:** uncertain, sensitive, consent, diversity, or financial answers.
   - **Unavailable / unsupported:** cross-origin frame, inaccessible shadow boundary, unsupported control, no answer, or low confidence. Show this only through a “Details” expansion, not as visual clutter.
5. User clicks “Fill N safe fields.”
6. The extension applies and verifies where it can.

**Acceptance criteria**

- The word “autofill” is never used as an implication of submitting an application.
- The primary action names the exact safe-field count.
- Uncertain fields do not mix with safe fields.
- A basic user can understand the safety distinction without reading a help center article.

### Journey C: Conditional fields and custom controls

1. A filled Country field causes a State control to appear, or an answer reveals an additional field.
2. The DOM observer finds the new control but does not mutate it.
3. The badge/popup communicates: “2 new fields are ready to scan.”
4. User clicks rescan, sees a new plan, and again explicitly initiates fill.
5. If a custom checkbox/radio cannot be verified, the product displays “Could not confirm this answer—please check it before continuing.”

**Acceptance criteria**

- No mutation observer is allowed to create a hidden auto-fill loop.
- Each conditional rescan retains the same active role profile and does not overwrite fields manually edited by the user.
- A verification failure never appears in an affirmative success count.

### Journey D: Review and application memory

1. After a fill, the options page shows a proof-oriented result, not a generic confidence dashboard.
2. Each field carries a human-readable state: Verified, Applied but not verified, Needs review, Not attempted, Unsupported, or User edited.
3. User may correct an answer, choose “do not reuse for this role,” or save an approved answer pack choice.
4. The session is associated with the job page URL/title/domain, active role profile, timestamp, and status chosen by the user (Draft, Applied, Interviewing, Rejected, Offer). No claim that an application was submitted is automatic.

**Acceptance criteria**

- “Applied” in the tracker means the user explicitly marked it applied or the UI has an independently verified success page; it cannot be inferred from filled form fields.
- Session and history UI remains local-first in the initial release.

---

## 9. What to build next: priority roadmap

The order below is deliberate. Do not jump to billing, a job board, or generative AI until the safety/reliability steps are sound.

### Phase 0 — Launch reliability and truthfulness

**Goal:** turn the existing engine into a product that can make limited, honest launch claims.

Build:

1. A structured `FillOutcome` model for every attempted field:
   - `discovered`
   - `planned`
   - `skipped`
   - `attempted`
   - `applied_unverified`
   - `verified`
   - `verification_failed`
   - `unsupported`
   - `inaccessible`
   - `user_edited`

2. Verification adapters for:
   - text/textarea: normalized value is observable after an animation-frame delay;
   - native select: expected option value remains selected;
   - native radio/checkbox: `checked` remains desired;
   - ARIA radio/checkbox: `aria-checked` remains desired;
   - combobox: use an observable selected label/value when a known pattern exposes it; otherwise return `applied_unverified`, not `verified`.

3. A live compatibility test harness and matrix. Begin with explicit locally-owned test pages and manually tested portals. Record:
   - domain/platform (when known), date, browser version, extension version;
   - test scenario and field control type;
   - detected/planned/applied/verified counts;
   - visible failures and screenshots/DOM evidence where allowed;
   - whether input was native, ARIA, custom wrapper, open shadow root, same-origin frame, cross-origin frame, or inaccessible.

4. A truthful compatibility UI:
   - “High compatibility” only after a defined tested pattern;
   - “Custom controls detected—review after filling” for unknown controls;
   - “Part of this form is in an inaccessible frame” where relevant;
   - never a global “works everywhere” label.

5. Unit tests and local fixture pages covering native controls, labels/siblings, ARIA controls, open Shadow DOM, same-origin iframe, dynamic conditional fields, manual edits, and a custom-radio regression.

**Do not build in Phase 0:** hidden DOM scraping analytics, automatic form submission, a generic AI fallback, or vendor-specific if-statements.

**Definition of done:**

- Every application attempt has a visible final outcome state.
- No verification failure increments “filled/verified.”
- At least three representative fixture families have repeatable tests.
- A small manually maintained real-site matrix exists before public support claims.

### Phase 1 — India-first Application Passport

**Goal:** make profile setup useful for a fresher and reduce repeated Indian application data entry.

Build:

- A setup wizard with “Basic profile,” “Education,” “Preferences,” and “Optional advanced details.”
- A profile completeness indicator based on useful capability, e.g. “Ready for basic forms,” “Ready for most student applications,” not an arbitrary percentage.
- India-specific profile schema additions listed in section 7.
- A safe profile migration/defaulting strategy that retains existing `ProfileRecord` data.
- A profile field classification: safe-autofill, review-only, never-autofill.
- Copy explaining local-first storage and what is not stored.

**Definition of done:**

- An entry-level applicant can complete basic setup without employment history.
- Existing saved profiles do not break.
- Review-only choices remain review-only even if profile values exist.
- Semantic graph additions have golden tests with positive and negative contexts.

### Phase 2 — Role Profiles and résumé variants

**Goal:** eliminate the biggest weakness of generic autofill: one person applying to distinct roles with one generic profile.

Build:

- A new local model such as `RoleProfile`, containing name, target roles, preferred locations, work mode, salary/CTC preference, selected résumé variant reference, skills, project highlights, and approved answer packs.
- A role-profile picker in the popup before scan/fill. Persist the latest selection per domain only if the user can see and change it.
- A clear “Base profile + role profile” precedence system. Example: name and phone always come from base profile; selected skills/projects/answer packs come from active role profile; conflict must be shown rather than silently merged.
- A role-profile duplication workflow so users can start with “Software Internship” and clone it for “Data Analyst Fresher.”
- Manual résumé handling. The extension may select a stored file reference only where platform support and permission are clear. It must never promise universal file upload automation.

**Definition of done:**

- A user can use two role profiles in the same browser session without profile leakage.
- The popup visibly names the active profile at scan time.
- There are tests for field-precedence behavior and profile migration.

### Phase 3 — Proof Mode and Application Memory

**Goal:** make reliability and organization a paid-value foundation without pretending to be a job board.

Build:

- A robust field-outcome history for the current session.
- A local application log with manual statuses and notes.
- A “Review corrections” flow that lets users adjust a proposed answer and opt into saving a reusable mapping only when the context is clear.
- A multi-step state machine keyed by same-origin navigation/form identity. It should retain the active role profile and pending review state, but always recollect fields on a new step.
- Optional site/domain support notes sourced from evidence, never inference.

**Definition of done:**

- Page transitions do not cause automatic fill. They recover context and prompt the user to scan the next step.
- The user can see exactly which fields were verified, unverified, skipped, or corrected.
- No tracker status falsely says “Applied.”

### Phase 4 — Answer Packs and job-context assistance

**Goal:** help with repetitive short-answer fields while preserving authorship and review.

Build:

- User-authored or user-approved answer packs for availability, relocation, notice period, why-this-role, project summaries, and similar recurring questions.
- A visible source label: “From your Software Internship profile,” “Saved answer pack,” or “Needs your answer.”
- Job-context extraction only from the active page and only when necessary for a user-initiated suggestion.
- If AI is eventually used, show the data sent, ask consent at the moment of transmission, mark generated content as a draft, and never directly write generated long answers without review.

**Definition of done:**

- Every suggested short answer is editable before use.
- The product can distinguish a user-written saved answer from an AI-generated draft.
- No background job-description upload or hidden API call exists.

### Phase 5 — Monetization and launch operations

**Goal:** price for accumulated productivity, customization, and organization—not for basic safety.

Recommended initial plans, subject to payment/tax/legal validation:

| Plan | Indicative price | Included value |
|---|---:|---|
| Free | ₹0 | One base profile, safe manual autofill, review-only sensitive fields, limited monthly safe-fill scans, basic local history. |
| Student Pro | ₹149/month or ₹799/year | Unlimited safe fills, multiple role profiles, résumé variants, Proof Mode history, Application Memory, answer packs. |
| Placement Pro | ₹249/month or ₹1,299/year | Everything in Student Pro plus deeper history/analytics, priority compatibility feedback, and advanced role-profile organization. |

Consider a transparent early-supporter annual offer (for example ₹499) only if the included features are already delivered. Do not sell “lifetime” promises before costs, support burden, and feature scope are understood.

**Never paywall:** safe review, privacy controls, profile export/delete, basic local profile, explicit sensitive-field control, or fixing a supported portal defect.

**Possible launch channels:** student communities, coding clubs, placement coordinators, alumni groups, campus ambassadors, and focused cohorts such as final-year engineering students. Avoid buying users before the compatibility matrix and feedback flow are ready.

---

## 10. Pricing, ethics, and compliance guardrails

### Why the free plan must be genuinely useful

Students are skeptical of tools that become unusable at the moment of value. The free tier must demonstrate safe accurate fill on real forms. Its purpose is to establish trust and reveal the product’s control-oriented differentiator.

The paid tier should monetize:

- multiple role profiles;
- structured answer packs;
- deeper Application Memory/history;
- higher scan/fill volume only after reliability is established;
- advanced role-resume organization;
- premium support/compatibility feedback.

It should not monetize bypassing consent, auto-submitting applications, or hiding risk warnings.

### Required commercial work before accepting money

Do not implement a payment flow merely because a pricing table exists. Before launch, determine payment provider requirements, invoicing/GST treatment, refund policy, privacy policy, terms of use, Chrome Web Store policy compliance, support process, and entitlement security. This needs product/legal/business review outside the extension code.

### Trust copy requirements

Use simple language:

- “Your basic profile is stored on this device.”
- “We fill only the answers you approve.”
- “Legal, communication, and diversity questions stay for your review.”
- “We never submit applications for you.”

Avoid words such as “encrypted” unless a current, independently verifiable implementation and threat model support that claim. Avoid “AI-powered” when a capability is rules-based.

---

## 11. Technical design rules for the next implementation

### Preserve module boundaries

Do not bury new behavior in `fill.ts` or the popup. Keep responsibilities deliberate:

| Concern | Recommended module responsibility |
|---|---|
| DOM collection and control descriptors | `collector.ts` and control abstractions |
| Field semantics and canonical mapping | semantic graph, scoring, intent, aliases |
| Interaction behavior | an adapter registry, one adapter per control pattern |
| Verification | outcome/verification module independent from the UI |
| Traversal/mutations | bounded discovery service; never a blind filler |
| Profile + role profiles | local storage model and migration layer |
| Session/application memory | state machine and storage layer |
| Popup/options display | present existing outcomes; do not infer technical success |
| Telemetry | optional, consented, redacted, and separated from profile contents |

### Interaction adapter rule

If a special behavior is genuinely needed, create an adapter with:

- a clear name such as `NativeCheckableAdapter`, `AriaCheckableAdapter`, `NativeSelectAdapter`, or `AriaComboboxAdapter`;
- a `canHandle(control)` predicate based on semantics/attributes, not portal branding;
- an `apply(value)` operation;
- a `verify(expected)` operation;
- a structured diagnostic reason on failure;
- fixture and regression tests.

Do not add a portal name to an adapter unless a separate product decision creates an explicit vendor integration with an owned maintenance commitment.

### No automatic mutation loops

The correct loop is:

```text
User scan
  → bounded traversal
  → collect
  → predict
  → user approves safe batch
  → apply
  → verify
  → observer notices newly mounted fields
  → notify user
  → user chooses rescan
```

The incorrect loop is:

```text
observer notices a DOM change
  → blindly re-collect
  → auto-fill again
  → causes another DOM change
  → continues until the page is corrupted or user intent is overwritten
```

### Performance rules

- Debounce mutation work.
- Scope DOM walks to the affected root when feasible.
- Cap full traversal steps and stop at stable page height.
- Deduplicate controls by DOM identity.
- Do not repeatedly deep-scan every open shadow root on every minor mutation without evidence that it is needed.
- Capture redacted diagnostics only when user feedback/explicit telemetry permits it.

---

## 12. Testing and release gates

### Minimum automated test categories

1. Profile migration and role-profile precedence.
2. Semantic positives and adversarial negatives for every newly added canonical field.
3. Native text, textarea, select, checkbox, and radio fill/verify.
4. ARIA checkbox/radio/combobox detection and verification.
5. Label wrapping, `for` association, sibling-trigger, and visible-target selection.
6. Open Shadow DOM discovery.
7. Same-origin iframe discovery.
8. Cross-origin/inaccessible frame outcome reporting.
9. Dynamic conditional fields that are notified but not auto-filled.
10. User-edited field protection.
11. Preview/apply identity stability when controls are inserted/reordered.
12. Outcome result counting: verified cannot be inflated by unverified or failed fields.

### Manual live-test release matrix

Test real job applications only with authorized accounts and without submitting unless the tester intends to submit. Use a controlled test profile. Record evidence, do not speculate.

Minimum domains/patterns should include:

- a conventional native form;
- a React controlled form;
- a custom ARIA control form;
- an application with conditional fields;
- an open-shadow pattern if a legal test page is available;
- a same-origin iframe fixture;
- at least one common India-relevant job portal or company career page where authorized and accessible.

### Release gate

No public claim of broad support until:

- type check, test suite, and production build are green;
- the compatibility matrix is current;
- known unsupported/inaccessible states are visibly reported;
- no sensitive batch-fill regression exists;
- the first-run and active-profile flows are manually tested;
- the privacy and marketing copy exactly match actual behavior.

---

## 13. Product metrics that matter

Do not optimize solely for applications started or fields filled. Those can encourage unsafe behavior.

Track, locally or with informed consent where relevant:

- first profile completion rate;
- time to first safe fill;
- safe-fill plan acceptance rate;
- verification rate by control type;
- verification-failure rate by generic interaction adapter;
- rescan rate after conditional field notification;
- number of user corrections per canonical field;
- role-profile usage and switching;
- retained weekly active applicants;
- user-reported “saved time” only through an explicit survey, not invented metrics;
- paid conversion after users have received genuine repeated value.

Do not collect raw sensitive answer values in analytics. Aggregate and redact diagnostic data.

---

## 14. Antigravity operating instructions

Antigravity must treat this document as a requirements ledger, not as inspirational prose.

Before modifying anything, it must:

1. Read the repository structure and existing relevant code.
2. Read this document fully.
3. Create a requirement matrix that quotes each requirement in concise form, maps it to existing code, labels it `already-satisfied`, `needs-change`, `not-in-scope`, or `needs-owner-decision`, and names test evidence.
4. Report any contradiction between the document and actual code rather than guessing.
5. Ask for a product-owner decision when a requirement materially changes data collection, payment, external integrations, role-profile schema, or legal/privacy posture.

While implementing, it must:

- make small coherent changes;
- preserve unrelated user modifications;
- add/update tests with every behavior change;
- run type checks, tests, and the build after each coherent milestone;
- perform a visual UI check for user-flow work;
- use real external portals only for authorized manual verification;
- state unknowns as unknowns;
- never silently introduce auto-submit, automatic sensitive-answer acceptance, backend upload, analytics, or paid gating.

After implementing, it must run the fixed-point audit described in the companion prompt. A “100% complete” statement is only permitted when every in-scope checkbox is backed by a named file change and named test/manual evidence. It must separately list all external/live-site limitations that cannot be proven locally.

---

## 15. Explicitly out of scope unless separately approved

- Mass auto-apply or automatic application submission
- CAPTCHA bypassing
- Bypassing a portal’s anti-automation measures
- Collecting/distributing job listings as a new job board
- Uploading résumé files automatically across arbitrary sites
- Background profile synchronization to a cloud service
- Payment integration
- Sending personal data to any LLM/provider without an explicit product decision and consent design
- Claiming integration with an ATS/job platform without a tested maintained adapter
- Tracking an application as submitted without user action or independently verifiable success evidence

---

## 16. Final definition of “best” for this product

“Best” does not mean the largest feature list or the most aggressive automation.

Universal Autofill is best when a student can open a difficult application form and understand, in seconds:

- which role profile is active;
- which answers are safe to fill;
- which answers need their judgment;
- whether a custom form accepted the value;
- whether new conditional fields appeared;
- what could not be reached and why;
- how to continue without losing control;
- and what they have already worked on.

That is a meaningful and defensible product difference.

