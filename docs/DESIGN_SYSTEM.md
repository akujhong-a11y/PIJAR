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

Typography: use the bundled Manrope Variable for interface text and Fraunces Variable for display headings. Use the system monospace stack for account IDs and permission codes. Body 16px baseline, headings with responsive scale, data 14px+; prioritize legibility. Spacing 4/8/12/16/24/32/48/64 px. Radius 4–12px. Motion 150–250ms, honor reduced motion. Minimal shadows, visible keyboard focus, accessible labels and logical tab order. Touch targets ideally 44px; verify WCAG 2.2 AA target. Light-first; dark mode after stable light mode.

The profile gives effective access visual priority, with the global role and organizations labeled separately. Personal details, account ID and session expiry belong on the profile. Shared navigation has a keyboard-operable account menu. The access-denied page links back to the profile.

### Phase 02H

- Use the existing editorial photograph on the landing and login pages. Keep the sign-in action ahead of the photograph on narrow screens. The landing's primary action follows the session-aware navigation target.
- Use warm paper `#F0ECE3` selectively for access details and status messages. Keep the default canvas and use fine rules and type hierarchy to separate sections.
- Use Manrope and compact headings on the two administrative workspaces. The SUPERADMIN console uses a charcoal rail on desktop and reflows its section links above the content on mobile. The overview shows actual API readiness and readable labels for granted platform access.
- Give ADMIN a warm paper organization sidebar on desktop and organization links above the workspace on mobile. Each link opens its active membership row. Show scoped ADMIN role and membership status beside the organization name.
- Give CLIENT a horizontal navigation row and an editorial composition using the existing illustration and Fraunces heading. The empty state identifies participant access and links to the real profile. Additional authorized portals are available on the profile.
- Keep the authenticated brand destination and account menu consistent across the three layouts. Publish a dashboard navigation item only when its destination works and the account can access it. Record planned destinations in [UI/UX guidelines](UI_UX_GUIDELINES.md#portal-navigation).
- Keep keyboard-operable account navigation and use labeled pending, disabled, and error states. Break long account values within their available columns. Review 320, 390, 768, 1024, and 1440 px with the existing axe checks and visual captures.
- When the skip link receives keyboard focus, give it its own row before the header. Activating it moves focus to the main content. The isolated browser checks verified this on the narrow login layout and passed the responsive and axe checks across all five widths.

## Components
Button, form field, file drop zone, photo tile/grid, progress/job state, dialog, toast, nav, table, filters, empty/error state. Radix primitives and Lucide proposed. No fake actions or static metrics in production. Use responsive image sizes, meaningful alt where appropriate and loading placeholders, not generic stock imagery masquerading as client photos. No unnecessary gradients, neon, glassmorphism, capsule-card overload, emojis as UI icons, filler copy or decorative numbering.
