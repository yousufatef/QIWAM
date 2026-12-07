# QAWAM Design Token Proposal

**Status:** Phase 1 implemented in `styles/tokens.scss`; visual acceptance remains open. The approved palette is preserved exactly. Existing token names remain as compatibility aliases while styles migrate to semantic names.

## Color policy

Treat exact colors in logo artwork as brand-asset colors and interface roles as UI colors. The approved palette decision is to preserve every existing value and distinguish those roles semantically. `--accent` remains the current UI action color; it is not a replacement for the locale-specific logo artwork.

| Proposed role | Existing value/source | Proposed treatment |
|---|---|---|
| Brand wordmark dark | English SVG `#0a3027`; Arabic SVG `#0e3229` | Keep logo assets authoritative until brand owner chooses a shared palette or approves the current language variants. |
| Brand symbol / green | English SVG `#144e48`; Arabic SVG `#154c46` | Do not silently normalize variants. Record as logo artwork values, not UI state tokens. |
| Brand leaf | English dark `#759368`, light `#a5bb8a`; Arabic dark `#4b6d44`, light `#a7ba8d` | Use only within existing approved artwork until meaning/usage is confirmed. |
| Primary action | `--accent: #21563f` | Implemented as `--color-action-primary`; existing `--accent` aliases it. |
| Primary hover | `--accent-hover: #173d2d` | Implemented as `--color-action-primary-hover`; existing alias retained. |
| On primary | `--on-accent: #fff` | Implemented as `--color-on-action`; existing alias retained. |
| Deep surface | `--deep: #183b2d` | Implemented as `--color-surface-inverse`; existing alias retained. |
| Accent surface | `--accent-soft: #e9f0e8` | Implemented as `--color-surface-accent`; existing alias retained. |
| Page canvas / surface | `--canvas: #f8f7f3`; `--surface: #fff` | Proposed aliases `--surface-page` and `--surface-raised`; preserve warm-light pairing. |
| Main / muted text | `--text: #182b23`; `--muted: #56665d` | Proposed aliases `--text-primary` and `--text-secondary`; confirm all contrast pairings before changing values. |
| Border / field border | `--line: #d7dfd8`; `--field-line: #829488` | Proposed aliases `--border-subtle` and `--border-control`; retain their distinct visual roles. |
| Offer / warm notice | `--cream: #f3ede2`; `--gold: #80591e`; demo notice currently uses `#fbefcf` / `#412f11` | Proposed semantic roles `--status-warm-surface`, `--status-warm-text`; map the demo notice only after checking intended notice semantics and contrast. |
| Error / focus | `--error: #a62925`; `--focus: #916625` | Proposed aliases `--status-danger` and `--focus-ring`; preserve independent meaning. Focus must remain clearly visible and not depend on color alone. |
| Department tile surfaces | `--blush: #f2e5e3`; `--lavender: #ece8f3`; `--mint: #e4eee8` | Proposed group `--surface-category-*`; treat as decorative, not semantic status. |
| Overlay / shadow | `--overlay: #17271fb8`; `--shadow: 0 12px 32px #19342912` | Proposed aliases `--overlay-scrim` and `--elevation-raised`; keep effects restrained. |

The Admin literal colors (`#f2f5f1`, `#f4faf5`, `#eef1ec`, `#a5baa8`) and demo notice colors are now tokenized as semantic roles with their exact values preserved. Sample contrast calculations are recorded in the [audit](DESIGN_SYSTEM_AUDIT.md); a complete state-by-state review remains open.

## Type scale proposal

Keep Qawam Manrope for Latin and Qawam Cairo for Arabic. The following named roles organize values already in use; they are not a request to increase type sizes or replace fonts.

| Role | Existing evidence | Proposed token / use |
|---|---|---|
| Body | `1rem/1.55` global body | `--type-body`; default reading text and controls. |
| Small | `.8125rem`, `.85rem`, `.875rem`, `.88rem` in meta/status/detail rules | `--type-small`; select one standard size after checking legibility at 320px and zoom. Avoid shrinking essential product/status content. |
| Label | Labels inherit body; several headings use 650–750 weight | `--type-label`; field labels, table labels and compact headings. |
| Section heading | `h2` clamp `1.3rem–2rem`; local 1rem section headings also exist | `--type-heading-2`; retain explicit subordinate headings where appropriate. |
| Page heading | Global `h1` clamp `2rem–3.65rem`; Admin `1.8rem–2.8rem`; product title `2rem–3.6rem` | `--type-heading-1`; reconcile local differences by role rather than forcing all page titles to match. |
| Display | Hero clamp `2.55rem–5.25rem` | `--type-display`; keep hero-only, line-height adjusted per script. |
| Line heights | Body 1.55, headings 1.12/1.2; Arabic headings 1.4 | `--leading-body`, `--leading-heading`, `--leading-rtl-heading`; preserve Arabic legibility. |
| Weight | Variable fonts support broad ranges; UI uses 650, 700, 730, 750, 760, 800 | Name regular, medium, semibold, bold, and extra-bold roles; map varied numeric weights to a small set only after screenshot comparison. |

## Space and layout proposal

Adopt a 4px base rhythm for shared spacing while keeping content-driven `clamp()` values for fluid layouts. Candidate steps: **4, 8, 12, 16, 24, 32, 48, 64px** (`.25, .5, .75, 1, 1.5, 2, 3, 4rem`). These are proposed reference steps, not a mandate to rewrite every current gap.

| Role | Existing layout | Proposed treatment |
|---|---|---|
| Storefront page | `min(100% - clamp(2rem, 7vw, 7rem), 80rem)` | Name as `--container-store`; retain fluid side gutters and 80rem cap unless measurement shows a problem. |
| Admin content | `max-width: 88rem` with `clamp(1rem, 3vw, 2.5rem)` padding | Name as `--container-admin`; preserve wider work area. |
| Commerce / information | 72rem / 65rem max widths | Name by content role rather than forcing one universal width. |
| Grid gaps | `.75rem`, `.8rem`, `.85rem`, `.9rem`, `1rem`, and fluid clamps | Map repeated patterns to named `--space-*`; retain justified feature-specific values during staged adoption. |
| Responsive layout | Breakpoints include 32/38/44/48/50/60/70rem and 850px | Propose a small breakpoint vocabulary only after checking actual layout transitions. Candidate review points: 32rem compact phone, 48rem phone/tablet transition, 60rem tablet/small desktop, 70rem wide content. Keep 850px explicit only if Admin shell behavior requires it. |
| Grid | Storefront grids use auto-fill/minmax, fixed department columns and 3/4-column product rules; Admin uses auto-fit and table scroll | Document content-minimum rules by component; do not encode one global column count. |

## Radius, elevation and motion proposal

| Role | Current values | Proposed direction |
|---|---|---|
| Small detail | `.3rem`, `.35rem`, `.55rem` | Consolidate low-emphasis details into a small radius role after review. |
| Control | `.55rem`, `.65rem` and `2.75rem` minimum sizes | Keep controls clearly distinct from pill badges; choose one shared control radius based on current `.65rem` visual treatment. |
| Card / panel | `--radius: .875rem` | Retain as the standard panel/card radius. |
| Large media/dialog | `--radius-lg: 1.5rem` | Retain for large hero media and prominent dialogs. |
| Pill | `2rem`, `3rem`, `1rem` and `50%` in badges/round icons | Name pill/circle geometry separately; do not force buttons and badges into one radius. |
| Elevation | One token `0 12px 32px #19342912`; used on hover, sticky bars and trays | Keep one restrained raised elevation; do not add shadow tiers unless a genuine layering need is demonstrated. Prefer border/surface hierarchy. |
| Transition | `.15s ease` for link/button color/background inside `prefers-reduced-motion: no-preference` | Define a short interaction transition role (roughly the current 150ms) and preserve reduced-motion behavior. Avoid large movement or animated decoration by default. |

## Token adoption rules

1. Get brand-owner approval for canonical logo colors and confirm whether UI accent is intentionally separate.
2. Add semantic aliases in `styles/tokens.scss` without changing computed values. Classify one-off hardcoded colors before aliasing them.
3. Verify text, control, status and focus contrast for the actual foreground/background pairs, including disabled and selected states; record results instead of assuming a palette is accessible.
4. Consolidate type, spacing and radius roles in small component batches. Keep legitimate responsive/fluid exceptions explicit.
5. Compare English and Arabic screenshots before and after each batch at compact phone, larger phone, tablet and desktop widths.

## Implemented in Phase 1

- Added logo-asset color variables for English/Arabic dark/light variants and semantic color roles for existing UI values.
- Added type roles, a 4px-based spacing reference scale, control/card/dialog radii, raised shadow, named content containers, control target, focus-ring dimensions and motion timing/easing.
- Centralized the existing media-query thresholds as Sass variables. The numeric breakpoints are unchanged.
- Retained legacy custom-property names as aliases to minimize adoption risk. `globals.scss`, Admin theme literals, demo notice colors and selected type/container uses now consume semantic names.
- No palette value, layout threshold, font file, dependency, component behavior or API contract was changed.
- Typecheck, lint, tests and build passed. English desktop was captured locally. Arabic at 390px showed horizontal clipping; resolve whether this is a regression or pre-existing layout issue before accepting Phase 1. Full contrast verification remains open.
