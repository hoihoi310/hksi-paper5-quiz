---
name: Quz HKSI Pro
description: Oxford Seminar default theme with 4 user-selectable study palettes (Oxford, CFA/UWorld Exam Pro, Kyoto Indigo & Washi, and Kindle Sepia Night Study).
colors:
  oxford-navy: "#1b365d"
  oxford-navy-deep: "#132642"
  oxford-navy-hover: "#284a7a"
  oxford-navy-tint: "#edf2f8"
  oxford-navy-border: "#a9bdd9"
  ivory-paper: "#faf8f4"
  sheet-white: "#ffffff"
  folio-subtle: "#f1ede4"
  charcoal-ink: "#1a202c"
  slate-ink: "#47505e"
  muted-ink: "#646e7d"
  shell-ivory: "#faf8f4"
  shell-mist: "#b8c9e0"
  folio-hairline: "#e2dcce"
  folio-rule: "#c5bcab"
  flag-amber: "#a15c07"
  flag-amber-bg: "#fef7e8"
  flag-amber-border: "#e5c687"
  sage-pass: "#2e6f5e"
  sage-pass-bg: "#ecf6f3"
  sage-pass-border: "#a7d3c7"
  oxford-burgundy: "#8c2d38"
  oxford-burgundy-bg: "#fdf2f3"
  oxford-burgundy-border: "#e5b4ba"
typography:
  headline:
    fontFamily: "\"PingFang HK\", \"Noto Sans TC\", \"Hiragino Sans CNS\", \"Microsoft JhengHei\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  title:
    fontFamily: "\"PingFang HK\", \"Noto Sans TC\", \"Hiragino Sans CNS\", \"Microsoft JhengHei\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.4
  body:
    fontFamily: "\"PingFang HK\", \"Noto Sans TC\", \"Hiragino Sans CNS\", \"Microsoft JhengHei\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.7
  label:
    fontFamily: "\"PingFang HK\", \"Noto Sans TC\", \"Hiragino Sans CNS\", \"Microsoft JhengHei\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.35
  mono:
    fontFamily: "\"JetBrains Mono\", \"SF Mono\", \"Cascadia Mono\", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1.4
    fontFeature: "\"tnum\" 1"
rounded:
  sm: "6px"
  md: "8px"
  lg: "12px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.oxford-navy}"
    textColor: "{colors.shell-ivory}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "10px 20px"
  button-primary-hover:
    backgroundColor: "{colors.oxford-navy-hover}"
  button-secondary:
    backgroundColor: "{colors.sheet-white}"
    textColor: "{colors.charcoal-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
  sheet-card:
    backgroundColor: "{colors.sheet-white}"
    textColor: "{colors.charcoal-ink}"
    rounded: "{rounded.lg}"
    padding: "24px"
  shell-header:
    backgroundColor: "{colors.oxford-navy}"
    textColor: "{colors.shell-ivory}"
    padding: "10px 16px"
  input-field:
    backgroundColor: "{colors.sheet-white}"
    textColor: "{colors.charcoal-ink}"
    rounded: "{rounded.md}"
    padding: "10px 12px"
---

# Design System: Quz HKSI Pro

## Overview

**Creative North Star: "Oxford Seminar Study Desk (牛津大學講義)" — with 4 User-Selectable Reading Themes**

Quz HKSI Pro defaults to the **Oxford Seminar** palette—classic Oxford Navy (`#1b365d`), glare-free Ivory Paper (`#faf8f4`), and restrained academic burgundy and sage state signals—built for Hong Kong financial practitioners studying across desktop desks and MTR commutes. Because study lighting varies between daytime office screens, MTR cabins, and late-night review sessions, the top navigation shell includes a persistent `ThemeSwitcher` (`localStorage` key `quz_theme`, initialized pre-paint in `layout.tsx`) offering four curated study palettes sharing identical layout, contrast discipline, and component geometry:

1. **牛津講義 (`oxford`, default):** Oxford Navy `#1b365d` + Ivory Paper `#faf8f4` + Burgundy `#8c2d38` / Sage `#2e6f5e`.
2. **考場儀表 (`uworld`):** Deep Slate `#1e293b` + Cool Ground `#f4f6f9` + Ocean Blue `#0369a1` (CFA / UWorld style).
3. **靛藍和紙 (`indigo`):** Kyoto Indigo `#1e2d4c` + Washi Paper `#f6f5f0` + Vermilion Seal `#b83b2a`.
4. **夜讀護眼 (`sepia`):** Espresso Shell `#3a2e28` + Warm Sepia Paper `#f3efe6` + Terracotta `#9a4a2e` (low-blue-light night reading).

**Key Characteristics:**
- Semantic CSS custom properties (`--bg-ground`, `--bg-surface`, `--bg-shell`, `--accent-pine`, `--state-flag`, `--state-pass`, `--state-error`) drive all four themes with zero component duplication.
- Compact operational first viewport on `/` putting Paper 1 & Paper 5 immediately above the fold.
- Signature **Statutory Margin Rail** on exam/guide cards, **Compact 60-Question CBE Matrix Navigator**, and **70% pass-benchmark tick line** on chapter diagnostic bars.

## Colors

Default theme (`[data-theme="oxford"]`) tokens are declared in YAML frontmatter; alternate user themes override only the `:root[data-theme="..."]` custom properties in `web/src/app/globals.css`.

### Primary (Oxford Default)
- **Oxford Navy** (`#1b365d`): Sticky shell header, primary buttons, active track filter, and active CBE question cell.
- **Oxford Navy Hover** (`#284a7a`): Primary interactive hover state.
- **Oxford Tint** (`#edf2f8`) & **Border** (`#a9bdd9`): Selected MCQ option fill, recommended SKU highlight, and precompiled breakdown panel.

### Neutral (Oxford Default)
- **Ivory Paper** (`#faf8f4`): Page canvas ground.
- **Sheet White** (`#ffffff`): Cards, reading canvas, modals, and official receipts.
- **Folio Subtle** (`#f1ede4`): Tab trays, table headers, roadmap strips, and statutory margin rails.
- **Charcoal Ink** (`#1a202c`), **Slate Ink** (`#47505e`), **Muted Ink** (`#646e7d`): Text hierarchy (>4.8:1 on paper).
- **Shell Ivory** (`#faf8f4`) & **Shell Mist** (`#b8c9e0`): Foreground and muted text on dark shell headers.

### Semantic States
- **Flag Amber** (`#a15c07`, bg `#fef7e8`, border `#e5c687`): CBE review flags, timer warnings, skipped questions, free-trial strips.
- **Sage Pass** (`#2e6f5e`, bg `#ecf6f3`, border `#a7d3c7`): Verified pass (≥70%), correct answers, unlocked entitlements.
- **Oxford Burgundy** (`#8c2d38`, bg `#fdf2f3`, border `#e5b4ba`): Wrong answers, mistake-book drill counts, final-minute timer alert, and errors.

### Named Rules
**The Token-Only Theme Rule.** Every component consumes semantic utility classes (`bg-ground`, `bg-surface`, `bg-shell`, `bg-pine`, `text-ink`, `border-hairline`) rather than hardcoded Tailwind palette classes, guaranteeing all 4 user themes switch cleanly without contrast regressions.
**The Zero-Flash Theme Rule.** `layout.tsx` runs a minimal synchronous head script reading `quz_theme` from `localStorage` before first paint so returning users never see a flash of the default palette.

## Typography

**UI & Reading Stack:** `"PingFang HK", "Noto Sans TC", "Hiragino Sans CNS", "Microsoft JhengHei", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`.
**Data & Statutory Stack:** `"JetBrains Mono", "SF Mono", "Cascadia Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` with `tabular-nums`.

### Hierarchy
- **Headline** (700, 24px–30px, line-height 1.25, tracking `-0.02em`): Operational page titles without eyebrow kickers.
- **Title** (700, 18px, line-height 1.4): Exam cards, lobby headings, and active question stems (`leading-[1.7]`).
- **Body** (400, 14px–15px, line-height 1.7, 65–75ch): Options, statutory explanations, study guides, and legal documents.
- **Label** (600, 12px, line-height 1.35): Navigation items, theme menu, form labels, and badges.
- **Mono Data** (600–700, 11px–14px, `tabular-nums`): Timers, question numbers, Cap. citations, scores, and HKD figures.

## Layout

- `max-w-6xl` on `/` catalog & pricing; `max-w-5xl` on `/exams/[examId]` and `/guides`; `max-w-4xl` on `/account` and `/guides/[slug]`; `max-w-3xl` on `/legal/*`.
- `1fr / 252px` two-column desktop CBE runner collapsing to single column with fixed thumb-zone bottom bar on mobile (`min-block-size: 44px` on `pointer: coarse`).

## Elevation & Depth

Restrained theme-tinted shadows (`--shadow-sheet`, `--shadow-sheet-hover`, `--shadow-modal`) paired with full 4-sided `1px` hairline borders.

## Shapes

`6px` (`rounded-md`) for badges, header controls, and matrix cells; `8px` (`rounded-lg`) for buttons, inputs, and MCQ rows; `12px` (`rounded-xl`) for sheets and dialogs.

## Components

- **ThemeSwitcher (`web/src/components/ThemeSwitcher.tsx`):** Header menu-radio control displaying two-tone shell/paper swatches for `oxford`, `uworld`, `indigo`, and `sepia` in `zh-Hant`, `zh-Hans`, and `en`, synced across browser tabs.
- **Shell Header (`header.bg-shell`):** Unified sticky header across all routes with theme-adaptive focus rings (`--focus-on-shell`).
- **Statutory Margin Rail (`.ledger-rail`), Compact 60-Question CBE Matrix (`#question-navigator`), MCQ Option Row, Diagnostic Topic Bar (70% tick), and Print-Ready Official Receipt.**

## Do's and Don'ts

### Do:
- **Do** use semantic theme tokens (`bg-ground`, `bg-surface`, `bg-shell`, `bg-pine`, `text-ink`) so all 4 user themes remain harmonious.
- **Do** keep `oxford` as the default fallback whenever `quz_theme` is unset or invalid.
- **Do** keep live Paper 1 and Paper 5 entry visible in the first viewport on `/`.
- **Do** preserve INV-01 server-side grading, trilingual switching, and V1.5 PDPO/TDO compliance copy.

### Don't:
- **Don't** hardcode raw Tailwind slate/blue color utilities on shared UI surfaces that break `uworld`, `indigo`, or `sepia` themes.
- **Don't** place eyebrow/kicker labels above `<h1>` or `<h2>` headings.
- **Don't** use gradient text, decorative backdrop-blur glass, one-sided colored bars, or gamification tropes.
