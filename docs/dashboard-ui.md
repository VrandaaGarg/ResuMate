# Signed-in workspace

`DashboardLayout` wraps the dashboard, résumé form, editor, templates, ATS checker, job fit analysis and profile. It owns navigation, page width and outer spacing. Public routes continue to use `HomeLayout`. The dashboard has no site footer.

## Public pages and account navigation

The landing page and account forms share a warm paper background, dark ink, teal actions and Lato text. Use italic serif accents sparingly in display headings. Use the shared `Brand` mark and solid icons across routes. Only the landing page has the full public navigation and footer.

Use fictional sample data for public template previews. Selecting a template writes `selectedTemplate` through `writePreference`. Signed-in visitors go to the designer. Guests go to signup with `state.next` set to `/resume-form`. Import links use `/dashboard?upload=1` as the authentication destination; `goToNext` converts it to dashboard state so the upload dialog opens. Website links use `/portfolio?import=1` the same way.

`AccountMenu` uses the profile photo supplied by `ProfileProvider`, with initials as a fallback. The subscription follows the signed-in account and supplies the uploaded file list too. Keep the account photo, résumé photo and each template’s custom image independent.

## Page conventions

Use `ws-page` for the page stack and `ws-header` for its title, description and actions. `ws-panel` provides a surface and border; callers control padding. Use `ws-label` and `ws-input` for fields. Buttons start with `ws-btn`, with `ws-primary` for the main action. Give every icon-only button an accessible name.

The workspace uses light navigation, a neutral canvas and a teal accent for actions. Reserve the scrollbar gutter so expanding a section never moves other columns sideways. Keep résumé styles inside the document renderer. The editor scales a fixed-width A4 document, so applying typography or spacing rules to every descendant of the workspace can change PDF page breaks.

## Feedback

The boot screen, authentication check and route download share a full-screen résumé-and-pen loader. Keep the route `Suspense` boundary outside the layouts so the header, footer and sidebar appear with the page. `DashboardLayout` waits for résumé data. On the first workspace page, `useWorkspaceLoading` also waits for the files or design settings that page needs.

Keep later actions local. Use `PageLoader` with `fullScreen={false}` for analysis and template switches, or `compact` for a small region. Let the request determine when the loader disappears.

`AppToaster` renders notifications across public and signed-in pages. Call `toast.success`, `toast.error` or the shared helpers without overriding the card style. Resolve a loading toast by passing its ID to the result toast, or dismiss it when the operation ends.

The editor uses the same unsaved-changes dialog for sidebar actions, template switches and browser Back or Forward. React Router's `useBlocker` handles history changes; `beforeunload` covers leaving the document.

## Verification

1. Check the seven protected routes on a phone, at the desktop navigation breakpoint and on a wide display. Test the dashboard with and without a saved résumé.
2. Navigate by keyboard, dismiss dialogs with Escape and confirm focus returns to their triggers. Repeat with reduced motion enabled.
3. Edit and save a résumé, change the template and verify the A4 preview, section controls and conditional Save action.
4. Exercise upload, download, delete confirmation, both analysis reports and their retry paths with test data.
5. Run the production build and ESLint on the changed JavaScript and JSX files.
