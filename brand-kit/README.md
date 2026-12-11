# The Mudroom brand kit

Everything another app needs to look and feel like the Mudroom by 4 Pottery. The values are taken straight from the Mudroom's own code (`src/app/globals.css`, `src/app/layout.tsx`, `src/components/site-header.tsx`), so the two stay in step.

Open `preview.html` in a browser to see all of it on one page.

## What's in the folder

| Path | What it is | Use it when |
|---|---|---|
| `tokens/tailwind-v4.css` | The Mudroom's exact Tailwind v4 setup: colours, fonts and the shared button, form, chip and card classes | The new app uses Tailwind v4 (like the Mudroom). Easiest option. |
| `tokens/tokens.css` | The same thing in plain CSS, plus header, footer, badge and notice styles | No Tailwind, or a non-React app |
| `tokens/tokens.json` | Every token as data, with a note on what each is for | Native apps, design tools, or generating your own theme |
| `assets/logo/` | 4 Pottery logo, white and gold on transparent | The header |
| `assets/app-icons/` | Favicon, Apple touch icon, 192/512 app icons, maskable icon | Browser tab, home-screen install, manifest |
| `preview.html` | Visual reference sheet | Checking the new app side by side |

## Name

- In sentences: **the Mudroom** (capital M, lowercase "the" mid-sentence). In titles and the header: **The Mudroom**.
- Short name (app icon label, tight spaces): **Mudroom**.
- The full name is **The Mudroom by 4 Pottery**. "4 Pottery" always has a space and uses the numeral.
- The footer says: *The Mudroom is part of 4 Pottery, Toronto.*

## Colours

| Token | Hex | Use |
|---|---|---|
| `background` | `#f6f5f0` | Page background, a warm cream. Never plain white for the page. |
| `surface` | `#ffffff` | Cards, inputs, menus sitting on the cream |
| `foreground` | `#0a0f0e` | Body text |
| `muted` | `#5b6662` | Secondary text, hints, captions, eyebrows |
| `line` | `#e1e5e1` | Borders and dividers |
| `brand` | `#283e36` | Primary buttons, links, focus ring |
| `brand-dark` | `#1a3a2c` | Header bar, browser/app theme colour |
| `brand-hover` | `#347f66` | Hover on brand buttons and links |
| `brand-soft` | `#e4eee9` | Selected chips, highlighted panels |
| `gold` | `#c5b675` | Accent, **on dark green only** |

Status colours (Tailwind's own palette): success `#ecfdf5` / `#065f46` (emerald-50 / 800), error `#fef2f2` / `#b91c1c` (red-50 / 700), warning `#fffbeb` / `#78350f` (amber-50 / 900).

**Contrast (WCAG):**

| Pair | Ratio | OK for |
|---|---|---|
| foreground on background | 17.7 : 1 | Anything |
| muted on background | 5.5 : 1 | Body text |
| white on brand | 11.5 : 1 | Anything |
| white on brand-hover | 4.8 : 1 | Body text (fine for hover state) |
| gold on brand-dark | 6.1 : 1 | Anything |
| brand-dark on brand-soft | 10.5 : 1 | Anything |
| **gold on background** | **1.9 : 1** | **Never for text.** Gold lives on green. |

Proportions: mostly cream and white, green for the header and actions, gold as a small spark (a badge, the header call-to-action, the wordmark on hover).

## Fonts

The same typefaces as 4pottery.ca, both free on Google Fonts.

- **Assistant** (`font-sans`): everything by default. Body text is **17px**. Weights 400, 500, 600, 700.
- **Merriweather Sans** (`font-display`): headings, the "The Mudroom" wordmark, big numbers. Always bold (700).

In Next.js (how the Mudroom does it):

```tsx
import { Assistant, Merriweather_Sans } from "next/font/google";

const assistant = Assistant({ variable: "--font-assistant", subsets: ["latin"] });
const merriweatherSans = Merriweather_Sans({ variable: "--font-merriweather-sans", subsets: ["latin"] });

// <html className={`${assistant.variable} ${merriweatherSans.variable} h-full antialiased`}>
// <body className="flex min-h-full flex-col font-sans text-[17px]">
```

Anywhere else:

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Assistant:wght@400;500;600;700&family=Merriweather+Sans:wght@400;700&display=swap">
```

### Type scale

| Role | Tailwind | Size |
|---|---|---|
| Page title (h1) | `font-display text-3xl font-bold` | 30px |
| Hero (home page) | `font-display text-4xl sm:text-5xl font-bold leading-tight` | 36px, 48px from tablet up |
| Section heading | `font-display text-xl font-bold` | 20px |
| Body | `text-[17px]` (set on body) | 17px |
| Secondary | `text-sm text-muted` | 14px |
| Caption / hint | `text-xs text-muted` | 12px |
| Eyebrow label | `text-xs font-semibold uppercase tracking-wide text-muted` | 12px caps |

## Shape and layout

- **Buttons and chips are pills** (`rounded-full`). Inputs `rounded-lg` (8px), tiles and photos `rounded-xl` (12px), cards `rounded-2xl` (16px).
- Borders are 1px `line`. Shadows are rare: only floating things (menus, toasts) get `shadow-lg`.
- Content column: `max-w-5xl` (64rem) centred, side padding `px-4`, `sm:px-6`. Page top padding `pt-6`, bottom `pb-16`.
- Cards: `p-5`, `sm:p-6`.
- Mobile first. Respect iPhone safe areas (`env(safe-area-inset-top)` in the header, `env(safe-area-inset-bottom)` in the footer).

## Components

All of these exist as classes in both CSS files.

- **`.btn-primary`**: brand green pill, white semibold text, hover to `brand-hover`. One per screen for the main action.
- **`.btn-secondary`**: outlined pill (foreground at 70%), hover turns border and text `brand-hover`.
- **`.field-label` / `.field-input` / `.field-hint`**: label 14px medium; input white with `line` border, brand border and soft brand ring on focus; hint 12px muted.
- **`.chip` + `.chip-body`**: tap-to-select options. Checked = brand border, `brand-soft` fill, `brand-dark` text and a ✓.
- **`.card`**: white, `line` border, 16px radius.
- **Badge** (`.badge` in plain CSS; Tailwind: `rounded-full bg-gold px-1 text-[11px] font-bold leading-4 text-brand-dark`): counts on the dark header.

### Header

The header is the strongest brand signal; copy it closely.

- Sticky, full width, `bg-brand-dark`, white text.
- Left: 4 Pottery logo (`h-10` on desktop, `h-8`/`h-7` on small phones) linking to https://4pottery.ca, then a thin white/30% vertical divider, then **The Mudroom** in `font-display font-bold tracking-tight`, 20px, turning gold on hover.
- Right: nav links in white at 14px; signed-out visitors get a gold **Get started** pill (`bg-gold text-brand-dark`, hover to white).
- Icons are inline SVG, 24×24 viewBox, `stroke="currentColor"`, `strokeWidth="2"`, round caps and joins (Lucide style), shown at 20px.

### Footer

Top border in `line`, centred `text-sm text-muted`: "The Mudroom is part of **4 Pottery**, Toronto." with a brand-coloured link, then a 12px line of policy links.

## App icons and install

- Theme colour `#1a3a2c` (`brand-dark`), background colour `#f6f5f0` (cream).
- `icon-512.png` / `icon-192.png`: the 4 Pottery mark, white and gold on dark green. `icon-maskable-512.png` has the safe-zone padding Android needs.
- `favicon-64.png` as the tab icon, `apple-touch-icon.png` (180px) for iPhone.
- On iPhone use status bar style `default` (not `black-translucent`), and make the page's `html` background `brand-dark` in standalone mode so the strip under the clock reads as part of the green header.

## Voice

How the Mudroom writes, so the new app sounds the same:

- **Plain and warm**, like a potter talking to another potter at the studio. Short sentences.
- **Sentence case** for everything: buttons, headings, menu items ("Start a project", "Get started", "Share to socials").
- **Canadian spelling**: catalogue, colour, favourite.
- Use the craft's own words: pieces, pots, clay body, glaze layers, greenware, bisque, glaze firing, kiln.
- Say what will happen and who will see it ("It's shared in the Mudroom from the start, so others can follow along").
- **Safety line, keep it:** "We never certify any glaze combination as food safe."

## Don'ts

- No gold text on cream or white.
- No square or slightly-rounded buttons; buttons are pills.
- No pure white page background; the page is cream, cards are white.
- No other accent colours (blue links, purple highlights). Green and gold only, plus the status colours for messages.
- Don't stretch or recolour the logo; it is made for dark green backgrounds.
