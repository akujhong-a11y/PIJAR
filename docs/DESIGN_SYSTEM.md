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

## Phase 08B — UI foundation

The current tokens live in [`globals.css`](../apps/web/src/styles/globals.css). The previous palette above records the Phase 00–02 baseline. The foundation is light-first. Photo delivery and the content and permissions of each workspace follow their existing contracts.

| Token | Value |
| --- | --- |
| `canvas`, `surface`, `border`, `paper` | `#F8F7F4`, `#FFFFFF`, `#E8E4DD`, `#F0EDE6` |
| `primary`, `accent`, `accent-ink`, `support`, `muted`, `control` | `#242622`, `#946C43`, `#754C29`, `#595B50`, `#666B65`, `#72776B` |
| Semantic status | Success `#285840` on `#E8F0E8`, warning `#754C29` on `#FAEDDA`, danger `#8F3E36` on `#F7E8E4` |
| Typeface and scale | Local Manrope Variable for interface text. Local Fraunces Variable for editorial headings. Page scale `2rem–3.25rem`, hero scale `2.5rem–4.75rem`, text 16 px with 1.6 line height, labels 14 px. Both bundled font notices use SIL Open Font License 1.1. [Manrope license](../apps/web/public/licenses/manrope.txt) · [Fraunces license](../apps/web/public/licenses/fraunces.txt) |
| Spacing and shape | 4 px spacing unit, shell up to 86 rem, gutters 1–4.5 rem, 44 px shared control target, 1 px borders, 4 px default and 8 px panel radii |
| Breakpoint, shadow and layers | 54 rem editorial two-column breakpoint, standard Tailwind layout breakpoints, light `shadow-menu`, menu layer 10, native modal in the browser top layer |
| Focus and motion | 2 px dark bronze focus outline with 3 px offset and ivory focus on charcoal. 160 ms color transitions and reduced-motion media query. Hover changes color. Disabled states retain readable labels. Busy feedback uses actual request state. |

Measured WCAG relative luminance ratios include charcoal/ivory **14.25:1**, support/paper **5.91:1**, muted/paper **4.66:1**, bronze/white **4.68:1**, focus/paper **6.36:1**, and control border/paper **3.93:1**. The browser suite evaluates 14 text, status and control combinations from the rendered CSS. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

| Shared element | Implementation |
| --- | --- |
| Button and icon button | `Button` has primary, secondary and quiet variants. `IconButton` requires an accessible label. Existing pending actions use `aria-busy` and disabled controls. |
| Form elements | `Field` labels a native control. `Input` associates an optional hint. Text inputs, select, textarea and file controls share `.control`. Checkbox labels remain keyboard-operable and can provide a 44 px hit target. |
| Inline feedback | `Alert`, `Badge`, `LoadingState`, `Skeleton` and `ProgressBar` use semantic text and state as appropriate. `EmptyState` and the route error remain available for page-level recovery. |
| Dialog and menus | `Dialog` uses native modality, Escape and focus restoration. Drive reuses it for the existing thumbnail preview. The account dropdown retains native `details` and `summary`. |
| Layout foundations | `.shell`, `.site-header`, `.site-nav`, and `.workspace-topbar` provide shared width, wrapping and topbar behavior. Superadmin, Admin and Client retain their role-specific navigation and layout. Catalog pagination shares the secondary button variant. |

Radio groups, search, dedicated table and tabs, tooltip, toast, breadcrumb and drag-and-drop abstractions remain candidates for workflows that need them. The current photo components retain their scoped thumbnail request and native file-picker behavior.

### Development preview

From `apps/web`, run `npm.cmd run dev -- --port 3113`, then visit `http://127.0.0.1:3113/design-system`. The page shows synthetic examples and makes no component demo requests to the application API. The route responds with the not-found page in a production build and is absent from navigation. [Testing](TESTING.md#phase-08b-ui-foundation)

## Phase 08C — Editorial public and account pages

The landing presents a concise title and primary account action above a panoramic photograph. At narrow widths, the copy and actions come before a taller crop. The two audience flows use real ordered steps. The privacy section describes private storage, participant visibility, Google verification and event access. The shared footer links to this section and to the operational status page.

Login groups the Google action, session and recovery messages, and privacy information in a single panel. A separately sized portrait crop sits next to the panel on desktop and below it on mobile. The public invitation, status, denied, 404, error and profile loading screens use the `PublicState` layout with existing status semantics. The profile presents actual role, membership, portal and session data.

Both public crops reuse the documented people-free asset. No event-file sources or additional remote fonts are used. Responsive `sizes`, stable aspect ratios and hero-only image preload control delivery. [Public image provenance and usage](../apps/web/README.md) · [Evidence](../VALIDATION.md#phase-08c--public-and-authentication-redesign)

## Phase 08D — Operations workspace

Admin and Superadmin share an ivory shell, role label, breadcrumb and account menu. The sidebar sits beside the content on desktop and wraps ahead of it at narrow widths. The Admin sidebar marks the current route, while the Superadmin sidebar tracks the current section. The authorized workspace titles use Fraunces and the dense controls use Manrope. Warm paper groups contextual actions and short forms. Status badges pair a readable label with semantic color.

The console arranges the Admin workflow in task order. The event list has page-scoped filters and a clearly separated creation area. Detail gives album and invitation sections priority and places event settings and deletion after them. Album thumbnails open in a native dialog using the same authorized thumbnail; an enlarged view never requests the original. Upload and import controls sit next to their reasons, limits, permission and feedback. Native confirmation dialogs put the cancel action first and return focus when dismissed.

Superadmin shows API readiness and the current platform permissions. Directory and management actions require their own supported workspace contracts. [Scope decision](adr/0015-phase-08d-admin-workspace-boundary.md)


## Phase 08E — Client photography portal

Acara saya uses the shared horizontal account navigation, an editorial Fraunces heading and a compact list of authorized event titles. Each event pairs its real description with an album selector and a gallery of shared thumbnails. Use ivory surfaces and thin dividers, without a decorative cover or operational metrics on the Client page.

The responsive grid has two columns at narrow widths and grows to five on wide screens. A reserved 4:3 frame keeps loading stable. The gallery lazy-loads thumbnails. One native dialog displays the selected thumbnail with contained sizing. Arrow keys and horizontal swipes change photos on the loaded page. Escape and the explicit close control return focus. The dialog releases its temporary image URL on close or navigation.

Photo actions are labeled separately. The page shows ZIP preparation progress and clear save links for ready parts. Native browser download controls handle transfer progress. The workspace uses the existing colors, type scale, focus indicators and reduced-motion policy. [Participant flow](UI_UX_GUIDELINES.md#client-in-phase-08e)
