# Résumé photos, templates and A4 export

## Editing a résumé

1. Open **Template** in the builder and type part of a name to search all 29 layouts. **With photo** and **Without photo** list designs alphabetically by their default appearance. Adding or hiding a photo keeps the design in its original group. Use the arrow keys and Enter to choose a result. Escape clears the search, then closes the menu if the search is empty. The browser remembers the selected layout.
2. Choose **Photo** to show initials, use the profile or résumé photo, upload a template-specific image, or hide the portrait. A missing or unreadable photo falls back to initials. Initials come from the first and last parts of the résumé name.
3. In **Design**, adjust text sizes, page margins, colour, alignment and spacing. Under **Sections**, reorder or hide sections within their layout region. Empty sections disappear automatically.
4. Use **Save** to persist design changes. A custom photo upload or removal saves the current design immediately. Profile changes save from Profile. The résumé form uploads its cropped photo when **Build Resume** is selected.
5. Use **Print / PDF** for the A4 document. In the print dialog choose A4 at 100%, no extra margins, and disable browser headers and footers. The editor adds pages as content grows. Shortening or hiding content removes unused pages.

## Adjusting a design

**Text size.** Name, section headings, job titles and company names each use a percentage of the template’s original size. For example, enlarge labels such as Experience and Education while leaving their descriptions unchanged. Job titles and company names apply to work experience, including layouts that show the employer first. Body text sets the base size in pixels for descriptions, contact information and the professional title.

**Spacing.** Adjust the space between lines, between entries such as jobs, and between sections independently. To fit a few extra lines on a page, try reducing the gaps between entries before shrinking the text.

**Headings and dividers.** Choose a font, weight, capitalisation and colour for section headings. The preview substitutes a light or dark text colour when the chosen colour has too little contrast against the background. Custom dividers add a rule under each heading. Choose solid, dashed or dotted and adjust its width and colour. Choose None to hide section dividers, or restore the group defaults to use the original design.

**Columns & alignment.** On layouts with two columns, adjust the left column’s share of the available width by up to five percentage points and change the gap by −8 to +20 px. On Parchment these controls apply to the education and certifications pair. Column adjustments leave the A4 sheet size unchanged.

**Page margins.** Move **Left & right** or **Top & bottom** in 0.5 mm steps, from −4 mm to +6 mm relative to the template. For example, +2 mm adds 2 mm on each of the two edges. The preview updates the page count as the content reflows. Use **Default** beside Page margins to undo just the margin adjustments.

## Page layout

Ember and Vector place a dark sidebar on the right. Ember frames the portrait in orange, while Vector uses an angled banner. Carbon has a gold title stripe and a dark left column. Saffron pairs a monogram with a yellow sidebar. Harbor places the summary above the name banner. Crest marks each section with a gold badge. All six show initials until you choose a photo or hide the portrait.

Mocha pairs a warm sidebar with a dark banner. Gild uses a gold name and a portrait that crosses two bands. Both start with initials. Dusk, Press, Axis, Mist and Parchment start with the photo hidden. Dusk uses a navy header, Press uses compact columns and Axis uses a vertical timeline. Mist keeps all sections in one column. Parchment places education and certifications beneath the main content.

Amber, Tide and Prism start with initials in the portrait area. Slate, Linen, Facet and Folio start with the portrait hidden. Amber and Folio place the summary above both columns. Tide places contact details once at the end of the résumé. It reserves space at the bottom of each page for the wave, which appears only on the final page.

`PortraitDocument` renders the selected layout and its visible sections. The gallery, preview and print view share the same renderer. `sectionRegions.js` defines which sections can move together. `designStyles.js` translates saved controls into CSS variables and attributes. `DesignOverrides.css` applies the customised heading and divider styles after the template rules.

`PagedResume` lays out that content at a fixed A4 width using CSS columns, with one column per sheet. The preview scales each sheet to the available width, so opening the editor on a phone leaves the line breaks unchanged. Section headings stay with the following content where space permits, while long entries can continue on another sheet.

The editor waits for images and fonts before copying the sheets into the print window. Printing removes the preview labels, shadows and gaps, and inserts a page break between sheets. Only the editor shows the page numbers. For two-column layouts, each column continues in its own area, so a shorter sidebar may be empty on later pages.

## Storage and compatibility

The application still edits one résumé per account. Uploaded source documents remain separate private files. The text, optional fields and form photo URL live in `users/{uid}/resume/data`. Imports preserve the existing form photo. Profile photos live in `users/{uid}.imgUrl`. Each design has an independent entry under `users/{uid}.photoTemplateSettings[templateId]`. Saving a design updates only that entry, using a revision check to detect conflicting edits in another tab. A conflict requires reloading the saved version.

When an older design lacks an independent text size, the editor uses its saved `fontSize`. Entry spacing initially follows the old `spacing` value, which now controls section spacing. Each size and gap can then change independently. `marginX` and `marginY` default to zero. The document converts these millimetre adjustments to design units for the template and the repeated page gutters. The print dialog should still use zero extra margins.

Classic, Sidebar and Standard start without a portrait. When no current design is saved, the builder reads the corresponding legacy Firestore settings for compatible ordering, visibility, alignment, font, spacing and color choices. Old documents remain untouched. The refreshed designs have their own borders, padding and heading styles. Device-only settings from the old shared browser keys are not imported across accounts.

Signed image uploads use authenticated user folders and new Cloudinary IDs per replacement. Photos are **public to anyone who has the link**. Only JPEG, PNG and WebP files up to 5 MB are accepted by the picker. The browser crops to a square before uploading. After a replacement, cleanup checks the profile, résumé and every saved design before requesting deletion of an unused photo. The server validates the owner, folder and filename. Cleanup is best effort; interrupted uploads can leave unused assets.

## Verification

Run `npm run build` and ESLint on the changed modules. Exercise the gallery and dropdown with every layout. Test an old résumé, an empty optional section, a long single entry and a résumé with many jobs. Compare the preview with the printed page count, check the first and last lines on each sheet, and confirm that text remains selectable. Verify a custom photo survives profile replacement and that a missing photo still prints initials.
