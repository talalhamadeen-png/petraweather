# Petra Weather — UI/UX Pro Max Design System

## Product and audience
Arabic RTL public weather-monitoring dashboard for Petra District and surrounding communities. Primary use: quickly understand current conditions, rainfall, forecasts, radar, and official alerts on desktop and mobile.

## Visual direction
Pearl and silver dashboard, combining restrained glass surfaces with clear Swiss-style information hierarchy. The page should feel calm, credible, modern, and field-readable. Avoid visual clutter, decorative gradients in text, excessive blur, emoji-as-icon controls, and random 3D bevel effects.

## Tokens
- Canvas: #F6F8FA; surface: #FFFFFF; soft surface: #EEF3F6.
- Primary ink: #182B3C; secondary text: #637789.
- Border: #D8E1E7; accent: #2D789D; focus: #176B91.
- Warning: #9A5C00; danger: #B42332; success: #167653.
- Radius scale: 12 / 16 / 22 / 28px.
- Spacing scale: 4 / 8 / 12 / 16 / 24 / 32px.
- Shadows: low-contrast, three consistent elevation levels only.
- Motion: 100ms press, 200ms state, 320ms reveal; disable/reduce with prefers-reduced-motion.

## Typography and direction
- Arabic interface uses Tajawal, fallback system-ui, Tahoma, Arial.
- RTL at document root. Keep Arabic line-height generous; do not apply letter spacing to Arabic.
- Body text should remain at least 16px on mobile; captions should remain comfortably legible.

## Layout
- Desktop: persistent right-side navigation, bounded content column, dashboard sections grouped by task.
- Mobile: four-item bottom navigation only — الرئيسية، التوقعات، الرادار، التنبيهات — and reserve safe-area padding.
- Content order: current conditions and rainfall first, forecast second, radar third, alerts and news fourth.
- Keep weather data modules and their existing element IDs intact.

## Components
- Weather overview: prominent temperature and clear readable condition summary.
- Metrics: visually distinct values with labels and units; don't use color as the only signal.
- Rainfall: clear 24-hour / seasonal totals and reading provenance.
- Radar: stable reserved frame size to prevent layout shift.
- Alerts: severity text and icon plus color; use animation sparingly and respect reduced motion.
- Forms: persistent labels, clear focus and inline validation.

## Accessibility and quality checks
- Contrast target >= 4.5:1 for normal text.
- Keyboard navigation and visible 3px focus ring.
- Interactive targets >= 44px and adequate spacing.
- No horizontal page overflow at 320px viewport.
- Safe-area support for fixed bottom bar.
- Do not obscure focused fields or content with sticky navigation.
- Lazy-load offscreen images/iframes where safe; reserve dimensions.
- Confirm all live-data, rainfall, notification, admin, and map modules keep working.

## Non-negotiable preservation
Retain official Petra Weather Team logo and Petra hero photo. Preserve weather APIs, model feeds, rainfall logic, warning sources, notification flow, admin page, and all data IDs. This system governs presentation only.
