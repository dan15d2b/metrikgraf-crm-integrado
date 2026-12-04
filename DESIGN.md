---
name: MetrikGraf CRM Integrado
description: Industrial-precision print-shop ERP & CRM with Sage/Slate surfaces, Atkinson Hyperlegible clarity, and Emil Kowalski motion craft.
colors:
  sage-primary: "#506d48"
  sage-hover: "#41573b"
  sage-soft: "#e4ebe0"
  sage-dark-primary: "#82a077"
  canvas-light: "#f4f6fa"
  surface-light: "#ffffff"
  surface-elevated-light: "#edf1f7"
  ink-primary: "#0f172a"
  ink-muted: "#475569"
  ink-subtle: "#64748b"
  border-light: "#e2e8f0"
  border-strong-light: "#cbd5e1"
  canvas-dark: "#0b0d14"
  surface-dark: "#151824"
  surface-elevated-dark: "#1f2334"
  ink-dark: "#f8fafc"
  border-dark: "#262b3d"
  success: "#059669"
  warning: "#d97706"
  error: "#dc2626"
  info: "#2563eb"
typography:
  headline:
    fontFamily: "var(--font-atkinson), system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  title:
    fontFamily: "var(--font-atkinson), system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.015em"
  body:
    fontFamily: "var(--font-atkinson), system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
  label:
    fontFamily: "var(--font-atkinson), system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "0.01em"
  numeric:
    fontFamily: "var(--font-mono), ui-monospace, monospace"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "0em"
    fontFeature: "\"tnum\" 1"
rounded:
  sm: "4px"
  md: "8px"
  lg: "12px"
  xl: "16px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.sage-primary}"
    textColor: "{colors.surface-light}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-primary-hover:
    backgroundColor: "{colors.sage-hover}"
    textColor: "{colors.surface-light}"
  button-secondary:
    backgroundColor: "{colors.surface-elevated-light}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  card-surface:
    backgroundColor: "{colors.surface-light}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.lg}"
    padding: "16px"
  input-field:
    backgroundColor: "{colors.canvas-light}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.sm}"
    padding: "8px 14px"
    height: "40px"
  pill-nav-active:
    backgroundColor: "{colors.sage-primary}"
    textColor: "{colors.surface-light}"
    rounded: "{rounded.md}"
    padding: "6px 14px"
---

# Design System: MetrikGraf CRM Integrado

## Overview

**Creative North Star: "The Precision Pressroom Bench"**

MetrikGraf CRM Integrado is an operational instrument designed for print-shop owners, estimators, and production teams who work inside the software for eight hours a day. Like a well-calibrated pressroom bench, every control sits within easy reach, surfaces stay calm and glare-free, numbers line up cleanly in columns, and interactive feedback is immediate and physical without decorative noise.

The visual language balances **Aerada** (airy, breathable) spacing with disciplined operational density. Cool desaturated slate canvases separate white working cards by crisp hairline borders rather than heavy shadows. Our **Sage** accent (`#506d48` in light mode, `#82a077` in dark mode) anchors primary actions, active filters, and verified calculation states while leaving full semantic clarity for financial alerts, production deadlines, and omnichannel badges.

Motion follows **Emil Kowalski's design engineering philosophy** (`emil-design-eng`): unseen tactile details compound into a tool that feels instantaneous. Buttons respond with subtle press scale (`0.97`), popovers scale smoothly from their trigger (`scale(0.96)` + `transform-origin`), keyboard commands open with zero delay, and every UI transition completes under `300ms` using custom exponential `ease-out` curves.

**Key Characteristics:**
- Calm light and dark themes drawn separately (never inverted) on desaturated slate neutrals.
- High-legibility `Atkinson Hyperlegible` UI typography paired with `IBM Plex Mono` (`tabular-nums`) for prices, dimensions, timings, and sheet counts.
- Tactile micro-feedback (`scale(0.97)` on press), origin-aware popovers, and interruptible GPU-composited transitions.
- Progressive disclosure in complex technical editors: primary inputs stay spacious and legible; secondary tools stay collapsed by default.

## Colors

A calm, low-fatigue operational palette pairing cool slate surfaces with a grounded botanical Sage accent and WCAG-verified status colors.

### Primary
- **Pressroom Sage** (`#506d48`, `--color-accent-600`): Primary CTAs, active tabs, selected pill indicators, and focus accents in light mode.
- **Deep Sage Press** (`#41573b`, `--color-accent-700`): Hover and active state for primary buttons and links.
- **Sage Wash** (`#e4ebe0`, `--color-accent-100`): Tinted pill badges, active navigation highlights, and subtle focus rings.
- **Luminous Sage** (`#82a077`, `--color-accent-400`): Primary accent in dark mode for crisp legibility against dark slate surfaces.

### Neutral
- **Cool Paper Canvas** (`#f4f6fa`, `--color-bg`): Main application background behind cards in light mode.
- **Pure Sheet Surface** (`#ffffff`, `--color-surface`): Working cards, tables, modals, and sticky footers.
- **Elevated Tray** (`#edf1f7`, `--color-surface-elevated`): Secondary button fills, pill containers, summary wells, and input tracks.
- **Ink Slate** (`#0f172a`, `--color-text`): Primary headings, numeric KPIs, and body copy.
- **Graphite Muted** (`#475569`, `--color-text-muted`): Secondary labels, table headers, and helper descriptions.
- **Slate Subtle** (`#64748b`, `--color-text-subtle`): Metadata timestamps and tertiary hints.
- **Hairline Rule** (`#e2e8f0`, `--color-border`) & **Strong Rule** (`#cbd5e1`, `--color-border-strong`): Structural card and input borders.
- **Night Press Canvas** (`#0b0d14`) / **Night Surface** (`#151824`) / **Night Elevated** (`#1f2334`): Separately drawn dark-mode neutrals paired with `#f8fafc` ink and `#262b3d` borders.

### Semantic
- **Verified Emerald** (`#059669`): Healthy margins, approved quotes, completed O.S. stages.
- **Caution Amber** (`#d97706`): Low margin warnings, pending proofs, approaching deadlines.
- **Alert Crimson** (`#dc2626`): Below-minimum margins, overdue production orders, destructive actions.
- **Channel Info Blue** (`#2563eb`): Informational banners and technical reference highlights.

### Named Rules
**The Quiet Canvas Rule.** Reserve Pressroom Sage for primary actions, active selections, and focus states (≤10% of viewport area) so operational alerts (Amber/Crimson) stand out immediately.
**The Separate Dark Drawing Rule.** Dark surfaces (`#0b0d14` → `#151824` → `#1f2334`) are authored independently with tuned contrast and elevated Sage (`#82a077`), never CSS-inverted from light mode.

## Typography

**Display / UI Font:** `Atkinson Hyperlegible` (`--font-atkinson`, fallback `system-ui, sans-serif`)
**Numeric / Mono Font:** `IBM Plex Mono` (`--font-mono`, fallback `ui-monospace, monospace`)

**Character:** Engineered for effortless character distinction (`1`/`I`/`l`, `0`/`O`) across dense tables, quote calculators, and shop-floor specs, with monospaced tabular numerals keeping currency and measurements locked in vertical alignment.

### Hierarchy
- **Headline** (`700`, `1.25rem`, `1.25`, `-0.02em`): Modal titles, workspace section anchors, and highlighted quote totals.
- **Title** (`600`, `1rem`, `1.3`, `-0.015em`): Card headers, panel titles, and calculator block headers.
- **Body** (`400`, `0.875rem`, `1.5`): Form inputs, table rows, customer descriptions, and operational copy (minimum `16px` on touch inputs to avoid iOS focus zoom).
- **Label** (`600`, `0.75rem`, `1.35`, `+0.01em`): Field captions, status pills, and tab triggers (avoid cramped `10px` body labels).
- **Numeric** (`600`–`700`, `0.875rem`–`1.5rem`, `tabular-nums`): Prices (`R$`), margins (`%`), dimensions (`mm`/`cm`), sheet counts, and production durations.

### Named Rules
**The Tabular Alignment Rule.** Every currency figure, percentage, counter, dimension, and duration MUST apply `tabular-nums` so numbers never jitter during live recalculations or `CountUp` updates.

## Layout

- **Shell Structure:** Fixed-column collapsible `Sidebar` on desktop (`md:block`), slim sticky `TopBar` (`56px`, `h-14`) with search trigger (`⌘K`), and scrollable `<main>` (`p-4 sm:p-6`, `pb-area-segura`) with redundant top page headers hidden (`.app-hide-page-headers`) to preserve vertical workspace.
- **Workspace Width & Rhythm:** Operational workspaces center within `max-w-[1520px]` using a `4px` spacing base (`--space-1` through `--space-12`), `16px` (`gap-4`) between card grids, and `20px`–`24px` internal padding on primary panels.
- **Responsive Touch Floor:** Below `lg`, primary interactive targets enforce a `44px` minimum height (`min-h-11`), while desktop returns to compact `32px`–`36px` operational heights.
- **Sticky Quote Footer:** Spaced two-tier bar separating cost breakdowns + margin status on top from total value + primary actions (`Memória`, `Visualizar`, `Gravar`, `Proposta`) below so text never crowds.

## Elevation & Depth

Surfaces are **flat by default**, separated through tonal canvas-vs-surface contrast (`#f4f6fa` vs `#ffffff`) and `1px` structural borders. Shadows are desaturated and subtle, reserved for lifted overlays (dropdowns, popovers, modals, drawers) and gentle resting separation on key action bars.

### Shadow Vocabulary
- **Hairline Rest** (`--shadow-xs`: `0 1px 2px 0 rgba(20, 18, 14, 0.04)`): Primary cards, action toolbars, and primary buttons.
- **Interactive Lift** (`--shadow-sm`: `0 1px 2px 0 rgba(20, 18, 14, 0.05), 0 1px 1px 0 rgba(20, 18, 14, 0.03)`): Active tab pills and hovered cards.
- **Floating Popover** (`--shadow-md`: `0 4px 12px -2px rgba(20, 18, 14, 0.06), 0 2px 4px -1px rgba(20, 18, 14, 0.04)`): Dropdown menus, selectors, and popovers.
- **Modal & Drawer** (`--shadow-lg`: `0 12px 32px -6px rgba(20, 18, 14, 0.1), 0 4px 12px -2px rgba(20, 18, 14, 0.06)`): Dialogs, sheets, and A4 preview modals.

### Named Rules
**The Flat-By-Default Rule.** Cards sit flush on the canvas with a `1px` border and `--shadow-xs`; lift elevation only for interactive state or floating overlays.

## Shapes

- **Inputs & Compact Controls:** Crisp corners (`4px`–`8px`, `--radius-sm` / `--radius-md`) for tight form alignment.
- **Operational Cards & Modals:** Gently rounded geometry (`12px`–`16px`, `--radius-lg` / `--radius-xl`) softening dense tables without wasting corner space.
- **Status Pills & Badges:** Full pill (`9999px`) for semantic status tags and compact `6px` chips for numeric counters.

## Components

### Buttons
Crisp and tactile — every pressable button responds immediately without feeling bouncy or sluggish.
- **Shape:** Gently rounded (`8px`–`12px`), `36px` desktop height (`44px` on touch).
- **Primary:** Pressroom Sage (`#506d48`) with white ink, hovering to Deep Sage (`#41573b`).
- **Secondary / Outline:** Elevated Tray (`#edf1f7`) or transparent with `1px` border (`#e2e8f0`), highlighting border and text to Sage on hover.
- **States:** Explicit property transitions (`background-color`, `border-color`, `color`, `box-shadow`, `scale`) in `140ms–160ms var(--ease-out)` with tactile `scale(0.97)` on `:active`.

### Pill Navigation (`PillNav`)
Fluid segmented filter and tab strip with a GPU-composited sliding indicator.
- **Style:** Elevated Tray track (`#edf1f7`) with `1px` border and active Sage pill (`#506d48`, white text).
- **Motion:** Indicator moves via `translate3d(...)` in `180ms var(--ease-out)`, respecting `prefers-reduced-motion`.

### Cards (`Card` / `SpotlightCard`)
Calm white containers with optional subtle mouse-only spotlight border glow on KPI summaries.
- **Background & Border:** Pure Sheet Surface (`#ffffff`) with `1px` Hairline Rule (`#e2e8f0`) and `12px`–`16px` radius.
- **Hover:** Subtle border emphasis gated behind `@media (hover: hover) and (pointer: fine)` so touch devices never get stuck hover states.

### Inputs & Selects
High-legibility fields engineered for rapid numeric and text entry.
- **Style:** Cool Paper background (`#f4f6fa`), `1px` border (`#e2e8f0`), `4px`–`8px` radius, `40px` height (`min-h-11` on mobile, `16px` font on mobile to prevent Safari zoom).
- **Focus:** Sage border (`#67885d`) with soft `2px` Sage Wash focus ring.

### Modals, Drawers & Popovers
Origin-aware overlays with asymmetric enter/exit timing.
- **Popovers (`.ds-painel` / `.crm-popover-panel`):** Scale from `0.96` with `8px` directional travel from trigger (`origin-(--radix-*-transform-origin)`), entering in `170ms var(--ease-out)` and exiting faster in `130ms var(--ease-out)`.
- **Modals (`.ds-modal` / `.crm-modal-panel`):** Centered `scale(0.96)` + `8px` rise over `240ms var(--ease-out)`, exiting in `170ms`.
- **Drawers (`.ds-gaveta` / `.crm-drawer-panel`):** Edge slide using `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)` (`280ms` enter, `200ms` exit).
- **Command Palette (`⌘K`):** Zero animation (`ds-sem-animacao`) for instant 100+/day keyboard invocation.

### Skeleton Loaders (`.ds-esqueleto`)
High-contrast linear shimmer (`1.6s linear infinite`) maintaining ≥2.5:1 visibility in both light and dark modes (never low-contrast `animate-pulse`).

## Do's and Don'ts

### Do:
- **Do** use custom easing curves (`--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`, `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)`) with UI transitions under `300ms` and exits faster than enters.
- **Do** apply explicit transition properties (`transform`, `scale`, `opacity`, `background-color`, `border-color`, `color`) and tactile `scale(0.97)` press feedback on clickable controls.
- **Do** anchor popovers and dropdowns to their trigger (`transform-origin`) and start entrances from `scale(0.95–0.96)` + `opacity: 0`.
- **Do** gate hover lift/glow animations behind `@media (hover: hover) and (pointer: fine)` and honor `@media (prefers-reduced-motion: reduce)` while keeping active loading indicators (`.ds-esqueleto`, `.animate-spin`) alive.
- **Do** apply `tabular-nums` to all currency, percentage, quantity, dimension, and timing readouts.
- **Do** preserve `overflow-x: hidden; overflow-x: clip;` on `html`/`body` so sticky footers and headers never break.

### Don't:
- **Don't** use `transition-all` or `ease-in` on UI components — they animate layout properties and feel sluggish at the moment of user interaction.
- **Don't** animate elements from `scale(0)` or animate high-frequency keyboard actions (`⌘K`).
- **Don't** use `animate-pulse` for loading skeletons (use `.ds-esqueleto` for verified contrast).
- **Don't** cram tiny `< 11px` body/control copy or pack unrelated actions into a single narrow footer row.
- **Don't** nest bordered cards inside bordered cards or add decorative eyebrow kickers above headings.
