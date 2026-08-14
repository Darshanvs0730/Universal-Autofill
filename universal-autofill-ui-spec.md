# Universal Autofill UI Spec
Version 1.0

## 1. UI Identity

The UI should feel:
- premium
- warm
- calm
- precise
- desktop-first
- trustworthy
- polished

It should avoid:
- dark neon AI visuals
- generic SaaS blue
- oversaturated glassmorphism
- clutter
- excessive motion

## 2. Global Visual System

### Colors
- background: warm ivory
- surface: soft white
- accent: deep teal
- success: muted green
- warning: amber
- danger: muted red
- text: deep charcoal
- secondary text: muted graphite

### Font
- Inter

### Radius
- hero cards: 22px
- panels: 20px
- inputs/buttons: 14-16px
- pills: fully rounded

### Shadows
- soft, airy, diffused shadows
- never heavy or blackened

## 3. Button System

### Primary button
Used for the one most important action on a screen.

Style:
- teal fill
- white text
- medium-large height
- subtle shadow

### Secondary button
Used for alternate actions.

Style:
- white surface
- border
- low-contrast shadow or no shadow

### Tertiary action
Used for settings, text links, and less important controls.

## 4. Website Layout Spec

### Homepage
- top bar
- hero block with left message and right product mock
- trust chips below headline
- workflow cards below hero
- pricing cards
- FAQ

### Onboarding
- left progress rail
- center form
- right helper panel or resume preview

### Profile editor
- sectioned card layout
- collapsible groups
- inline editing
- completeness meter

## 5. Extension Popup Spec

### Structure
- site context header
- profile context line
- plan badge
- Autofill button
- Review Fields button
- Settings link

### Size
Compact and uncluttered.

### Tone
Highly focused and action-oriented.

## 6. Review Panel Spec

### Structure
- header
- confidence summary
- field list
- bottom action bar

### Row contents
- label
- answer preview
- confidence indicator
- optional edit control

### States
- filled automatically
- needs review
- skipped
- error

## 7. Inline Highlight Spec

### High confidence
- green/teal border or glow

### Medium confidence
- amber border or glow

### Low confidence
- neutral, no fill

## 8. Placeholder Copy

### Profile
- Enter your full name
- Enter your email address
- Enter your phone number
- Paste your LinkedIn URL
- Paste your GitHub URL
- Enter your current location
- Select your work authorization
- Enter your expected salary
- Tell us about yourself

### Buttons
- Get Started
- Continue
- Save and continue
- Import Resume
- Install Extension
- Autofill
- Review Fields
- Save Corrections
- Upgrade to Pro

## 9. Motion Rules

- hover: subtle lift
- press: tiny scale down
- panel open: smooth slide and fade
- field fill: gentle staged appearance
- review states: calm transitions only

## 10. Do Not Use

- dominant purple
- heavy dark theme
- glowing neon outlines
- chaotic animations
- cluttered status bars
- chatbot-style visual language
