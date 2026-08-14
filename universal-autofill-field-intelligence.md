# Universal Autofill Field Intelligence
Version 1.0

## 1. Purpose

This document defines the semantic field understanding engine that powers the product.

The engine must understand what a field means, not merely what its HTML attributes say.

## 2. Canonical Profile Model

Every field maps into a canonical profile structure such as:
- personal
- contact
- address
- education[]
- experience[]
- projects[]
- skills[]
- links
- languages[]
- certifications[]
- preferences
- salary
- noticePeriod
- workAuthorization
- visaStatus
- customAnswers

## 3. Intelligence Layers

### Layer 1: Rule Engine
Fast deterministic matching.
Examples:
- autocomplete=email -> profile.email
- id contains phone -> profile.phone
- name contains linkedin -> profile.links.linkedin

Rules should be exact, fast, and terminal when confidence is sufficient.

### Layer 2: Semantic Engine
Map natural language aliases to canonical fields.
Examples:
- Phone, Mobile, Contact Number -> profile.phone
- GitHub, GitHub Profile, Repository URL -> profile.links.github
- Location, Current City, Residence -> profile.address.currentLocation

### Layer 3: Context Engine
Read surrounding context.
Signals:
- visible label
- placeholder
- helper text
- section heading
- preceding and following fields
- parent container
- page title
- URL
- ATS type
- form grouping

### Layer 4: Confidence Engine
Score the prediction.
Signals:
- rule match strength
- semantic similarity
- context support
- historical correction data
- site familiarity
- field type consistency
- agreement across multiple signals

### Layer 5: Learning Engine
Store local corrections and reuse them on future visits.

## 4. Signal Priority

The product should weigh evidence in this order:
1. known exact mappings
2. rule-based selectors
3. semantic aliases
4. context clues
5. historical corrections
6. AI fallback

## 5. Confidence Thresholds

- 95-100: autofill automatically
- 80-94: autofill and highlight for review
- 60-79: suggest or hold for review
- below 60: do not fill

## 6. Learning Records

Each correction should store:
- site domain
- field signature
- visible label
- nearby context
- previous prediction
- corrected value type
- resulting confidence delta

## 7. AI Fallback

AI is only used when confidence remains too low after deterministic and semantic layers.

The model should receive only:
- question or label
- nearby text
- options if present
- DOM context
- relevant profile slice

Output should be structured JSON only.

## 8. Answer Reuse

Custom answers should be reused when similar questions appear.
The engine should compare meaning, not exact wording only.

## 9. Safety Rules

- never map to the wrong canonical field if confidence is low
- never fill without user action
- never let AI override explicit high-confidence deterministic logic
- never suppress visible uncertainty

## 10. Goal

The field intelligence system must get better with every correction.
