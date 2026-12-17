# UI Design System — Sunphora

## Identity

Modern agricultural-SaaS aesthetic: calm, trustworthy, data-forward. Light theme by default.
Soft green for renewable energy/health, blue for monitoring, amber for warnings, red for criticals.
Generous white space, white cards on a cool background, 12–16px radii, soft layered shadows,
1px borders, and restrained motion.

## Design Tokens

| Token | Value | Usage |
|-------|-------|-------|
| brand / primary green | `#16865B` | primary actions, brand |
| secondary green | `#25A66A` | success accents, charts |
| light green | `#EAF7EF` | soft fills, badges |
| primary blue | `#3278C8` | info, links, monitoring |
| light blue | `#EEF5FF` | info fills |
| background | `#F7F9FC` | app canvas |
| card | `#FFFFFF` | surfaces |
| text primary | `#1E293B` | headings/body |
| text secondary | `#64748B` | labels/meta |
| border | `#E5EAF0` | dividers, inputs |
| warning | `#E8A23A` | warnings |
| critical | `#DC5353` | critical/destructive |
| success | `#219B69` | success |

Typography: **Inter** (next/font). Scale: 12/13/14 body, 16 section, 20 page-subtitle,
24–30 page title, 600–700 headings, 1.4–1.6 line-height. Tables 13–14px with hover rows.

Spacing: 4px base grid; page padding 24–32px desktop, 16px mobile; card padding 20–24px.
Radii: inputs/buttons 10px, cards 16px, pills 999px. Shadows: `0 1px 2px rgba(15,23,42,.04),
0 8px 24px rgba(15,23,42,.04)` for cards; lighter for controls.

## Layout

- Fixed sidebar 264px (desktop), collapses to icon rail at `lg`, off-canvas drawer with backdrop
  on mobile. Brand block, role-filtered navigation groups (Operate / Maintain / Finance / Admin),
  active pill with green tint, live simulation indicator at the bottom.
- Header: page title + breadcrumb, global search, notifications bell with unread badge,
  profile menu (profile, settings, logout). Sticky, translucent with blur, bottom hairline.
- Content max-width ~1440px, responsive grid: 1 col mobile → 2 → 4 for KPIs; 2/3–1/3 chart layouts.

## Components (all reused across pages)

Button (primary/secondary/ghost/danger, sizes, loading), Card, StatCard (icon, value, delta,
count-up), StatusBadge (operational/warning/critical/offline, alert severities, maintenance states,
loan states), HealthScore ring + band, Gauge, BatteryIndicator, Toggle, Input/Select/Textarea,
FormField (label, hint, error), Modal/ConfirmDialog, Drawer, DataTable (sortable, paginated,
empty/loading), FilterBar, SearchInput, DateRangePicker, Tabs, Pagination, Skeleton, EmptyState,
ErrorState, Toast (sonner), Avatar, Tooltip, ProgressBar, Timeline, AlertCard, InstallationCard,
ChartCard with Recharts wrappers, MapView (Leaflet) + list fallback.

## Motion

Framer Motion: 150–250ms ease-out page fade/slide, staggered card entrance (40ms), KPI count-up,
sidebar/drawer spring, modal scale-fade, toast slide, chart draw, hover lifts. Honor
`prefers-reduced-motion` (disable transforms/count-up). Never bounce or flash repeatedly.

## Interaction Rules

- Every button/action calls a real API or navigation; destructive ones confirm.
- Forms: React Hook Form + Zod; inline validation; disabled/loading submit; server errors surfaced.
- Tables: server-driven search/filter/sort/pagination; URL-synced where useful.
- Every async view has loading skeletons, empty states with a next action, and error retry.
- Simulated telemetry always carries a "Simulated" badge and last-reading timestamp; connection
  state (live / polling / offline / delayed) is visible.

## Accessibility

Semantic landmarks, focus-visible rings, keyboard-operable menus/modals, AA contrast, aria labels
on icon buttons, reduced-motion support, no color-only status (icons + text).

## Responsive Breakpoints

`sm 640 · md 768 · lg 1024 · xl 1280 · 2xl 1536`. Sidebar drawer <1024; KPI grid 1→2→4;
side-by-side charts stack; tables become horizontally scrollable with sticky first column.
