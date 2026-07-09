# KeepSell — Design System

> Reverse-engineered from the existing `Home` and `Products` pages (and every component they use). This is the single source of truth for visual design — **every new page/component in this project must reuse these exact tokens, classes, and patterns.** Do not invent new colors, shadows, radii, or animation styles; extend this file first if a genuinely new pattern is needed, then build it.

Current brand name in the live frontend copy is **`goods.zip`** (see `index.html`, `Navbar.jsx`, `Footer.jsx`) — this is the placeholder/working brand used while the UI was designed. The business plan ([plan.md](./plan.md)) names the product **KeepSell**. Treat `goods.zip` as the literal string used today in the code; when the rename happens, swap that string everywhere it appears (title, meta description, favicon, Navbar logo, Footer logo/copy) in one pass — the visual system itself does not change.

---

## 0. SINGLE-COLOR RULE (no gradients)

**This project uses SINGLE SOLID COLORS only — there are NO multi-color gradients anywhere.** (Changed 2026-07-07 by owner request.)

- Every fill that was previously a gradient is now **one solid color**: the primary brand fill is **cobalt** (`var(--color-cobalt)` / `#2424e8`); the small status accents are solid **coral** and **mint**.
- **Do NOT use** `linear-gradient(...)`, `radial-gradient(...)` color fills, `background-image` color gradients, `.text-aurora` as a gradient, or any Tailwind `bg-gradient-to-*` / `from-* via-* to-*` classes. Use a single `bg-<color>` / `background: <solidColor>` instead.
- The `.btn-gradient` class name is kept for compatibility but is now a **solid cobalt** button. `.text-aurora` is now **solid cobalt** text. The big "banner" sections (Categories, SellerCTA) are **solid cobalt**, not gradients.
- Preview swatch colors (products, testimonials, avatars) are **single solid hex colors** (see `data/products.js`), not gradients.
- **The only `gradient()` usage that remains in CSS is single-tone structural texture, not color:** the 1px paper-grid guide lines (`body`), the white dot texture + its mask (`.dot-grid-light`), and the faint white glass sheen (`.sheen`). These are lighting/texture (one tone → transparent), not multi-color blends — leave them.
- Soft single-color blur "blob" glows (e.g. `bg-lilac/60 blur-[...]`) are single-color circles, not gradients — they may stay.

Wherever the sections below still say "gradient" (button, banner, badge, avatar), read it as **"solid cobalt"** (or the noted solid accent). The rule in this §0 overrides any older gradient wording elsewhere in this file.

---

## 1. Design Tokens

Defined once in [src/index.css](../src/index.css) via Tailwind v4's `@theme`. Always reference these as Tailwind classes (`bg-cobalt`, `text-ink/55`, etc.), never hardcode the hex unless you're inside a `style={{ background: <solidColor> }}` swatch (a single solid color — see §0).

### Colors

| Token | Hex | Usage |
|---|---|---|
| `--color-paper` | `#eff0f4` | Light neutral surface accents (e.g. file-window chrome strip bg) |
| `--color-ink` | `#0d0e1c` | Primary text color, dark UI surfaces, borders (`border-ink/5`, `/8`, `/10`) |
| `--color-void` | `#07081a` | Reserved darkest tone (near-black) |
| `--color-panel` | `#11132e` | Reserved dark panel surface |
| `--color-cobalt` | `#2424e8` | **Primary brand color** — links, active states, primary accents, focus rings |
| `--color-glint` | `#9d9dff` | Secondary accent on dark surfaces (footer input focus ring) |
| `--color-lilac` | `#dedcff` | Soft background glow/blur blobs |
| `--color-coral` | `#ff5a3c` | Secondary accent — badges, destructive/remove actions, hover accents, ticker dot |
| `--color-mint` | `#b9f0c4` | Tertiary accent — success/in-cart states, "verified" badges |

Additional one-off colors used inline (not tokenized, kept consistent by convention):
- `#ffc24a` — amber, always the "middle" of a 3-dot macOS-style chrome (`coral`, `#ffc24a`, `mint`)
- `#ffb02e` — star rating fill color (`text-[#ffb02e]` via `Stars` icon)
- `#04050f` — footer background (near-void, darker than `ink`)
- **(Removed)** The old violet/magenta gradient stops (`#6d3df5`, `#9d5cff`, `#b06cff`, etc.) are no longer used — gradients were removed project-wide (see §0). Everything that used them is now solid **cobalt**. Preview swatches use single solid hexes (see `data/products.js`): `#5b7cfa`, `#1899a8`, `#b3a074`, `#4a2f7f`, `#ff5a3c`, etc. — each one a single flat color, never a blend.

**Opacity-modified usage is the norm, not the exception.** Almost all text/border colors are applied with Tailwind's slash-opacity syntax rather than a flat color: `text-ink/55`, `text-ink/45`, `text-ink/40`, `text-ink/35`, `border-ink/5`, `border-ink/10`. This is how visual hierarchy is built — full-opacity `ink` is reserved for headlines and high-emphasis text only.

### Fonts

| Token | Stack | Usage |
|---|---|---|
| `--font-display` | `"Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif` | All headings, product names, body copy (it's the default body font too) |
| `--font-mono` | `"Space Mono", ui-monospace, monospace` | Every label, eyebrow, button, nav link, price, meta tag, badge — see §3 |

Loaded via Google Fonts in [index.html](../index.html):
```html
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wdth,wght@12..96,75..100,300..800&family=Space+Mono:ital,wght@0,400;0,700;1,400&display=swap" rel="stylesheet" />
```
Both weights ranges are pulled deliberately (Bricolage's full variable axis, Space Mono regular/bold/italic) — don't swap in a static weight-only font file.

---

## 2. Global Surface

`body` (in `index.css`) sets the page-wide background — **every page must sit on this surface**, do not override `background` on a page-level wrapper:

```css
body {
  background-color: #f5f6fa;
  background-image:
    linear-gradient(rgba(13, 14, 28, 0.032) 1px, transparent 1px),
    linear-gradient(90deg, rgba(13, 14, 28, 0.032) 1px, transparent 1px);
  background-size: 32px 32px, 32px 32px;
  color: var(--color-ink);
  font-family: var(--font-display);
  -webkit-font-smoothing: antialiased;
  overflow-x: clip;
}
```
This is: an off-white base (`#f5f6fa`) + a faint 32px graph-paper grid (single-tone 1px guide lines — not a color gradient). This is the brand's signature "engineering paper" texture — it must show through on every light-themed page (storefront, product detail, account, auth). Only fully dark sections (Footer, solid-color banner sections) legitimately paint over it. *(The old soft cobalt/violet radial color washes were removed with the single-color change — see §0.)*

Global selection & focus:
```css
::selection { background: var(--color-cobalt); color: white; }
:focus-visible { outline: 2px solid var(--color-cobalt); outline-offset: 3px; border-radius: 2px; }
```
Never remove `:focus-visible` styling on interactive elements — it's the only focus indicator in the system.

---

## 3. Typography System

Two-font rule, applied with no exceptions anywhere in the codebase:

1. **`font-display` (Bricolage Grotesque)** — headlines, product titles, body paragraphs, quotes. This is the default (set on `body`), so most text doesn't need an explicit class.
2. **`font-mono` (Space Mono)** — anything that reads as *metadata, UI chrome, or a label*: nav links, buttons, badges, prices, eyebrows/kickers, form placeholders inside pill inputs, filenames, timestamps, category tags, "By X", ratings text, footer nav headers, counters. Always paired with `uppercase tracking-widest` (or `tracking-[0.2em]`/`[0.25em]`) and a small size (`text-[10px]`–`text-xs`).

**Rule of thumb:** if it's a UI label/system string → mono + uppercase + wide tracking + small. If it's a headline or reading content → display font, normal case (except giant hero/section headlines, which are uppercase — see below).

### Display headlines — the `.display-tight` utility

```css
.display-tight {
  font-variation-settings: "wdth" 78, "opsz" 96;
  font-weight: 800;
  letter-spacing: -0.015em;
  line-height: 0.92;
}
```
Applied to every big headline (H1/H2), always `uppercase`, always with a fluid `clamp()` size:
- Hero H1: `text-[clamp(3.2rem,10vw,8.5rem)]`
- Page header H1 (e.g. Products catalog): `text-[clamp(3rem,8vw,6rem)]`
- Section H2 (standard): `text-[clamp(2.4rem,6vw,4.5rem)]`
- Section H2 (narrower/FAQ): `text-[clamp(2.4rem,6vw,4rem)]`
- Sub-headline inside split layout (HowItWorks): `text-[clamp(2.4rem,5.5vw,4.2rem)]`
- Giant counter numerals: `text-[clamp(5rem,12vw,9rem)]` with `tabular-nums`

Every new page's H1/H2 must use `display-tight` + `uppercase` + a `clamp()` size in this family — never a fixed Tailwind size class (`text-6xl` etc.) for a hero/section headline.

### Highlighted headline word — `.text-aurora`

```css
.text-aurora {
  color: var(--color-cobalt);   /* SOLID cobalt — no gradient (see §0) */
}
```
Used to highlight one word/phrase inside a headline (e.g. "download**able.**" in the Hero) in solid cobalt. Use sparingly — one highlighted word per headline, at most once per page above the fold.

### Section "eyebrow" / kicker pattern

Every section in the app opens with a small mono kicker line above the headline:
```jsx
<p className="font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-cobalt">
  Fresh files
</p>
<h2 className="display-tight mt-4 text-[clamp(2.4rem,6vw,4.5rem)] uppercase">
  This week's drops.
</h2>
```
This eyebrow-then-headline pairing is mandatory for every new section — it's the strongest recurring rhythm in the whole design.

### Body copy

Regular paragraphs: `text-sm` or `text-base`/`text-lg` (hero subhead only), `leading-relaxed`, colored `text-ink/55`–`/70` (never full-opacity `ink` for paragraph copy — that's reserved for headlines).

---

## 4. Layout & Spacing System

- **Container:** `mx-auto max-w-7xl px-4 sm:px-6` — used on literally every section. New pages must wrap content in this exact container class (only the FAQ section narrows to `max-w-4xl` because it's reading-width content).
- **Section vertical rhythm:** `py-20 sm:py-28` for full sections, `py-14`/`py-10` for tighter bands (TrustBand, Categories/SellerCTA banner wrappers), `pt-14` top padding on any page root to clear the fixed navbar (see §12).
- **Grid patterns:**
  - Product/card grids: `grid gap-6 sm:grid-cols-2 lg:grid-cols-3`
  - Trust/feature grids: `grid gap-4 sm:grid-cols-2 lg:grid-cols-4`
  - Testimonial grid: `grid gap-6 md:grid-cols-3`
  - Two-column split (copy + visual/list): `grid items-center gap-12 md:grid-cols-2`
  - Footer nav columns: `grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]`
- **Breakpoints used:** Tailwind defaults — `sm` (640px), `md` (768px), `lg` (1024px). No custom breakpoints. Mobile-first classes throughout; `md:` is the "desktop layout kicks in" boundary for most two-column/pinned layouts.
- **Radius scale:** `rounded-lg`/`rounded-xl` (small elements: swatches, icon tiles, inputs), `rounded-2xl` (cards, panels, FAQ items), `rounded-3xl` (large gradient banners), `rounded-[20px]` (ProductCard — a bespoke value between xl/2xl), `rounded-full` (pills, buttons, badges, avatars, chips). Never use `rounded-md` or smaller on a user-facing surface — the system reads as "soft, rounded, pill-heavy."

---

## 5. Elevation / Shadow System

Three named shadow utilities in `@layer` — this is how depth is communicated instead of borders/outlines. **Never add a hard 1px border as a primary separator on a card** — use one of these.

```css
.shadow-desk {
  box-shadow:
    inset 0 1px 0 rgba(255,255,255,0.9),
    0 0 0 1px rgba(13,14,28,0.04),
    0 2px 4px rgba(13,14,28,0.04),
    0 12px 32px -8px rgba(13,14,28,0.14),
    0 28px 64px -18px rgba(36,36,232,0.14);
}
.shadow-float {
  box-shadow:
    inset 0 1px 0 rgba(255,255,255,0.9),
    0 0 0 1px rgba(13,14,28,0.04),
    0 4px 8px rgba(13,14,28,0.05),
    0 20px 48px -10px rgba(13,14,28,0.18),
    0 42px 88px -20px rgba(109,61,245,0.22);
}
.shadow-soft {
  box-shadow:
    0 0 0 1px rgba(13,14,28,0.04),
    0 1px 2px rgba(13,14,28,0.04),
    0 8px 20px -6px rgba(13,14,28,0.08);
}
```

**When to use which:**
- `shadow-soft` — default resting state for small/medium cards (trust cards, testimonial cards, FAQ items, avatar chips, form inputs).
- `shadow-desk` — resting state for "hero" surfaces: ProductCard, search bars, active nav pills, file-window widgets. Reads as "sitting on the desk."
- `shadow-float` — **hover/elevated state** — anything using `shadow-desk` or `shadow-soft` at rest typically transitions to `shadow-float` on hover, combined with a `-translate-y` lift (see §8/§11 for the exact hover recipe). Also the resting shadow for the biggest gradient banner sections (Categories, SellerCTA).

Standard hover-lift recipe (cards, trust items, testimonials):
```
transition-all duration-300 hover:-translate-y-1 hover:shadow-float
```
ProductCard uses a slightly bigger lift: `hover:-translate-y-1.5`.

---

## 6. Reusable CSS Utility Classes (full reference)

All defined in [src/index.css](../src/index.css). Reuse these by name — do not redefine equivalents with inline styles.

| Class | Purpose |
|---|---|
| `.display-tight` | Headline typography (see §3) |
| `.noise::after` | Subtle grain overlay for gradient preview panels — pair with `relative overflow-hidden` on the parent |
| `.ticker-track` / `@keyframes ticker-scroll` / `.ticker:hover .ticker-track` | Infinite horizontal marquee, pauses on hover (see §14) |
| `.shadow-desk`, `.shadow-float`, `.shadow-soft` | Elevation system (§5) |
| `.btn-gradient` | Primary CTA button fill + hover lift (see §8) |
| `.glass` | Frosted "glass" chip/panel surface (see §8/§9) |
| `.text-aurora` | Gradient-fill headline word (§3) |
| `.dot-grid-light` | White dot texture masked into an ellipse, used over dark gradient banner sections |
| `.sheen::before` | Diagonal glass highlight overlay for gradient preview panels (pairs with `.noise`) |
| `.faq-answer` / `.faq-item[data-open="true"] .faq-answer` | Grid-rows based accordion expand/collapse (smoother than max-height) |
| `.hint-bob` / `@keyframes hint-bob` | Small vertical bob animation (scroll-hint arrows) |
| `.cat-row .cat-swatch` | Hover-reveal preview swatch inside a category list row |

`@media (prefers-reduced-motion: reduce)` disables `.ticker-track`/`.hint-bob` animation and clamps all transition durations to `0.01ms` — this is handled globally in CSS, but GSAP-driven motion (see §15) must **also** check `prefers-reduced-motion` in JS and provide a non-animated fallback (every existing component already does this — follow the same `window.matchMedia("(prefers-reduced-motion: reduce)").matches` guard pattern).

---

## 7. Buttons

### Primary — `.btn-gradient` (now SOLID cobalt; name kept for compatibility)
```css
.btn-gradient {
  background-color: var(--color-cobalt);   /* SOLID single color — no gradient (see §0) */
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.2), 0 10px 30px -8px rgba(36,36,232,0.55);
  transition: all 0.3s ease;
}
.btn-gradient:hover {
  transform: translateY(-2px);
  background-color: #1a1acc;               /* slightly darker cobalt */
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.25), 0 16px 40px -8px rgba(36,36,232,0.7);
}
```
Always paired with: `rounded-full px-{5-8} py-{1.5-4} font-mono text-[11px]/text-xs font-bold uppercase tracking-widest text-white`. This is the button for every primary action: Search, Subscribe, Checkout (drawer default state), Clear filters, "Search" in hero form.

### Secondary (solid ink)
Used for the cart drawer's checkout button at rest: `bg-cobalt ... hover:bg-ink hover:shadow-float`, i.e. cobalt fill that inverts to solid `ink` on hover. Same mono/pill/uppercase treatment.

### Secondary (solid white, on dark background)
Used inside the SellerCTA gradient banner: `rounded-full bg-white px-8 py-4 font-mono text-xs font-bold uppercase tracking-widest text-ink`, with a black-ish drop shadow (`shadow-[0_16px_40px_-10px_rgba(0,0,0,0.5)]`) that deepens on hover, plus the same `-translate-y-0.5` hover lift.

### Toggle / filter pill (active vs inactive)
Category filter buttons on Products page:
```jsx
className={`rounded-full px-4 py-1.5 font-mono text-[11px] font-bold uppercase tracking-widest transition-all duration-300 ${
  active ? "bg-ink text-white shadow-desk" : "glass text-ink/55 hover:text-cobalt"
}`}
```
This active/inactive pill pattern (solid ink = active, `.glass` = inactive) is the standard for any toggle group (filters, tabs).

### Disabled state
`disabled:opacity-40` and guard hover styles behind `enabled:` variants (see CartDrawer checkout button) — never let a disabled button visually react to hover.

### Icon/text-only actions
Small "×" remove/close buttons: plain `font-mono` glyph, `text-ink/40 hover:text-coral transition-colors`, no background/border.

---

## 8. Inputs

All text inputs are **pill-shaped**, white or glass fill, mono font, soft shadow, cobalt focus ring:
```
rounded-full bg-white px-5 py-3 font-mono text-sm text-ink shadow-desk outline-none
placeholder:text-ink/40 focus:ring-2 focus:ring-cobalt/25
```
Variants seen:
- Compact navbar search: smaller padding (`px-3.5 py-1.5`, `text-[11px]`), `shadow-soft`, and it **grows on focus** (`w-44 focus:w-56 transition-all`).
- Hero search: embedded inside a bigger pill container (`bg-white p-2 shadow-desk`) alongside a leading search icon and a trailing `.btn-gradient` submit button, rather than being a bare `<input>`.
- Dark-surface input (Footer newsletter): `bg-white/5 border border-white/15 text-paper placeholder:text-paper/35 focus:border-glint/50 focus:ring-2 focus:ring-glint/25` — same pill shape, inverted palette.

**Rule:** every text input in this project is `rounded-full`, mono type, and uses a `focus:ring-2` in either `cobalt/25` (light surfaces) or `glint/25` (dark surfaces). Never use square/`rounded-md` inputs or a browser-default focus outline.

---

## 9. Chips, Pills & Badges

### `.glass` utility
```css
.glass {
  background: rgba(255, 255, 255, 0.72);
  border: 1px solid rgba(13, 14, 28, 0.05);
  box-shadow: 0 1px 2px rgba(13,14,28,0.04), 0 8px 20px -8px rgba(13,14,28,0.08);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
}
```
Used for: the hero eyebrow pill, perk chips ("Instant delivery", "7-day refunds"...), inactive filter pills, popular-search-term chips. Always `rounded-full`, mono text, small/uppercase.

### Category/format tag on a card
`font-mono text-[10px] uppercase tracking-widest text-cobalt` — plain text, no background, used for "Category · by Creator" lines.

### Badges (bestseller/top-rated ribbon)
`rounded-full bg-coral px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-white shadow-soft` — solid coral, top-right corner of a product preview panel.

### Count/format pill on product preview
Top-left "file count" pill: `rounded-full bg-white/85 px-2.5 py-1 font-mono text-[10px] font-bold uppercase text-ink shadow-soft backdrop-blur-sm`.
Bottom-right rotated "format" tag: `rotate-[-4deg] rounded-lg bg-ink/85 px-2.5 py-1 font-mono text-lg font-bold text-white shadow-soft backdrop-blur-sm`, rotates further and scales up on card hover.

### "Verified"/status pill
`rounded-full bg-mint/50 px-2.5 py-1 font-mono text-[9px] font-bold uppercase tracking-widest text-ink/70` (Testimonials "Verified buyer").

### Numbered step badge (mono, circular)
`grid h-11 w-11 place-items-center rounded-xl bg-cobalt font-mono text-sm font-bold text-white shadow-soft` — solid cobalt, used for HowItWorks step numbers; same shape family used for icon tiles (TrustBand, Categories) but with `bg-cobalt/8 text-cobalt` at rest, inverting to solid cobalt on hover.

---

## 10. Cards

### ProductCard — the "OS window on paper" pattern
This is the single most important reusable component pattern — reuse this exact structure for anything product/file-like (product detail thumbnail, order line item, library entry, admin file row preview):
1. Outer: `rounded-[20px] bg-white shadow-desk`, hover → `-translate-y-1.5 shadow-float`, `transition-all duration-300`.
2. **Chrome strip** (top): three small colored dots (`coral/80`, `#ffc24a/80`, `mint`) + mono filename + mono version tag right-aligned. This mimics a desktop app title bar.
3. **Matted preview**: the artwork/gradient sits inside a padded frame (`px-2.5` on the card, then `rounded-xl` on the preview itself) — never bleeds edge-to-edge. Preview div gets `.noise .sheen relative aspect-[4/3] overflow-hidden` plus an inset shadow (`shadow-[inset_0_0_0_1px_rgba(13,14,28,0.06),inset_0_1px_6px_rgba(13,14,28,0.12)]`) and its background scales up slightly on hover (`group-hover:scale-[1.06]`).
4. Overlaid on the preview: top-left count pill, top-right badge (optional), bottom-right rotated format tag (see §9).
5. **Body**: category+creator mono line → display-font title (`text-xl font-bold`) → star rating + mono meta → blurb paragraph (`text-sm text-ink/55`) → footer row (`mt-auto border-t border-ink/6 pt-4`) with price (display font, `text-2xl font-bold`) + size/lifetime mono caption on the left, action button on the right.
6. Action button swaps state: `.btn-gradient` "Add to cart" → `bg-mint text-ink shadow-soft` "✓ In cart" once added.

### Trust card (feature callout)
`rounded-2xl bg-white p-5 shadow-soft`, hover → lift + `shadow-float`. Left: icon tile (`h-11 w-11 rounded-xl bg-cobalt/8 text-cobalt`, inverts to solid cobalt bg + white icon on group-hover). Right: bold title (display font, 15px) + small muted body text.

### Testimonial ("quote") card
`rounded-2xl bg-white p-7 shadow-soft` + hover lift. A gradient circular quote-mark badge overlaps the top edge (`absolute -top-4 left-6`). Stars → blockquote → footer row with gradient-fill initials avatar, name/role, and a "Verified buyer" mint pill pushed right with `ml-auto`.

### FAQ accordion item
`rounded-2xl bg-white px-5 shadow-soft`, becomes `shadow-desk` when open (`data-open="true"`). Row = numbered index (mono, cobalt) + question (display font, bold) + a `+` glyph that rotates 45° and turns coral when open. Answer uses the `.faq-answer` grid-rows trick, not `max-height` or `AnimatePresence`.

### File-window (Hero desk widget)
Same chrome-strip-over-preview idea as ProductCard but smaller, draggable (GSAP `Draggable`), rounded corners on both the whole widget and the inner preview, `border border-white/60 bg-white/90 backdrop-blur-md` (glassier than the standard product card).

### "Terminal" empty-state card
Used for zero-results (Products page): a small `rounded-2xl bg-white shadow-desk` window with a 3-dot chrome strip labeled `not-found.txt`, centered bold message + muted suggestion text + a `.btn-gradient` "Clear filters" action. Reuse this exact window chrome for any other empty state (empty cart, empty library, empty admin table) — swap only the filename label and message.

---

## 11. Solid-Color Banner Sections (full-bleed color blocks)

Two sections (Categories, SellerCTA) use the same "big rounded solid-color card" formula — reuse it for any future full-width promo/CTA block:
- `relative overflow-hidden rounded-3xl bg-cobalt p-8 sm:p-14 (or px-6 py-16 sm:px-12 sm:py-20) shadow-float`, text set to white. **Solid cobalt — no gradient (see §0).**
- One or two `absolute` blurred blob divs for ambient glow (`h-[24rem] w-[24rem] rounded-full bg-white/15 blur-[110px]` style, positioned off-canvas at a corner).
- `.dot-grid-light` overlay div for texture.
- Content wrapped in a `relative` div so it sits above the decorative layers.
- Mono white/60 eyebrow → white `display-tight` headline → white/75 body copy → perk chips (`rounded-full border border-white/25 bg-white/10 ... backdrop-blur-sm`) and/or a solid-white CTA button (see §8).

Category rows inside the Categories banner: each is a `Link` styled as a `group flex items-center` row with `border-b border-white/15`, hover state flips the whole row to `bg-white text-cobalt shadow-float`. Icon tile, count, big label, blurb, hover-reveal gradient swatch (`.cat-swatch`), and an arrow that translates right on hover — reuse this exact row pattern for any future "big link list" (e.g. account settings list, admin nav).

---

## 12. Navigation Bar

Fixed, translucent, blurred, always present:
```
fixed inset-x-0 top-0 z-50
border-b border-ink/5 bg-white/70 shadow-[0_1px_24px_rgba(13,14,28,0.05)] backdrop-blur-xl
h-14 (nav content height)
```
Contents, left to right: mono bold logo wordmark (brand name in lowercase + `.tld`, with the last segment in `text-cobalt`) → primary nav links (mono, uppercase, wide tracking, active = `text-cobalt underline underline-offset-4`, inactive = `text-ink/55 hover:text-ink`) → search input (grows on focus) → a **scroll-progress percentage readout** (`000%` → updates live via GSAP ScrollTrigger) → cart button (`.btn-gradient` pill with a coral item-count badge).

Below the nav row, a full-width **2px scroll-progress bar** (`h-[2px] bg-ink/5` track, inner **solid `bg-cobalt`** fill driven by the same ScrollTrigger `onUpdate`). This "download meter" motif (scroll = a file downloading) is a signature brand detail — keep it on every page, don't strip it out for e.g. auth pages.

Every page's root wrapper needs `pt-14` (or the fixed-height equivalent) to clear this bar.

Mobile: primary nav links collapse to just a "Products" link at `sm:hidden`; search form is `hidden md:block`.

---

## 13. Footer

Full-bleed dark section, breaks out of the light "paper" theme deliberately:
```
border-t border-white/8 bg-[#04050f] text-paper
```
Structure: a raised glass newsletter card up top (`rounded-2xl border border-paper/10 bg-white/5 p-7 sm:p-9 backdrop-blur-sm`, headline + subcopy + email input + `.btn-gradient` Subscribe button) → a 4-column grid (`md:grid-cols-[1.4fr_1fr_1fr_1fr]`): brand blurb, Shop links, Platform links, Contact — column headers are mono `text-[11px] uppercase tracking-widest text-paper/40`, links `hover:text-coral` — → a bottom bar with copyright and a tagline, both mono/uppercase/muted, separated by `border-t border-paper/15`.

Reuse this footer unmodified across every page (it's rendered once in `App.jsx`, not per-page) — do not create page-specific footers.

---

## 14. Ticker / Marquee

`Ticker.jsx` + the `.ticker-track`/`@keyframes ticker-scroll` CSS: an infinite horizontal scroll of short mono phrases separated by a cobalt `✦`, duplicated twice back-to-back (`<Run /><Run />`) so the loop is seamless, `animation: ticker-scroll 36s linear infinite`, paused on hover, disabled entirely under reduced-motion. Wrapper: `overflow-hidden border-y border-ink/5 bg-white/60 backdrop-blur-sm`, marked `aria-hidden="true"` (decorative, not content). Reuse this component as-is if a future page needs a scrolling strip (e.g. "as seen in" logos, live sales ticker) — don't rebuild the marquee mechanism from scratch.

---

## 15. Cart Drawer (slide-in panel pattern)

Reuse this exact pattern for any future slide-in panel (e.g. a filters drawer, notifications panel):
- A full-screen click-to-close scrim: `fixed inset-0 z-[60] bg-ink/40`, opacity toggled with `transition-opacity duration-300`, `pointer-events-none` when closed.
- The panel itself: `fixed right-0 top-0 z-[70] h-full w-[380px] max-w-[92vw] bg-white shadow-[-24px_0_64px_rgba(0,0,0,0.6)]`, slides with `translate-x-full ↔ translate-x-0` over `duration-400 ease-[cubic-bezier(0.32,0.72,0,1)]`.
- Three-part internal layout: sticky header (title + item count in cobalt brackets + `✕` close), scrollable middle (`flex-1 overflow-y-auto`), sticky footer (total + primary action button + a muted mono reassurance line).
- Empty state inside: centered display-font bold statement + muted mono caption (same voice as the "terminal" empty state elsewhere).

---

## 16. Icon System

Custom hand-drawn SVG icon set in [src/components/Icons.jsx](../src/components/Icons.jsx) — **do not pull in an icon library** (Lucide, Heroicons, etc.) for new work; add new icons to this file following the exact same shape:
```jsx
const base = {
  viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
  strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round",
  "aria-hidden": true,
};
export const NewIcon = (props) => (
  <svg {...base} {...props}> ... </svg>
);
```
Existing icons: `Zap`, `Shield`, `Refresh`, `CheckCircle`, `Star` (filled, no stroke), `ImageIcon`, `Play`, `FileText`, `Music`, `Layout`, plus a `Stars` composite (renders N `Star`s in `text-[#ffb02e]`, default count 5). Icons are always sized via `className="h-X w-X"` passed as props, colored via `currentColor`/parent `text-*` class, and marked `aria-hidden` since they're always paired with visible text.

---

## 17. Motion & Animation System

Stack: **GSAP** (+ `@gsap/react`'s `useGSAP` hook, `ScrollTrigger`, `Draggable`) for animation, **Lenis** for smooth-scroll. Both are wired once in `App.jsx`:
- `useSmoothScroll()` instantiates `Lenis` (`lerp: 0.12`) synced to GSAP's ticker, skipped entirely if `prefers-reduced-motion` or a `?nosmooth` query param is present (kept for deterministic screenshots/automation — preserve this escape hatch).
- `ScrollReset` resets scroll position + refreshes `ScrollTrigger` on every route change.

### Conventions every component follows — replicate these exactly in new components:
1. Wrap animation setup in `useGSAP(() => { ... }, { scope, dependencies: [...] })` with a `scope` ref on the section root — never a bare `useEffect` + manual `gsap.context`.
2. **Scroll-triggered entrance reveals** for below-the-fold sections, always the same shape:
   ```js
   gsap.fromTo(".target-class",
     { y: 30–60, opacity: 0 },
     { y: 0, opacity: 1, duration: 0.55–0.75, ease: "power3.out", stagger: 0.07–0.12,
       scrollTrigger: { trigger: scope.current, start: "top 65%–80%" } }
   );
   ```
   Larger `y` offset and longer duration for bigger/heavier elements (testimonial/featured cards: `y:48-60`), smaller for tight lists (trust cards, FAQ items: `y:30-32`).
3. **Above-the-fold hero-style reveals** use a `gsap.timeline()` with `fromTo` (not `.from()` — explicit start *and* end state avoids StrictMode/HMR leaving elements stranded off-screen), staggered in this order: headline lines rise via `overflow-hidden` wrapper + inner `yPercent: 115 → 0`, then eyebrow, then subhead/CTA/chips/stats fade+rise together, then any illustrative elements (Hero's draggable file windows) drop in with a `bounce.out` ease.
4. **Idle micro-motion**: once an intro timeline completes, add a slow infinite `yoyo: true, repeat: -1` sway (e.g. Hero's file windows bob ±9px with a slight rotation, `sine.inOut`, ~2.4s+, staggered per-element delay) so the page never feels static.
5. **Pin + scrub** for the one "process" section (HowItWorks): `gsap.matchMedia()` splits behavior at `768px` — desktop pins the section (`pin: true, scrub: 0.8`) and scrubs a progress bar + counter + step opacity across a fixed scroll distance (`end: "+=2200"`); mobile gets an honest non-pinned staggered reveal instead, same content. Follow this exact "pin desktop, honest-stagger mobile" split if a new page needs a scroll-driven pinned sequence.
6. **Draggable elements** (Hero's file windows): `Draggable.create(cards, { bounds: containerRef.current, inertia: false, onClick: () => navigate(...) })`, set up only after the intro timeline's `onComplete`.
7. **Always guard with reduced-motion**: `const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;` — if true, skip straight to the final visual state (no animation), never leave elements at `opacity:0` waiting on a timeline that won't run.
8. **Hover micro-interactions are CSS, not GSAP** — `transition-all duration-300` + Tailwind `hover:` variants (translate/scale/shadow/color) for buttons, cards, badges. Reserve GSAP for scroll/intro/idle/drag choreography, not simple hover states.

---

## 18. Accessibility Rules (non-negotiable, already established)

- `:focus-visible` outline (cobalt, 2px, 3px offset) must remain on every interactive element — never `outline: none` without an equivalent replacement.
- Decorative elements (icons paired with visible text, blur blobs, dot-grid textures, the ticker, chrome-strip dots) get `aria-hidden="true"`.
- Interactive icon-only controls get an explicit `aria-label` (e.g. "Close cart", "Remove {name}").
- Toggle/filter buttons use `aria-pressed`; accordions use `aria-expanded`; dialogs (cart drawer) use `role="dialog" aria-label="..."`.
- Respect `prefers-reduced-motion` in **both** the global CSS media query (§6) and per-component GSAP logic (§17.7) — this is a dual requirement, not either/or.
- Form inputs always have a visible placeholder **and** an `aria-label` (search inputs use a placeholder that's decorative-ish, so the `aria-label` carries the real accessible name).

---

## 19. Content & Copy Voice

- Lowercase, punchy, slightly irreverent copy: "Everything downloadable.", "This week's drops.", "Five shelves. One checkout.", "You make things? Sell the file."
- Headlines end with a period even when short ("All files.", "0 results.").
- Numbers are concrete and specific, never vague: "12,480 files online now", "2,100+ buyers", "4.9 from 2,100+ buyers" — new pages should invent equally specific-sounding stats rather than generic marketing copy.
- Mono meta-text is written like system output/file metadata: `not-found.txt`, `v1.4`, `aurora-gradients.png`, `12,480 files online now` — lean into the "this is a file system" conceit anywhere a label is needed.
- Micro-copy is reassuring and concrete about mechanics: "Instant delivery after payment", "Re-download anytime from your library", "no argument" (refunds) — avoid vague trust language ("we care about quality") in favor of mechanism-level promises.

---

## 20. Applying This System to New Pages

When building anything not yet in the codebase (auth/login/signup, product detail, checkout, account/library, seller/admin dashboard), follow this checklist before writing JSX:

1. Root wrapper: `pt-14` to clear the navbar, sits on the global `body` paper texture (§2) unless it's a full gradient-banner takeover page.
2. Page header: eyebrow (mono, cobalt, uppercase, wide tracking) → `display-tight uppercase` headline with a `clamp()` size from §3's scale → optional perk chips (`.glass` pills) → optional pill search/filter row — mirror the Products page header almost exactly for any other "browse/list" page.
3. Any card grid: reuse ProductCard's exact visual language (chrome strip + matted preview + mono meta + display title + footer price/action row) for anything file/product-like; reuse the trust-card or testimonial-card shape for anything else card-like.
4. Any form (login, signup, checkout, upload): pill-shaped `rounded-full` text inputs per §9, `.btn-gradient` primary submit button, mono uppercase field micro-labels, `shadow-desk`/`shadow-soft` container framing (e.g. wrap a login form in a `rounded-2xl bg-white shadow-desk p-8` card, centered on the page).
5. Any full-width promo/banner (e.g. "become a seller" repeated elsewhere, checkout upsell): reuse the gradient-banner formula in §11 verbatim.
6. Empty/zero states (empty cart is done; empty library, empty search, empty admin table): reuse the "terminal window" empty-state pattern in §10.
7. Any scroll-triggered reveal: copy the `useGSAP` + `ScrollTrigger` `fromTo` snippet in §17.2, adjust only `y` offset/duration/stagger to match element weight.
8. Run every new interactive element through §18's accessibility checklist before considering it done.
9. Icons: add to `Icons.jsx` in the existing stroke style (§16) rather than importing a new icon set.
10. Never introduce a new color, font, radius, or shadow value outside what's cataloged in §1/§5/§4 — if a new page seems to need one, it almost certainly should reuse an existing token instead.
