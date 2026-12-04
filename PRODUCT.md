# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Owners, estimators, sales reps, and production coordinators at commercial printing and visual communication shops (gráficas rápidas, offset, digital, comunicação visual, CNC/ACM). They spend hours each day quoting jobs, managing WhatsApp leads, scheduling print runs, and tracking work orders (O.S.) under deadline pressure.

## Product Purpose

MetrikGraf CRM Integrado combines omnichannel CRM (WhatsApp, funnels, follow-ups, proposals) with technical print-shop costing and production management (2D substrate nesting, machine speed profiles, RKW hourly rates, standard operator Hora-Homem, finishing productivity, work orders, stock, and finance) in one operational workspace.

## Positioning

A single integrated ERP + CRM built specifically around print-shop physics and costing: 2D imposition, machine compatibility by equipment group and media type (`folha`, `bobina`, `chapa`), RKW machine hourly rates separated from operator Hora-Homem, and direct quote-to-O.S. conversion linked to customer conversations.

## Operating Context

- Desktop-first high-frequency operational workspace (typically 1280px–1920px screens in a shop or office), with mobile-responsive support for floor checks, approvals, and on-the-go CRM inbox replies.
- High-density data entry and calculation flows (especially Orçamentos, Produção/O.S., RKW, and Cadastros Técnicos) where clarity, legibility, and zero friction matter more than decorative flourishes.
- Multi-tenant self-hosted deployment (Next.js + Supabase + Docker via GitHub Actions GHCR).

## Capabilities and Constraints

- Technical quote calculator (`Orçamentos`) supporting sheets, rolls, and rigid boards, speed/quality profiles (e.g., 720 DPI vs 1080 DPI), inline productivity overrides, and unified Finishes & Services (including Installation).
- Machine registry grouped into `impressao`, `acabamento`, and `corte_cnc` so finishing equipment never leaks into printing selectors.
- Global page headers (`h1` + subtitle) are intentionally hidden inside `/app/*` to maximize vertical working space.
- Theme tokens support both Light and Dark modes (drawn separately, never inverted) and reseller white-label branding via runtime CSS variables.
- Keyboard-driven quick navigation (`⌘K` / `PaletaDeDestinos`) must open/close with zero animation delay.

## Brand Commitments

- Calm, industrial-precision aesthetic built on the **Sage** accent palette and desaturated **Slate** neutrals for 8-hour daily legibility without visual fatigue.
- Legible typography (`Atkinson Hyperlegible` for UI copy + `IBM Plex Mono` with `tabular-nums` for measurements, currency, quantities, and timings).
- Motion and micro-interactions follow Emil Kowalski's design engineering standards (crisp `ease-out` curves, tactile press feedback, sub-300ms UI transitions, `prefers-reduced-motion` support).

## Product Principles

1. **Speed of calculation over decoration:** Operational screens should feel immediate, quiet, and scannable so estimators and operators finish jobs faster.
2. **Every number aligns and reads effortlessly:** Financial, dimensional, and timing values always use tabular numerals and clear contrast.
3. **Physics-based, restrained motion:** Only animate to confirm action, clarify spatial origin, or soften abrupt state changes; never delay frequent workflows.
4. **Progressive disclosure on complex editors:** Keep primary calculation fields front and center and collapse secondary technical panels until needed.

## Accessibility & Inclusion

- WCAG AA contrast floor (≥4.5:1 body text, ≥3:1 UI components and channel badges) across both Light and Dark themes.
- 44px minimum touch targets on coarse-pointer/mobile screens (`< lg`), `font-size: max(16px, 1em)` on mobile inputs to prevent iOS Safari focus auto-zoom, and `prefers-reduced-motion` handling that keeps active loading indicators alive.
