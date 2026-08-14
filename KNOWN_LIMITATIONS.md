# Known Limitations (Backlog)

The following items from the original Hardening Audit were explicitly deferred to post-v1 to unblock a launch-safe version. They should be prioritized in the next sprint:

## 1. Full Alias Coverage Table
Only the highest-value Section 2 fields (`employment.currentEmployer`, `employment.currentJobTitle`, `employment.currentCTC`, `preferences.expectedCTC`, `consent.*`, `custom.freeText`) were implemented in v1. The following canonical fields and their aliases remain in the backlog:
- `education.gpa`
- `education.fieldOfStudy`
- `employment.reasonForLeaving`
- `employment.referralSource`
- `employment.referralName`
- `contact.twitter`, `contact.stackoverflow`, `contact.behance`

## 2. Shadow DOM Piercing (Workday & ATS Platforms)
We attempted to verify Shadow DOM compatibility against a live Workday instance. The findings confirm that Workday heavily utilizes **closed** shadow roots for its form inputs and components. 
- **Current Behavior**: Because the Shadow DOM mode is `closed`, the `.shadowRoot` property on these Web Components returns `null`. It is technically impossible to pierce a closed shadow root via standard JavaScript DOM traversal (`querySelectorAll`) running from an extension content script.
- **Limitation**: Universal Autofill **cannot** fill Workday applications or any platform utilizing closed shadow roots. This is a hard limitation of browser security models; we will not attempt a fake workaround. Users must apply manually on these platforms.

## 3. Iframes
- **Current Behavior**: The `collector.ts` engine operates only on the `document` it is injected into. It does not recursively traverse `<iframe>` elements. While cross-origin iframes are safely ignored (preventing crashes), any form fields located *inside* an iframe (such as external resume parsers or embedded SSO forms) are currently invisible to the engine.
- **Backlog Fix**: Expand the collector to search same-origin iframes, and inject the content script into all frames (using `all_frames: true` in `manifest.json`) to handle cross-origin form components.

## 4. ARIA Combobox Targeting
Complex dropdowns rendered via portals (e.g., Oracle JET, React Select, Workday custom lists) often divorce the visual listbox from the input element in the DOM tree.
- **Current Behavior**: If the element is not a standard `<select>`, `fill.ts` attempts to dispatch keyboard events or fuzzy match leaf nodes. On advanced enterprise forms, this is highly unreliable because the synthetic React/Angular event systems ignore simulated native browser events.
- **Backlog Fix**: Implement explicit ARIA targeting using `aria-controls` or `aria-owns` to find the exact portal container before fuzzy matching options, and potentially implement native setter hijacking to bypass React's event pooling.

## 4. Repeatable Multi-Entry Arrays
Forms often allow "Add another experience" or "Add another education".
- **Current Behavior**: The system uses `consumedFields` (a `Set`) to guarantee only the *first* instance of a canonical field is filled (preventing college #1 from overwriting college #2, but leaving college #2 blank).
- **Backlog Fix**: Expand the deduplication mechanism to support arrays (e.g., `education[0].college`, `education[1].college`).

## 5. Ambiguity Logging
- **Backlog Fix**: Implement logging of near-miss candidate pairs (where two semantic nodes score within `0.15` of each other) to a `disambiguation.log` array on the `AutofillSession` for post-hoc analysis and taxonomy refinement.

## 6. Full sectionContextMap Allowlist
- **Current Behavior**: The `sectionContextMap` currently only acts as a blocklist for the `references` and `emergency` section headings, preventing any fields within those sections from being mapped.
- **Backlog Fix**: The original spec called for a comprehensive *allowlist* per section (e.g., personal, contact, education, experience, diversity), restricting mappings to only specific prefixes allowed in that section. This full taxonomy gating is deferred.
