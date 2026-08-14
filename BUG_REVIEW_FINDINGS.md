# Universal Autofill — Line-Level Bug Review

Review only. No source files were modified. Files inspected: `src/engine/scoring.ts`, `src/engine/semanticGraph.ts`, `src/engine/fill.ts`, `src/engine/collector.ts`, `src/engine/scanner.ts`, `src/content-script/index.ts`, `src/engine/adapters/*.ts`, `src/engine/controls.ts`, `src/engine/intent.ts`, `src/engine/index.ts`, `src/engine/traversal.ts`, `src/storage/index.ts`, `src/shared/types.ts`.

Note: `content.js` exists only as the bundled artifact in `dist/assets/`; the authored MutationObserver/debounce logic lives in `src/content-script/index.ts` (500 ms) and `src/engine/scanner.ts` (200 ms quiet window / 3 s hard cap). There is no 300 ms window in the source; the "300 ms quiet window" in the brief does not match the current code.

Severity legend: **Critical** = wrong/dangerous data written or crash; **High** = frequent misfill or silent failure; **Medium** = edge-case misfill; **Low** = polish/robustness.

---

## scoring.ts

### C1 (Critical) — Unguarded `profile.customAnswers['default']` null deref ("Ghost Data")
```ts
case 'custom.answer':
  return profile.customAnswers['default'] ?? '';
```
`custom.freeText` right above uses the safe form `profile.customAnswers?.['default']`, but `custom.answer` does **not**. `ProfileRecord.customAnswers` is typed non-optional, but the "Ghost Data" corruption class is exactly the case where a persisted/decrypted profile is missing the field. `getProfile()` in `storage/index.ts` deep-merges `customAnswers`, but any code path that constructs a `ProfileRecord` from raw/imported/legacy data (or a test/e2e caller passing a partial object) will throw `TypeError: Cannot read properties of undefined (reading 'default')` and abort the entire prediction pass.
**Fix:** `return profile.customAnswers?.['default'] ?? '';` (mirror the `custom.freeText` branch). See also C6 for a broader runtime-validation guard.

### H1 (High) — `resolveAnswer` assumes required string fields are always present
```ts
case 'personal.fullName': return profile.fullName;
case 'contact.email':     return profile.email;
case 'contact.phone':     return profile.phone;
```
`fullName`, `email`, `phone` are non-optional in the type but there is no runtime guarantee. If a corrupted/partial profile has them `undefined`, `hasAnswer()` calls `Boolean(undefined)` → `false` (safe), but downstream `profile.fullName?.split(' ')` in `personal.firstName`/`lastName` relies on optional chaining while these three do not, and `contact.phoneCountryCode` does `profile.phone?.match(...)` (guarded) — the inconsistency means a bad profile fails in some branches and silently blanks in others.
**Fix:** normalize all reads to optional chaining + `?? ''`, and validate the profile once at the boundary (C6).

### H2 (High) — Label-token boost (+30) can let a misleading `<label>` over-dominate correct signals
`semanticGraph.ts › lookupSemanticNode`:
```ts
} else if (containsWholePhrase(textTokens, candidateTokens)) {
  score += candidateTokens.length * 8;
  if (containsWholePhrase(labelTokens, candidateTokens)) {
    score += 30; // strongly prioritize label matches
  }
}
```
`labelTokens` falls back to `textTokens` when no explicit label is passed (`const labelTokens = label ? ... : textTokens;`). In `scoring.ts › inferCanonical`, `lookupSemanticNode(text, label, ...)` is called with `label = context.label || context.placeholder || context.ariaLabel || context.nameAttr || context.idAttr`. So a **generic/misleading label wins the +30** even when the *placeholder* or *nearbyText* carried the correct, more specific signal — the opposite of the intended City-vs-Postal fix. Example: a field labeled just `"Location"` (matches `address.currentLocation`, 1 token ×8 +30 = 38) sitting next to nearbyText "Postal code / ZIP" cannot be overridden because the postal aliases are multi-token but not in `labelTokens`. The label alone dominates.
**Fix:** Weight `labelTokens` boost by specificity (e.g. only add +30 when `candidateTokens.length >= 2`, or scale it `candidateTokens.length * k`), and/or compute a competing score for the best non-label signal and require the label winner to beat it by a margin. At minimum, make the boost proportional so a 1-token generic label can't outweigh a 3-token exact placeholder match.

### H3 (High) — Tie-breaking is non-deterministic-by-array-order, not by specificity
```ts
if (score > bestScore) { best = node; bestScore = score; }
```
Ties keep the **first** node encountered in `semanticGraph` array order. Because scores collide easily (e.g. two nodes each matching a single shared 1-token alias → both `8`, or both `8+30`), the winner is decided purely by declaration order in the array, not by any semantic priority. This is fragile: reordering the graph (or adding a node) silently changes predictions. Concretely, `address.currentLocation` ("location") and `address.currentCity` (alias "work location", "job location") can tie, and the earlier-declared node wins regardless of context.
**Fix:** On a tie, break deterministically by a real signal — longer matched phrase length, more matched aliases, or an explicit `priority` field on `SemanticNode`. Track `bestMatchedLen` alongside `bestScore` and prefer the longer phrase.

### M1 (Medium) — `aliasBoost` MAX + `semanticMatch` + `enumBoost` can push non-exact matches to `auto` band
```ts
let confidence = 0.45 + ruleBoost + aliasBoost + enumBoost + semanticMatch;
if (isSemanticMatch && !isExactAliasMatch && enumBoost === 0) {
  confidence = Math.min(confidence, 0.80); // cap
}
```
The 0.80 cap is bypassed whenever `enumBoost > 0`. `enumBoost` includes `yesNoBoost` (0.08) which fires for **any** field whose options contain yes/no/true/false — extremely common. So a non-exact semantic match (e.g. "Spouse First Name" → `personal.firstName`) on a field that happens to be a yes/no control escapes the review cap and can reach `auto` (≥0.85) once `ruleBoost 0.12 + aliasBoost + semanticMatch 0.18` accumulate. The cap's own comment says it should only be bypassed by a "highly-specific independent signal," but `yesNoBoost` is the opposite of specific.
**Fix:** Exclude `yesNoBoost` from the cap-bypass condition — bypass only when `optionBoost > 0` (real expected-option overlap), not the generic yes/no presence.

### M2 (Medium) — `custom.answer` reads `profile.customAnswers['default']` twice with divergent guards
Two `custom.*` cases return the same underlying value but one is guarded (`?.`) and one is not (see C1). Even after fixing C1, having both `custom.answer` and `custom.freeText` resolve to the identical `customAnswers.default` means the disambiguation/consumedFields logic can double-consume the same answer for two different canonical fields. Consider whether these should share storage or be distinct keys.

### M3 (Medium) — Ambiguity `delta` uses a different scoring formula than the winner
```ts
const delta = confidence - (0.45 + runnerUpScore);
```
`confidence` is built from the MAX-based `aliasBoost` (+ enum + semantic + rule), but `runnerUpScore` is a hand-rolled **sum** of three `textScore*weight` terms with different weights (0.7/0.14/0.12) and no `semanticMatch`/`ruleBoost`/`enumBoost`. The two numbers are not on the same scale, so `delta < 0.15` flags ambiguity inconsistently — it will under-report ambiguity for the winner's inflated `semanticMatch`/`ruleBoost` and can produce **negative** deltas (runner-up "beats" the winner on this partial formula) that always trip the ambiguity flag.
**Fix:** Compute runner-up with the same `predictField` scoring routine (factor the scorer into a helper that takes the needle set), or compare raw pre-band scores for both.

---

## semanticGraph.ts

### H4 (High) — `normalizeSemantic` filler-strip only removes a fixed leading set; many placeholder phrasings slip through
```ts
v = v.replace(/^(please\s+)?(enter\s+)?(your\s+)?/, '').trim();
v = v.replace(/^(type\s+)?(your\s+)?/, '').trim();
v = v.replace(/^(select\s+)?(your\s+)?/, '').trim();
v = v.replace(/^(provide\s+)?(your\s+)?/, '').trim();
v = v.replace(/\s+here$/, '').trim();
```
Problems:
1. **Only one prefix family is stripped per call effectively**, and only *leading*. Common real placeholders that survive: `"e.g. John Smith"`, `"ex: john@x.com"`, `"eg. 560078"`, `"i.e. ..."`, `"kindly enter ..."`, `"please provide your ..."` where `please` and `provide` are in different regexes but the ordering means `"please provide your name"` → first regex strips `please ` (only `please\s+` optional group, but `enter`/`your` groups don't match `provide`) leaving `"provide your name"`, then the 4th regex strips `provide your` → `"name"` — OK; but `"please type your full name here"`: regex1 strips `please ` → `"type your full name here"`, regex2 strips `type your ` → `"full name here"`, last strips ` here` → `"full name"` — OK. However `"enter your name below"`, `"your full name*"` (asterisk already gone via `normalize`), `"tell us your city"`, `"what's your city"` are NOT stripped and won't equal the alias.
2. Because it fails to reduce these to the bare alias, `isExactAliasMatch` in `scoring.ts` returns false, so the **0.80 confidence cap is applied** even though the placeholder was effectively an exact match — correct fills get demoted to `review` instead of `auto`.
3. Trailing filler other than `here` (`"...below"`, `"..."`, `"(optional)"`) is never stripped.
**Fix:** Replace the brittle prefix chain with a tokenized stop-word filter that removes a set of leading/trailing filler tokens (`please, kindly, enter, type, select, provide, tell, us, your, the, eg, ex, ie, below, here, optional`) and `e.g.`/`i.e.` patterns, then compares the residual tokens. Do it in a loop until stable, not as fixed sequential replaces.

### M4 (Medium) — `normalize` collapses `+` so `@twitter`/`+91` semantics are lost at graph level
`const normalize = (v) => v...replace(/[^a-z0-9]+/g, ' ')...`. Alias `'@twitter'` normalizes to `'twitter'` (fine) but any alias/label relying on symbols (e.g. a `+`-prefixed country code cue) is flattened. This is mostly benign for the graph but note it interacts with the fill.ts country-code heuristic (see M6): the graph can never see `+91` as a distinct token.

### L1 (Low) — Section allowlist `email address` special-case is narrow
```ts
if (sectionKey === 'address' && containsWholePhrase(sectionTokens, ['email', 'address'])) continue;
```
Only guards the literal phrase "email address" inside an `address`-matched section. A section heading like "Email & Contact Address" tokenizes fine, but "Contact / Email" then a separate "Address" section is unaffected. Low impact but the special-case is a smell indicating the section gate is heuristic.

### L2 (Low) — Duplicate alias `'referred by'` across `employment.referralSource` and `employment.referralName`, and `'referral'` listed twice within referralSource
`referralSource.aliases` contains `'referral'` twice and `'where did you hear'` twice. Harmless (Set-dedup happens in scoring via `new Set`, but not here at lookup) yet it inflates nothing and hides intent. `'referred by'` appears in `referralSource`, `referralName`, and as a negativeKeyword on `personal.fullName` — a field labeled "Referred by" will tie between the two referral nodes (see H3 tie-break).

---

## fill.ts / adapters

### C2 (Critical) — Native setter injection has no null/undefined guard in `setNativeValue`
```ts
function setNativeValue(element, value) {
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), 'value')?.set;
  setter?.call(element, value);           // silently no-ops if setter missing
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
}
```
The `?.` means that when the prototype has **no `value` setter** (custom elements, some shadow-DOM web components, exotic inputs) the value is **never set**, yet `input`/`change` still fire and `applyControlValue` returns `true`. The result is a **false-positive fill**: the field stays empty but is reported as applied. `nativeText.ts` and `nativeSelect.ts` correctly fall back to `el.value = ...` when the setter is missing; `setNativeValue` (used by the combobox and select-native-value paths in `fill.ts`) does not.
**Fix:** mirror the adapter pattern:
```ts
if (setter) setter.call(element, value); else (element as any).value = value;
```
and only dispatch/return success after confirming assignment where possible.

### H5 (High) — Dispatched `input`/`change` are insufficient for masked / keydown-driven inputs
Across `setNativeValue`, `nativeText.apply`, `nativeSelect.apply` only `input` + `change` are dispatched. Masked-input libraries (Cleave, react-input-mask, iMask) and some frameworks reconcile on `keydown`/`keyup`/`beforeinput`/composition events, not on a programmatic `input`. Consequences: masked phone/date fields either reject the value (field ends up empty — partly mitigated by the `nativeText` "smart phone fallback") or accept it unformatted and then the site's own mask overwrites it on the next keystroke. `ariaCombobox.apply` *does* send `keydown`/`keyup`, showing the team knows this — but the plain text path does not.
**Fix:** For text inputs, additionally dispatch `beforeinput` and a `keydown`/`keyup` pair (or use `InputEvent` with `inputType: 'insertText'`) so mask libraries run. Verify post-value in `verify()` (already done in `nativeText`) and treat mask-mangled values as `verification_failed`.

### H6 (High) — Country-code stripping heuristic misfires for other prefixes and for `+91` appearing elsewhere
`predictControls`:
```ts
const maxLenAttr = el.getAttribute('maxlength');
if (maxLenAttr && parseInt(maxLenAttr,10) > 0 && parseInt(maxLenAttr,10) <= 12) shouldStrip = true;
else if (el.maxLength > 0 && el.maxLength <= 12 && el.maxLength !== 524288) shouldStrip = true;
...
const wideContext = contextNode.textContent || '';
if (/\+\d{1,4}/.test(wideContext)) { shouldStrip = true; }   // ← any +NNN anywhere in 3 ancestors
```
And in `nativeText.apply`:
```ts
} else if (digits.length === 12 && digits.startsWith('91')) { digits = digits.slice(2); }
else if (digits.length === 11 && digits.startsWith('1')) { digits = digits.slice(1); }
```
Problems:
1. The wide-context regex `/\+\d{1,4}/` matches **any** `+`-number in the surrounding DOM — e.g. "+1 more", "up to +5 years", a "+971" belonging to a *different* field, or price "+₹100" (won't match) — and strips the profile's own country code even when the field wants the full international number. The comment claims it looks for a country-code dropdown but the test is far too loose.
2. Stripping is keyed on `countryCode = profile.phone.match(/^(\+\d{1,4})/)` — fine — but the `maxLength <= 12` rule strips for *any* country code, so a `+1`/`+971` user with a 10-digit local number in a `maxlength="12"` field gets the correct behavior only by luck; a `+971` (3-digit code + 9-digit number = 12) hitting `maxlength=12` will strip and overflow differently.
3. The `nativeText` fallback hardcodes `91`→slice(2) and `1`→slice(1) by **digit length** (12/11), so a `+44`, `+61`, `+971` number that lands as 12 digits and *happens to start with 91* would be wrongly truncated; and non-India/US codes have no fallback at all.
**Fix:** Detect a sibling country-code `<select>`/combobox explicitly (by canonical field `contact.phoneCountryCode` in the same field group, which `hasCountryCodeField` already computes globally but not *locally*), and strip the *actual* `countryCode` string only, never a length-based guess. Replace `/\+\d{1,4}/` broad scan with a scoped check for a country-code control adjacent to this input.

### H7 (High) — `applyConfirmedFills` operator-precedence bug in the success/consume guard
`predictControls`:
```ts
if (!diagnosticReason && (band === 'auto' || band === 'review') || isManualEntry) {
  consumedFields.set(canonicalField, instanceIndex + 1);
}
```
`&&` binds tighter than `||`, so this parses as `(!diagnosticReason && (band==='auto'||band==='review')) || isManualEntry`. That means **every** manual-entry field (all `consent.*` except communications, and `custom.freeText`) increments `consumedFields` **regardless of whether it was skipped or had no answer** — while a field that *was* filled but had a `diagnosticReason` set does not consume. The multi-instance indexing (employment/education entry #2, #3) is driven by `consumedFields`, so this mis-consumption shifts which history entry maps to which field on pages with repeated sections.
**Fix:** Parenthesize the intended logic and decide explicitly, e.g.:
```ts
if (isManualEntry || (!diagnosticReason && (band === 'auto' || band === 'review'))) { ... }
```
only if that is truly intended — but more likely manual/skipped entries should NOT consume an index. Clarify and test.

### H8 (High) — `applyConfirmedFills` is `async` but the undo stack stores `previousValue` incorrectly for comboboxes and never awaits combobox resolution
```ts
const applied = adapter.apply(...);          // combobox apply is fire-and-forget (setTimeout polling)
if (applied) {
  const verification = await adapter.verify(...);  // combobox verify waits 2600ms
```
`AriaComboboxAdapter.apply` returns `true` synchronously after scheduling `setTimeout` polling that can run for **2.5 s**, while `verify` waits 2600 ms then blurs. But the *option-click* that actually sets the value happens inside the polling `setTimeout`, which is **not tied to any promise** — if the field's DOM node is replaced (SPA re-render) between apply and the delayed click, the click targets a stale element and silently fails, yet the outer flow already `await`ed verify and may report `applied_unverified`. There is no cancellation. Also `prevValue = el.value` is captured before apply for undo, but for a combobox the "value" the user sees is often a rendered chip, not `el.value`, so undo restores the wrong thing.
**Fix:** Make combobox `apply` return a promise that resolves after the option is actually clicked (or times out), and have `applyConfirmedFills` await it. Capture undo state per control-kind.

### H9 (High) — Unhandled rejection risk: `chrome.runtime.sendMessage` and message handler swallow errors inconsistently
`content-script/index.ts`:
```ts
void chrome.runtime.sendMessage({ type: 'DYNAMIC_FIELDS_AVAILABLE', count: ... });
```
`void`-ing a promise that can reject (e.g. "Extension context invalidated", no receiver) produces an **unhandled promise rejection** in the page context. Elsewhere the code uses `.catch(() => {})` (scanner.ts) — inconsistent. When the popup is closed, `sendMessage` rejects and this fires on every debounced mutation batch.
**Fix:** `.catch(() => {})` on every `sendMessage`, or a small `safeSend` wrapper.

### M5 (Medium) — Radio matching logs verbose `console.log` per candidate in production
`applyControlValue` radio branch logs `[UA Debug] Evaluating Radio Candidate` (including full `outerHTML`) for every candidate on every fill. This leaks form contents to the console and is a perf/privacy issue on large radio groups. Same for the gender-field debug log in `collector.ts › shouldSkipField` and several `console.log`s in scanner/collector.
**Fix:** Gate behind a debug flag.

### M6 (Medium) — `selectMatchingOption` numeric-range logic has ordering/─boundary bugs
`fill.ts`:
```ts
if (numbers && numbers.length >= 2) {
  if (targetNum >= numbers[0] && targetNum <= numbers[1]) return option;
}
```
Assumes `numbers[0] <= numbers[1]`. An option like `"5 to 1 years"` or a range written high-to-low, or one containing an unrelated leading number (e.g. `"Top 3: 10-20 employees"` → numbers `[3,10,20]`, uses `3..10`) produces wrong matches. Also `option.includes('<')`/`'>'`/`'+'` checks run on the **raw** option but `numbers` came from a regex on the raw option too — an option like `"< 2 yrs (2020)"` yields numbers `[2,2020]` and takes the `>=2` branch, not the `<` branch.
**Fix:** Parse explicit range patterns (`\d+\s*[-–to]\s*\d+`) deliberately, sort the bounds, and handle `<`/`>`/`+` before falling back to range.

### M7 (Medium) — `interactionTargets` sort relies on `Number(boolean)` and can double-activate
```ts
return targets.sort((a, b) => Number(isVisible(b)) - Number(isVisible(a)));
```
Sort by visibility is fine, but `setChoice` picks `interactionTargets(element)[0]` and `verifyAndRecover` later picks a *different* fallback target and dispatches activation again. On a control where both the label and the input are "visible" and both toggle the same state, the recovery path can toggle it **back off** (double-activation), the exact failure the `dispatchActivation` comment warns about ("Calling both a label and its input causes a double toggle").
**Fix:** In recovery, re-check state immediately before dispatching and never activate a target in the same label group as the first one.

### M8 (Medium) — `escapeAttributeValue` used in some querySelectors but not all
`collector.ts › getOptionTexts` builds `label[for="${item.id}"]` **without** escaping, while `fill.ts` and the adapters escape. An `id` containing quotes/backslashes/special CSS chars throws a `SyntaxError` in `querySelector`, aborting option collection for that field.
**Fix:** route all attribute-selector interpolations through `escapeAttributeValue` (or `CSS.escape`).

---

## collector.ts / scanner.ts / content-script

### H10 (High) — MutationObserver reconnect loop: filling mutates the DOM the observer watches
`content-script/index.ts › watchForDynamicFields`:
```ts
observer.observe(document.body, { childList: true, subtree: true });
```
It observes `childList`+`subtree` only (not attributes) — good — but `applyConfirmedFills` adds classes/inline `outline` styles and dispatches events that trigger framework re-renders (DOM node insertion), which the observer sees, fires the 500 ms debounce, calls `collectTargets()`, and can announce "new fields" that are just the re-rendered versions of already-filled ones. Because `fieldSignature` is content-derived (`field:id:name:...`), a re-render that swaps node identity but keeps id/name yields the **same** signature (good), but re-renders that change placeholder/aria-label (common with validation states like adding "(required)") produce a **new** signature → false "newly discovered" announcements → user re-triggers fill → more mutations → loop. The observer is started right after apply, so the apply's own trailing async mutations feed straight into it.
**Fix:** (a) disconnect during apply and reconnect after a settle delay; (b) ignore mutations whose only changes are within `.ua-auto-fill`/attribute noise; (c) key discovery on the element (WeakSet) not just the string signature.

### H11 (High) — Quiet-window observer watches `attributes: true`, guaranteeing it rarely goes quiet on live apps
`scanner.ts › waitForMutationQuietWindow`:
```ts
observer.observe(document.body, { subtree: true, childList: true, attributes: true });
```
Watching **all attribute changes** on the whole subtree means any animation, spinner, `aria-live` region, focus ring, or class toggle keeps resetting the 200 ms timer, so the scan almost always runs to the 3 s hard cap instead of settling — slow and, worse, the 15 s global cap in `performFullPageScan` can be hit on busy dashboards, returning partial fields.
**Fix:** Drop `attributes: true` (or filter to a small `attributeFilter`), keep `childList`+`subtree` which is what "new fields mounted" actually needs.

### M9 (Medium) — Visibility check misses `opacity:0` honeypots vs. legitimately hidden checkables, and virtualized/collapsed fields
`collector.ts › shouldSkipField`:
```ts
if (!isCheckable) {
  const style = window.getComputedStyle(element);
  if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return true;
  const rect = element.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return true;
}
```
Two issues:
1. **Honeypots:** the check treats `opacity:0` as hidden for non-checkables (skipped, good) but **explicitly exempts all checkables** from every visibility test. A spam-honeypot checkbox (`opacity:0`, off-screen) will therefore be collected and can be auto-checked → the exact anti-bot trap. Real hidden-but-styled checkboxes and honeypots are indistinguishable by this rule.
2. **Collapsed/virtualized:** a field inside a collapsed accordion often has `display:none` on an ancestor (caught) but a virtualized list item that is merely translated off-screen (`transform`, `position:absolute; left:-9999px`) passes `getBoundingClientRect` width/height > 0 and is collected as visible → misfill of off-screen rows.
**Fix:** For checkables, still reject `left/top` far off-screen or a parent honeypot pattern (`aria-hidden`, `tabindex="-1"`, name matching `honeypot|bot|url|website` traps). Add an `isInViewportish`/off-screen check using `getBoundingClientRect` position, not just size.

### M10 (Medium) — `getBoundingClientRect().width===0 && height===0` only; a `1x0` or `0x1` sliver passes
The size gate requires **both** dimensions zero. Fields hidden via `height:0;overflow:hidden` (width non-zero) are treated as visible and collected.
**Fix:** use `getClientRects().length === 0` (as `fill.ts › isVisible` does) for consistency, or check `width<=0 || height<=0`.

### M11 (Medium) — TreeWalker/shadow traversal does not cross into `<iframe>` shadow roots, and iframe scan re-runs `getDeepElements` but not the full `extractContext`
`getDeepElements` pierces `shadowRoot` recursively (good) but is called on `document`/`iDoc` separately. For same-origin iframes, `collectTargets` re-implements a **reduced** context extractor inline (only `label[for]`/closest label, no `getGroupLabel`, no heading detection, no `getBestParentText`), so fields inside iframes get materially worse labeling than top-document fields → lower confidence / misclassification. Also, nested iframes inside iframes are not recursed.
**Fix:** Extract the context-building into a document-scoped function reused for both roots; recurse into nested iframes.

### M12 (Medium) — Cross-origin iframe fields pushed with `kind: 'iframe'` but `predictControls` only special-cases it in `planControlFill`
`planControlFill` returns skip for `kind==='iframe'`, but the pushed control object also carries `outcome`/`diagnosticReason` that don't exist on `ControlTarget`; `predictControls` reads `field.control.element instanceof HTMLElement` on an `<iframe>` element (true) and proceeds. Works by luck; brittle typing (`as any` casts hide it).

### L3 (Low) — `generatedFieldSequence` is module-global and monotonically increasing across scans
Repeated scans of the same unmounted-then-remounted field that has no id/name/placeholder get a **new** `generated:N` id each time it loses its WeakMap entry (element GC'd), so preview→apply across a re-mount can mismatch. Rare, but the comment at top of file claims IDs "must survive repeated scans," which only holds while the element object is alive.

### L4 (Low) — `getSectionHeading` returns the first heading in the whole form
`container?.querySelector('h1, h2, h3, h4, legend')` grabs the **first** heading in the entire `<form>`, not the nearest section heading above the field. On multi-section single-`<form>` pages, every field gets the top-of-form heading as `sectionHeading`, which then drives the section allowlist gate in `lookupSemanticNode` and can wrongly block/allow fields.
**Fix:** Walk up to the nearest `fieldset`/`section` and take its own heading, falling back to the closest preceding heading sibling.

---

## Cross-cutting

### C6 (Critical) — No runtime validation of `ProfileRecord` (the "Ghost Data" guard is still missing)
`getProfile()` deep-merges over `createEmptyProfile()` defaults, which masks most corruption for the *popup* path, **but**:
- `predictControls`/`resolveAnswer` are also reachable from the E2E `window.postMessage('APPLY_AUTOFILL', { profile })` path (`content-script/index.ts`) with a **caller-supplied profile object that is never validated or merged**. A partial/hostile profile there hits C1/H1 directly.
- `decryptJson` returns `JSON.parse(...) as T` with no schema check; a tampered but decryptable blob yields arbitrary shapes.
There is no single choke-point asserting required strings exist and `customAnswers`/history arrays are the right type.
**Fix:** Add a `validateProfile(raw): ProfileRecord` that coerces/defaults every field (including `customAnswers ??= {}`, arrays default `[]`) and call it in `getProfile()` **and** at the `APPLY_AUTOFILL` message boundary before `predictControls`.

### M13 (Medium) — `experience.generic` canonical field is deprecated in types but `resolveAnswer` has no case for it
`CanonicalField` still includes `'experience.generic'` (for saved-session compat) but `resolveAnswer`'s `switch` has no branch → falls to `default: return ''`. Any restored session referencing it silently yields blank and `hasAnswer` returns false → skipped. Acceptable if intended, but there is no migration mapping it to `experience.years`.

### L5 (Low) — `createSessionId` uses `Math.random`; `crypto.randomUUID` is already used elsewhere
Minor: inconsistent ID generation; `Math.random().toString(36).slice(2,10)` can collide across rapid sessions.

---

## Priority summary
- **Critical:** C1 (unguarded `customAnswers['default']`), C2 (native setter no-fallback false-positive fill), C6 (no ProfileRecord runtime validation at the postMessage/decrypt boundary).
- **High:** H1, H2 (label +30 over-domination), H3 (order-based tie-break), H4 (filler-strip gaps → auto→review demotion), H5 (masked-input events), H6 (country-code heuristic misfire), H7 (`&&`/`||` precedence in consume guard), H8 (combobox async not awaited / bad undo), H9 (unhandled sendMessage rejection), H10 (observer reconnect loop), H11 (`attributes:true` never-quiet).
- **Medium:** M1–M13.
- **Low:** L1–L5.
