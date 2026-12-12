# SyncFlow Design System

## Philosophy

SyncFlow is a compact, work-focused product. The interface should make hierarchy, ownership, status, and the next available action immediately clear. Visual styling supports the work and never competes with it. The product takes cues from mature developer tools while maintaining its own restrained indigo identity.

## Colour palette

| Token | Value | Use |
| --- | --- | --- |
| Application | `#101112` | Main workspace background |
| Sidebar | `#151618` | Persistent navigation |
| Surface | `#1A1B1E` | Forms, rows, panels |
| Elevated | `#222326` | Hover and raised controls |
| Border | `#2C2D31` | Default separators |
| Strong border | `#3B3C42` | Interactive control boundaries |
| Primary text | `#EDEDEF` | Headings and primary content |
| Secondary text | `#A1A1AA` | Supporting content |
| Muted text | `#71717A` | Metadata and placeholders |
| Accent | `#6872D9` | Primary actions and selected state |
| Success | `#22C55E` | Successful state |
| Warning | `#EAB308` | Attention and due-soon state |
| Error | `#EF4444` | Destructive and error state |

Accent colour is reserved for the current location, primary action, focus, and links. Gradients, glows, and translucent glass surfaces are not used.

## Typography

- Geist is the interface typeface and Geist Mono is used for project keys and task identifiers.
- Page titles are 20–24px, section titles are 14–16px, and body copy is 14px.
- Headings use medium or semibold weight. Avoid display-scale type inside the application.
- Supporting copy uses the secondary colour and concise sentences.

## Spacing and radius

- Use a 4px base spacing unit. Common gaps are 8, 12, 16, 24, and 32px.
- Inputs and standard buttons are 36px high; compact controls are 32px.
- Default radius is 6px. Dialogs and large surfaces may use 8px.
- Use one clear surface boundary. Avoid cards nested inside cards.

## Components

- Buttons have primary, secondary, ghost, and destructive variants with visible disabled and focus states.
- Inputs use the application background, a strong border, and a single accent focus ring.
- Badges are compact metadata, not decoration. Avoid pill shapes when plain text or an icon works.
- Dialogs use a solid elevated surface, thin border, constrained width, descriptive heading, and icon close control.
- Tables and task lists use separators and row hover states instead of individual cards.
- Avatars use user initials until profile images are supported.
- Loading states use subtle skeleton blocks; empty states explain the next useful action.

## Icons

- Use Lucide icons at 16px for controls and 18px for primary navigation.
- Keep stroke width consistent and pair unfamiliar icon-only actions with `aria-label` and a tooltip or `title`.
- Do not use emoji, text glyphs, or decorative icons as interface controls.

## Layout conventions

- Authenticated pages use a collapsible 240px sidebar, compact 48px header, and fluid content canvas.
- Navigation only exposes implemented routes.
- The project page uses Board and List views, a compact filter toolbar, and a right-side details panel.
- Page actions are ordered secondary to primary from left to right.
- On mobile, the sidebar becomes an overlay drawer and action rows may wrap without horizontal page overflow.

## Accessibility

- Target WCAG 2.1 AA contrast for primary journeys.
- Every control must be keyboard reachable and have a visible focus indicator.
- Icon-only controls require an accessible name.
- Drag-and-drop must retain button/select movement alternatives.
- Errors use `role="alert"`; asynchronous status uses `role="status"` or an appropriate live region.
- Respect `prefers-reduced-motion` and keep transitions between 100–200ms.
- Destructive actions require confirmation.

## Patterns to avoid

- Gradients, glassmorphism, heavy shadows, and ambient glow.
- Excessive rounded cards, nested containers, and decorative pill badges.
- Oversized headings, wide empty areas, fake metrics, and placeholder content.
- Repetitive marketing-style card grids inside the product.
- Non-functional navigation, search, notifications, or action controls.
- Hardcoded mock data in production views.
