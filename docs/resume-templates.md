# Résumé photos, templates and A4 export

## Editing a résumé

1. Choose **Template** in the builder, or open the gallery to compare the 16 layouts. The browser remembers the selected layout. All layouts accept a photo.
2. Choose **Photo** to show initials, use the profile or résumé photo, upload a template-specific image, or hide the portrait. A missing or unreadable photo falls back to initials. Initials come from the first and last parts of the résumé name.
3. Change typography, color, alignment and density in **Design**. Reorder and hide items under **Sections**. Sections move within their layout region. Empty sections disappear automatically.
4. Use **Save** to persist design changes. A custom photo upload or removal saves the current design immediately. Profile changes save from Profile. The résumé form uploads its cropped photo when **Build Resume** is selected.
5. Use **Print / PDF** for the A4 document. In the print dialog choose A4 at 100%, no extra margins, and disable browser headers and footers. The editor adds pages as content grows. Shortening or hiding content removes unused pages.

## Page layout

Amber, Tide and Prism start with initials in the portrait area. Slate, Linen, Facet and Folio start with the portrait hidden. Amber and Folio place the summary above both columns. Tide places contact details once at the end of the résumé. It reserves space at the bottom of each page for the wave, which appears only on the final page.

`PortraitDocument` renders the selected layout and its visible sections. `PagedResume` lays out that content at a fixed A4 width using CSS columns, with one column per sheet. The preview scales each sheet to the available width, so opening the editor on a phone leaves the line breaks unchanged. Section headings stay with the following content where space permits, while long entries can continue on another sheet.

The editor waits for images and fonts before copying the sheets into the print window. Printing removes the preview labels, shadows and gaps, and inserts a page break between sheets. Only the editor shows the page numbers. For two-column layouts, each column continues in its own area, so a shorter sidebar may be empty on later pages.

## Storage and compatibility

The application still edits one résumé per account. Uploaded source documents remain separate private files. The text, optional fields and form photo URL live in `users/{uid}/resume/data`. Imports preserve the existing form photo. Profile photos live in `users/{uid}.imgUrl`. Each design has an independent entry under `users/{uid}.photoTemplateSettings[templateId]`. Saving a design updates only that entry, using a revision check to detect conflicting edits in another tab. A conflict requires reloading the saved version.

Classic, Sidebar and Standard start without a portrait. When no current design is saved, the builder reads the corresponding legacy Firestore settings for compatible ordering, visibility, alignment, font, spacing and color choices. Old documents remain untouched. The refreshed designs have their own borders, padding and heading styles. Device-only settings from the old shared browser keys are not imported across accounts.

Signed image uploads use authenticated user folders and new Cloudinary IDs per replacement. Photos are **public to anyone who has the link**. Only JPEG, PNG and WebP files up to 5 MB are accepted by the picker. The browser crops to a square before uploading. After a replacement, cleanup checks the profile, résumé and every saved design before requesting deletion of an unused photo. The server validates the owner, folder and filename. Cleanup is best effort; interrupted uploads can leave unused assets.

## Verification

Run `npm run build` and ESLint on the changed modules. Exercise the gallery and dropdown with every layout. Test an old résumé, an empty optional section, a long single entry and a résumé with many jobs. Compare the preview with the printed page count, check the first and last lines on each sheet, and confirm that text remains selectable. Verify a custom photo survives profile replacement and that a missing photo still prints initials.
