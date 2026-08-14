# Universal Autofill User Flows
Version 1.0

## 1. Flow Architecture

The product has two surfaces:
- Website: onboarding, profile, billing, settings, import/export
- Extension: manual autofill, detection, review, correction

The website is the source of truth for profile setup.
The extension is the execution surface for forms.

## 2. First-Time User Flow

### Step 1: Landing page
User sees the product promise, trust messaging, and a clear CTA.

Primary actions:
- Get Started
- See How It Works

### Step 2: Account creation
User signs up with email and password or magic link.

Required behavior:
- Keep signup short
- Do not ask for unnecessary profile details yet

### Step 3: Onboarding introduction
The website explains that the user will create the profile once and use the extension later.

### Step 4: Profile setup wizard
User fills the master data profile in logical sections:
- personal
- contact
- address
- links
- work authorization
- education
- experience
- skills
- preferences
- custom answers

### Step 5: Resume import
User uploads one or more resumes.
The system extracts structured data and shows it for review.

### Step 6: Review extracted profile
User confirms or edits extracted fields.
This step prevents bad input from becoming part of the profile.

### Step 7: Extension install
User installs Chrome extension.
The website explains how to use it.

### Step 8: Connect extension
The extension connects to the profile source and loads local data.

### Step 9: Success state
User is told the setup is complete and the extension is ready.

## 3. Daily Autofill Flow

### Step 1: User opens a form
Could be job application, Google Form, Microsoft Form, or any custom form.

### Step 2: User clicks extension icon
Nothing happens until the user takes action.

### Step 3: User clicks Autofill
The extension begins the analysis and filling session.

### Step 4: Extension analyzes form
The extension extracts labels, placeholders, nearby text, DOM relationships, and semantic clues.

### Step 5: Extension fills based on confidence
- High confidence: fill automatically
- Medium confidence: fill and highlight for review
- Low confidence: skip

### Step 6: Review panel opens
User sees what was filled, what was skipped, and what needs attention.

### Step 7: User corrects or accepts
User can edit values, undo, or save corrections.

### Step 8: User submits manually
The product never submits for the user.

## 4. Return User Flow

- Open form
- Click extension
- Click Autofill
- Review uncertain items only
- Submit manually

## 5. Upgrade Flow

### Trigger moments
- Free usage limit reached
- User wants unlimited autofills
- User wants multi-profile support
- User wants sync across devices

### Upgrade message principles
- Offer upgrade after value has been demonstrated
- Do not interrupt the first successful autofill
- Keep the upgrade prompt brief and clear

## 6. Error and Recovery Flow

### If analysis fails
- Show a calm error state
- Offer retry
- Preserve user control

### If form structure changes
- Skip low-confidence fields
- Let the user review

### If correction is made
- Store local learning signal
- Increase future confidence for similar fields
