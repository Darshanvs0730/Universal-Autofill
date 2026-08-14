# Universal Autofill Product Spec
Version 1.0

## 1. Product Definition

Universal Autofill is a manual-trigger browser extension plus companion website that helps users fill web forms accurately across job applications, Google Forms, Microsoft Forms, and arbitrary custom forms.

The product exists for one purpose: complete forms correctly with minimal user effort.

The product is not a resume builder, job tracker, career coach, auto-submit agent, or recruitment platform.

## 2. Core Promise

- One profile setup.
- One manual click to start autofill.
- Accurate field understanding.
- Confidence-based fill behavior.
- User remains in control.
- No auto-submit.
- No background scanning on page load.

## 3. Product Scope

### In scope
- Web onboarding and profile management
- Resume import and extraction review
- Chrome extension popup trigger
- Field detection and semantic mapping
- Confidence scoring
- Autofill execution
- Review UI for ambiguous fields
- Local learning from corrections
- Optional NVIDIA API key for fallback reasoning
- Secure local storage and export/import
- Free and paid plans

### Out of scope
- Auto-submit
- Job board/discovery
- ATS scoring
- Resume tailoring
- Cover letters
- Interview coaching
- Job tracking
- Autonomous browser agent behavior
- Hidden or background filling

## 4. Target Users

### Primary
- Students and new grads applying to many roles
- Software engineers, product managers, designers, and other knowledge workers applying to jobs
- Users who value accuracy and trust over aggressive automation

### Secondary
- Power users who fill many forms across work, school, and applications
- Users who have multiple resumes or application personas

## 5. Success Metrics

- Field fill accuracy
- Wrong-fill rate
- User correction rate
- Autofill completion rate
- Review panel usage rate
- Retention after first successful autofill
- Conversion from free to paid
- Number of corrected mappings retained locally

## 6. Product Principles

- Accuracy first.
- Trust second.
- Privacy always.
- Speed only after correctness.
- Determinism before AI.
- AI only for ambiguity.
- User action required for every autofill session.
- No low-confidence guessing.

## 7. Plan Structure

### Free
- Same detection engine
- Same autofill accuracy
- Limited uses per day or week
- Manual trigger only
- Local profile
- BYO NVIDIA key if AI fallback is used

### Paid
- Unlimited autofills
- Multi-profile support
- Answer memory enhancements
- Sync across devices
- Faster workflows
- Priority feature updates
- Premium settings and templates

## 8. Primary Journeys

### New user
1. Visit website
2. Create account
3. Build profile
4. Import resume
5. Review extracted data
6. Install extension
7. Connect extension
8. Open any form
9. Click extension icon
10. Click Autofill
11. Review uncertain fields
12. Submit manually

### Returning user
1. Open form
2. Click extension icon
3. Click Autofill
4. Review only ambiguous items
5. Submit manually

## 9. Product Guarantees

- The product will never submit forms automatically.
- The product will never fill fields without user action.
- The product will never intentionally guess low-confidence answers.
- The product will never rely only on HTML IDs or names.
- The product will never expose sensitive data unnecessarily.
