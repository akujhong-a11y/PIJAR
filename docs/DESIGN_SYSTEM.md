# PIJAR Design System

Warm editorial photography; clean, uncluttered and original. Photography is the content, not decoration.

| Token | Hex | Usage |
|---|---|---|
| canvas | #F7F5EF | Main background |
| primary | #242923 | Text and primary controls |
| accent | #B77C42 | Restrained amber accent |
| muted | #77776D | Supporting text where contrast passes |
| border | #DEDAD0 | Decorative dividers |
| surface | #FFFFFF | Input and gallery surfaces |

Use primary for body text on canvas and surface. The Phase 00 token calculation on canvas/surface gave primary 13.60:1/14.83:1, accent 3.22:1/3.51:1, muted 4.15:1/4.52:1 and border 1.28:1/1.40:1. Use a darker tested variant when accent or muted text needs more contrast. Use a higher-contrast token for focus indicators and boundaries needed to identify controls. Check actual components and states against WCAG 2.2 AA during UI verification. Status colors must include labels or icons.

Typography: Manrope interface candidate, editorial serif (e.g. Playfair Display) display candidate, Geist Mono metrics; check licenses, self-host/subset if suitable, sensible fallback. Body 16px baseline, headings with responsive scale, data 14px+; prioritize legibility. Spacing 4/8/12/16/24/32/48/64 px. Radius 4–12px. Motion 150–250ms, honor reduced-motion. Minimal shadows, visible keyboard focus, accessible labels and logical tab order. Touch targets ideally 44px; verify WCAG 2.2 AA target. Light-first; dark mode after stable light mode.

For Phase 02, the participant portal puts available access and account details in a single column. The organizer portal puts organizations first, with access and account details alongside them on larger screens. The superadmin workspace uses a compact list of actual permission codes with readable descriptions. The profile gives effective access visual priority, with the global role and organizations labeled separately. Shared navigation has a keyboard-operable account menu, and the access-denied page links back to the profile.

## Components
Button, form field, file drop zone, photo tile/grid, progress/job state, dialog, toast, nav, table, filters, empty/error state. Radix primitives and Lucide proposed. No fake actions or static metrics in production. Use responsive image sizes, meaningful alt where appropriate and loading placeholders, not generic stock imagery masquerading as client photos. No unnecessary gradients, neon, glassmorphism, capsule-card overload, emojis as UI icons, filler copy or decorative numbering.
