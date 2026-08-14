# Universal Autofill Design Spec
Version 1.0

This document is the source-of-truth visual and interaction specification for the Universal Job Application Autofill product.

It is written so the exact UI can be recreated later with high fidelity.

## 1. Purpose

Build a desktop-first, premium, calm, highly trustworthy autofill product that feels unique, polished, and unmistakably designed for accurate form completion.

The design must work for:
- the public website
- onboarding and profile setup
- billing and settings
- the Chrome extension popup
- the Chrome extension review panel
- the autofill review states on the page

The product must not feel like:
- a chatbot
- a dark AI dashboard
- a neon automation tool
- a generic SaaS template
- a marketing-first startup landing page with no real product clarity

The product must feel like:
- a high-end utility
- a calm workflow instrument
- an intelligent but controlled assistant
- a premium desktop companion

## 2. Non-Negotiable Product Rules

These rules affect the visual design and must never be broken by implementation.

- User must click the extension icon and then click `Autofill`.
- No auto-detection on page load.
- No auto-fill without explicit user action.
- No auto-submit.
- No low-confidence guessing.
- No cluttered UI.
- No dark-purple AI look.
- No flashing neon effects.
- No overuse of glassmorphism.
- No mobile-first compromise for the core extension experience.
- Website must remain responsive, but desktop is the primary design target.

## 3. Design Philosophy

The design language is based on:
- clarity
- restraint
- trust
- precision
- soft warmth
- premium utility
- controlled intelligence

The product should feel like:
- Linear-grade clarity
- 1Password-grade trust
- Raycast-grade speed
- editorial-grade spacing
- calm, polished surfaces

The product should not feel like:
- a consumer social app
- a chatbot panel
- a futuristic command center
- a chaotic automation dashboard

## 4. Target Screen Assumptions

Primary design target:
- laptop / desktop Chrome

Recommended minimum target width:
- 1366px

Ideal canvas widths:
- 1440px
- 1512px
- 1600px
- 1728px

The website should adapt downwards.
The extension popup should remain compact.
The extension side panel should have enough width to review many fields.

## 5. Design Tokens

### 5.1 Color System

The product uses a warm light base with a refined teal accent.

#### Core neutrals
- Background: `#F5F0E8`
- Background alt: `#FBF8F3`
- Surface: `#FFFDF9`
- Surface alt: `#F4EEE4`
- Border: `#D8D0C4`
- Border strong: `#C7BFB2`
- Text primary: `#1F2328`
- Text secondary: `#676058`
- Text tertiary: `#8E867B`

#### Accent colors
- Primary accent: `#0F8B7B`
- Accent hover/bright: `#16A394`
- Accent tint: `rgba(15, 139, 123, 0.08)`
- Accent border tint: `rgba(15, 139, 123, 0.12)`

#### Semantic colors
- Success: `#1B8F57`
- Success tint: `#EDF8F4`
- Warning: `#C58A17`
- Warning tint: `#FFF7E7`
- Danger: `#B94B4B`
- Danger tint: `rgba(185, 75, 75, 0.08)`

#### Shadows
- Main shadow: `0 18px 50px rgba(34, 26, 18, 0.10), 0 2px 8px rgba(34, 26, 18, 0.06)`
- Soft card shadow: `0 14px 30px rgba(34, 26, 18, 0.08)`
- Accent glow shadow: `0 14px 24px rgba(15, 139, 123, 0.22)`

#### Background treatment
The root background must use layered soft radial gradients:
- one subtle teal glow from upper-left or upper-mid
- one subtle warm amber glow from upper-right
- one vertical cream-to-ivory base gradient

The background should never be flat.

### 5.2 Typography

Primary font:
- `Inter`

Fallback stack:
- `Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`

Typography philosophy:
- very legible
- modern but not generic
- restrained weight usage
- crisp letterforms
- strong hierarchy

#### Type scale
- Page H1: 56-72px, weight 700-800, letter-spacing `-0.06em`
- Section H2: 24-32px, weight 700-800, letter-spacing `-0.04em`
- Card heading: 17-20px, weight 700-800
- Body: 14-18px, weight 400-600
- Labels: 12-13px, weight 700, uppercase, wide tracking
- Meta text: 12-13px, muted

#### Typography rules
- Headings should be tight and confident.
- Labels should be uppercase only where it improves scannability.
- Body text should remain calm and readable.
- Use bold only when it adds hierarchy.

### 5.3 Radius System

- Large hero cards: `22px`
- Medium panels: `20px`
- Small cards / inputs / buttons: `14px` to `16px`
- Pills / chips: `999px`

Avoid over-rounding everything.
The product should not look bubbly.
It should look refined.

### 5.4 Spacing System

Use an 8px rhythm, with deliberate exceptions.

Common values:
- 4px
- 8px
- 12px
- 14px
- 16px
- 18px
- 20px
- 22px
- 24px
- 28px
- 32px
- 34px
- 40px
- 48px
- 56px
- 64px

General rule:
- small UI elements should use 12-16px internal padding
- cards should use 18-24px padding
- hero regions should use 32-40px padding

### 5.5 Border System

- Primary border: subtle warm gray
- Strong border: used for hovered or emphasized cards
- Focus border: accent teal

Borders should be visible but not harsh.
The product should feel crisp, not outlined.

## 6. Layout Architecture

### 6.1 Website Layout

The website is the control center and onboarding layer.

Desktop homepage structure:
- top bar
- hero section
- trust chips
- product preview card
- workflow cards
- pricing preview card or CTA section

Recommended homepage frame:
- max width around 1600px
- generous outer padding around 28px
- two-column hero
- strong vertical content flow underneath

General structure:
- left side for story and value
- right side for product preview / live mock

### 6.2 Extension Layout

The extension is a compact execution tool.

Use three layers:
1. Popup
2. Review panel / side drawer
3. Inline field state indicators

The popup is for action.
The review panel is for detail.
Inline field states are for feedback.

## 7. Website Screen Specifications

### 7.1 Homepage

#### Goal
Explain the product in one glance.

#### Primary headline
Suggested style:
- short
- confident
- direct
- functional

Example direction:
- `Fill every form correctly.`

#### Subheadline
Should explain:
- one profile
- one click
- accurate autofill
- desktop-first browser extension
- works on job forms and arbitrary forms

#### Primary CTA
- `Get Started`

#### Secondary CTA
- `See How It Works`

#### Visual hero treatment
On the right side of the homepage or embedded in the hero:
- a simulated application form
- a small extension popup card
- a review panel snippet
- a confidence indicator
- one or two field highlight examples

The hero preview must visually prove the product.

#### Homepage content sections
- what it does
- how it works
- trust and privacy
- supported forms
- pricing
- FAQ

#### Homepage visual tone
- warm light background
- soft cards
- clear hierarchy
- one accent color only
- no dark hero section

### 7.2 Signup / Login

#### Layout
Centered form card on a softly textured background.

#### Fields
- email
- password or magic link

#### Buttons
- `Create account`
- `Sign in`
- `Send magic link`

#### Screen behavior
- simple
- minimal
- calm
- no extra marketing clutter

### 7.3 Profile Onboarding Wizard

#### Goal
Create the master autofill profile once.

#### Structure
- left: step list or progress rail
- center: current form section
- right: resume preview / tips / confidence summary

#### Steps
1. personal
2. contact
3. address
4. links
5. work authorization
6. education
7. experience
8. skills
9. preferences
10. custom answers
11. review

#### Step indicator
Use a clean progress rail with numbered steps or dot + label groups.

#### Primary action buttons
- `Continue`
- `Back`
- `Save and continue`
- `Skip for now`

#### Form behavior
- one logical section at a time
- no giant unbroken wall of inputs
- keep fields grouped and humane

### 7.4 Resume Import Screen

#### Goal
Make data import feel smart.

#### Layout
Split screen:
- left: drag and drop upload card
- right: extracted structured preview

#### Upload card content
- file icon
- instruction text
- supported file types
- primary button `Import Resume`

#### Preview card content
- extracted name
- contact info
- experience blocks
- education blocks
- editable sections

#### Design tone
- not a file picker
- not a generic uploader
- it should feel like data extraction intelligence

### 7.5 Profile Dashboard

#### Goal
Let the user inspect and edit their saved profile.

#### Layout
- left nav rail
- top utility bar
- main content sections in cards

#### Sections
- profile summary
- personal information
- contact details
- links
- education
- experience
- skills
- preferences
- saved answers
- export/import
- privacy

#### Visual style
- card stack
- clean section headers
- edit icons on hover
- completeness meter near top

### 7.6 Billing Page

#### Layout
- plan comparison cards
- feature comparison list
- upgrade CTA

#### Plans
- Free
- Pro

#### Style
- simple
- direct
- no sales gimmicks

### 7.7 Settings Page

#### Sections
- profile sync
- local storage
- privacy
- API key
- export/import
- extension settings
- review behavior

#### Controls
- toggles
- secure input field for API key
- warning labels where necessary

## 8. Extension UI Specifications

### 8.1 Extension Popup

#### Purpose
The popup is the primary action trigger.

#### Desired size
Compact and manageable. Roughly 320-380px wide.

#### Contents
- product logo/name
- current site name
- current profile name
- current plan badge
- main `Autofill` button
- secondary `Review Fields` button
- small `Settings` text link

#### Popup hierarchy
1. context
2. action
3. secondary utility

#### Visual feel
- crisp
- minimal
- premium
- almost no clutter

### 8.2 Review Panel / Side Drawer

#### Purpose
Show what was filled and what still needs review.

#### Layout
- header
- summary strip
- scrollable list of fields
- fixed bottom actions

#### Header content
- website name
- detected form count
- confidence summary

#### Summary strip
- total fields detected
- number filled
- number skipped
- number needing review

#### Row structure
Each field row contains:
- field label
- mapped answer or preview
- confidence pill
- optional edit action

#### Row states
- high confidence: green/soft teal
- medium confidence: amber
- low confidence: neutral or skipped

#### Bottom actions
- `Undo`
- `Save Corrections`
- `Close`

### 8.3 Inline Field Highlight System

#### High confidence
- subtle green border
- light green tint or glow
- optional small percentage badge

#### Medium confidence
- subtle amber border
- light amber tint
- review state chip

#### Low confidence
- no fill
- neutral treatment

#### General rule
Highlights must be informative but never loud.

## 9. Buttons

Buttons must feel deliberate, not overstyled.

### 9.1 Primary button
- filled with accent gradient or flat accent tone
- white text
- medium-large height
- strong presence
- slight shadow

Example height:
- 48px to 54px

### 9.2 Secondary button
- white surface
- border
- subtle hover tint

### 9.3 Tertiary button
- text-only or lightly styled link
- used for settings or noncritical actions

### 9.4 Button states
- default
- hover
- pressed
- disabled
- loading

#### Hover behavior
- slight lift
- color shift
- stronger border or shadow

#### Press behavior
- small scale down
- no exaggerated motion

## 10. Inputs and Form Controls

### 10.1 Text inputs
- white surface
- subtle border
- soft radius around 14-16px
- clear focus ring in teal
- ample padding

### 10.2 Focus state
- border changes to accent
- tiny glow
- strong but gentle

### 10.3 Error state
- muted red border
- short helper message
- avoid aggressive visuals

### 10.4 Selects
- clean dropdown style
- consistent border/radius with text inputs

### 10.5 Toggles
- compact
- premium
- slightly rounded
- clear on/off states

## 11. Cards

Cards are the main surface element in the product.

### Card traits
- soft border
- subtle shadow
- warm surface tone
- medium radius
- generous internal spacing

### Card hierarchy
- hero cards: largest and strongest
- content cards: standard surfaces
- utility cards: smaller and lighter

### Card content rules
- one main idea per card
- avoid dense paragraphs
- prefer spacing and grouping

## 12. Status Colors and Confidence States

The product must translate confidence into visual behavior.

### High confidence
- filled automatically
- green/teal success styling
- confident and clean

### Medium confidence
- filled and highlighted
- amber review styling
- user should understand it may need checking

### Low confidence
- skipped
- neutral or muted

### Error / conflict
- muted red
- only if something truly failed

The confidence language should be coherent across the extension, website, and preview areas.

## 13. Motion and Transition Rules

Motion must be smooth and subtle.

### Allowed motion
- card fade/slide in
- panel open/close
- button hover lift
- field highlight appearance
- progress updates
- staged fill animation

### Motion timing guidance
- fast transitions: 120-180ms
- standard transitions: 180-240ms
- panel transitions: 220-320ms

### Easing guidance
Use soft ease-in-out or cubic-bezier curves that feel premium.

### Avoid
- bouncy animations
- excessive parallax
- flashy overscroll
- gimmicky loading spinners

## 14. Data and Content Presentation Rules

### 14.1 Text style
- short
- useful
- direct
- calm
- human

### 14.2 Helper copy style
- explain only when needed
- no long jargon
- avoid sales fluff inside the product UI

### 14.3 Error copy style
- clear
- gentle
- actionable

Example tone:
- `This field needs review.`
- `We are not fully confident yet.`
- `You can edit this before continuing.`

### 14.4 Success copy style
- quiet confidence
- not noisy

Example tone:
- `Autofill complete.`
- `9 fields filled.`
- `Ready for review.`

## 15. Website and Extension Visual Consistency

The website and extension must share the same:
- color system
- typography
- radius system
- spacing language
- status styling
- confidence visual language
- button shapes
- shadow softness

The only difference is scale and density.

Website = spacious.
Extension = compact.

## 16. Trust and Privacy Visual Language

Privacy is a product feature and must be visible.

### Visual cues
- local-first badge
- manual-trigger badge
- no auto-submit badge
- API key privacy note
- export/delete controls

### Placement
- hero area
- onboarding footer
- settings page
- extension settings page

### Tone
- calm reassurance
- no fear-mongering
- no overexplaining

## 17. Example Component Inventory

### Website
- top bar
- hero block
- value proposition text block
- CTA buttons
- trust chip row
- simulated autofill form preview
- workflow cards
- pricing cards
- FAQ cards
- onboarding step rail
- profile form sections
- resume import card
- settings panels
- billing cards
- privacy notice blocks

### Extension
- popup root
- site context header
- profile selector
- plan badge
- primary autofill button
- review button
- settings link
- review drawer header
- confidence summary ring
- field rows
- confidence pills
- edit controls
- bottom action bar
- inline field badges

## 18. Required Placeholder Text

The product should use clear placeholder examples that feel real.

### Common placeholders
- `Enter your full name`
- `Enter your email address`
- `Enter your phone number`
- `Paste your LinkedIn URL`
- `Paste your GitHub URL`
- `Enter your current location`
- `Select your work authorization`
- `Enter your expected salary`
- `Tell us about yourself`
- `Why do you want to work here?`

### Profile creation prompts
- `What is your preferred name?`
- `Where are you currently located?`
- `What is your primary phone number?`
- `Which resume should we use?`

### Buttons and actions
- `Get Started`
- `Continue`
- `Save and continue`
- `Import Resume`
- `Install Extension`
- `Connect Extension`
- `Autofill`
- `Review Fields`
- `Save Corrections`
- `Undo`
- `Upgrade to Pro`

## 19. Exact Visual Tone of the Mockup

The visual tone should be:
- warm
- premium
- calm
- focused
- materially grounded
- precise
- elegant
- trustworthy

It should not feel:
- dark
- cyberpunk
- neon
- overly glassy
- generic SaaS blue
- overly playful
- corporate boring

## 20. Product Storytelling Layout

### Homepage story order
1. What it is
2. Why it matters
3. How it works
4. Why it is trustworthy
5. Pricing
6. FAQ

### Onboarding story order
1. Create profile
2. Import resume
3. Confirm details
4. Install extension
5. Autofill a form
6. Learn from corrections

### Extension story order
1. User opens extension
2. User clicks Autofill
3. System analyzes form
4. System fills what it knows
5. User reviews ambiguous fields
6. User submits manually

## 21. Development Handoff Constraints

This spec is intended to be implemented exactly.

### Do not reinterpret the visual design into a generic dashboard.
### Do not replace the warm palette with a dark theme.
### Do not move the autofill trigger into automatic background behavior.
### Do not simplify the review panel into a tiny tooltip.
### Do not make the homepage look like a generic startup landing page.
### Do not use purple as the dominant accent.

If the implementation deviates, it should only do so for technical necessity, not design preference.

## 22. Recommended Component Styling Rules

### Cards
- background: white or near-white surface
- border: warm subtle gray
- shadow: soft and diffused
- radius: 20-24px

### Primary CTA
- teal accent fill
- white text
- bold
- slightly elevated

### Secondary CTA
- border + surface fill
- calm and readable

### Chips
- small pills
- lightly tinted backgrounds
- subtle borders

### Icons
- minimal line icons
- not overly decorative
- consistent stroke weight

## 23. Website Mock Layout Summary

### Hero left
- eyebrow chip
- large headline
- descriptive subheadline
- CTA row
- trust chips
- workflow cards

### Hero right
- extension popup mock
- review panel mock
- pricing layout mock

### Visual hierarchy order
1. headline
2. CTA
3. trust
4. product preview
5. detailed cards

## 24. Extension Mock Layout Summary

### Popup
- product name
- site context
- profile context
- plan badge
- Autofill button
- Review button
- settings link

### Review panel
- summary strip
- field rows
- confidence ring
- action bar

### Inline states
- teal success
- amber review
- gray skipped

## 25. Interaction Summary

### First-time flow
- website onboarding
- profile creation
- resume import
- extension install
- first manual autofill
- review
- correction
- learning

### Daily flow
- open form
- click extension
- click Autofill
- review uncertain fields
- submit manually

## 26. Future Implementation Notes

When this design is implemented, the output should visually match this spec in spirit and structure.

A future implementation should preserve:
- warm base surfaces
- teal accent language
- clean review panel
- desktop-first layout
- premium calm feel
- clear confidence states
- manual action model

The final product should look and feel like the same design direction shown in the mockup file, not a reimagined version.

## 27. Final Design Promise

This product should feel like:
- a beautifully made tool
- a serious desktop utility
- a trustworthy workflow companion
- a quiet but powerful intelligence layer
- a premium product worth remembering

It should not feel like a generic AI wrapper.
It should feel like a true product.

---

End of spec.
