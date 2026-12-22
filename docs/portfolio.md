# Portfolio editor and publishing

Signed-in users open **My portfolio** at `/portfolio`. A draft starts as a one-time copy of the saved résumé or from an imported website. Edits to either copy leave the other unchanged. Only website import uses AI; editing and publishing never do.

## Getting started

Accounts without a résumé see the same three choices on **Overview**, **Design & export** and **My portfolio** (`StartOptions.jsx`):

- **Upload a document:** choose a PDF, DOC, DOCX or TXT file and confirm **Create resume**. From **My portfolio**, the page then offers **Create portfolio**. Otherwise, the designer opens.
- **Use my portfolio website:** review the imported details and choose where to add them. New accounts start with both the résumé and portfolio selected.
- **Enter details manually:** opens the résumé form. When opened from **My portfolio**, saving returns there.

Once a résumé is saved, the designer and **Overview** offer **Create portfolio** until a draft exists. Returning to an empty **My portfolio** tab checks for a résumé saved in another tab. On the landing page, **Use my website** sends guests to signup with `state.next` set to `/portfolio?import=1`, and the import opens after sign-in. **Get started** leads to **Overview**.

## Editing

1. Choose **Edit**. Under **Content**, edit the profile, links, projects, experience, skills, education, awards and certifications. **Profile → Portrait** starts with the résumé snapshot. Choose **Use profile photo** if available, upload a custom image, hide it or remove it from the portfolio. The arrow controls reorder sections and individual entries.
2. Under **Design**, choose a template. Changing templates restores the selected template’s palette and font. You can adjust the palette, typography and spacing independently. Every template works with ten named palettes: Oxblood, Rose, Clay, Honey, Forest, Ocean, Midnight, Plum, Graphite and Mono.
3. **Save changes** or Ctrl/Cmd+S writes the private draft. **Discard** restores the last save. Both actions appear when there are unsaved edits. On smaller screens they stay at the bottom of the editor beside **Preview**. Navigating away with pending changes prompts for a decision. If another tab saved first, copy any edits you want to keep before choosing **Reload latest**. A failed reload leaves those edits in the editor.

## Portfolio layouts

| Template | Layout |
| --- | --- |
| Canvas | A compact gallery with a portrait or an illustrated landscape, deep teal accents and a two-column project grid that stacks on phones. |
| Folio | An editorial layout with Fraunces headings. |
| Axis | A developer profile alongside a stream of work. The profile stays in view on wide screens when it fits below the header. |
| Cove | A coastal illustration beside the profile. At dusk, the sun sets, the moon rises and the lighthouse and windows light up. Switching back reverses the scene. Reduced motion skips the transition. |
| Loom | A studio portfolio with woven linework based on the displayed name. |
| Relay | A narrow black-and-white portfolio with a full-width curtain of pixel squares above the profile and pixel lettering on section headings. Two or more projects open in a grid with an optional list view. |

In Relay, hover over a card, tab to one of its links or tap its image to turn the thumbnail from gray to color as fine pixels, evenly across the image. The full project page always shows the original colors. Experience runs along a pixel timeline; roles whose dates say Present, Current, Now, Today or Ongoing get a filled marker. The pixel columns pour down to different heights, fade toward the bottom and settle within 3 seconds. Contact links are icons on the right of the footer, with tooltips that follow the cursor, so Relay has no Contact section or menu item. Reduced motion keeps the header still, switches image colors instantly and places tooltips without easing.

The template uses a local copy of Geist Pixel Square from `geist` 1.10.0 under the SIL Open Font License (`public/geist-pixel-license.txt`). Choosing **Sans** or **Serif** under **Typography** replaces the pixel headings.

The header shows the visible portrait or initials. Without a portrait, Canvas draws layered hills and Axis draws a pixel mark from the displayed name. Relay uses initials. Folio uses typography alone. When a grid mixes projects with and without images, artwork fills missing slots to keep the rows aligned. Text-only collections need no cover slots.

A narrow portfolio opens its section links from the menu at the top left, even inside a wide editor window. Selecting a section moves focus to its heading and scrolls only the portfolio. The footer uses the owner’s visible LinkedIn, GitHub and website links. It never looks up the owner’s account or résumé.

## Project pages

Canvas, Axis and Relay feature up to four projects. Folio, Cove and Loom feature up to two. The first visible projects in editor order are selected. Cards show up to three lines of description. **All projects** opens `/u/:username/project`; a project title or **Details** opens `/u/:username/project/:projectSlug` with the full description, available image and links.

The header menu links to pages: **Home** and **Projects**. Sections such as Experience are reached by scrolling, and a portfolio without projects shows no menu. The pages use the same visible snapshot as the homepage. The archive includes every visible project. A hidden section also hides the archive contents and individual details. In the editor, navigation stays inside the preview and carries over to fullscreen without changing the address or loading public data.

Project addresses are derived from the visible title, description, links and image. Reordering projects or hiding another project preserves the address. Exact duplicates share a detail page. Editing a project can change its address on the next publication; share the new link after publishing. Old addresses show an unavailable message.

## Hidden details

Single items carry `hidden: true`, and `hiddenFields` lists hidden profile and contact fields. `src/utils/visibility.js` owns both. The portfolio draft and the résumé each keep their own, so an item can be shown in one and hidden in the other. The trash button deletes an item from that copy for good.

- **Portfolio:** `visiblePortfolio` removes hidden details before the preview and the public document are built. A published page keeps an item until the user updates the live site.
- **Résumé:** `useResumeData()` returns `resume` without hidden details, so previews, PDFs, ATS and job-fit checks never receive them. Only screens that edit the résumé use `fullResume`.

## Images

Projects, awards and certifications can each have one `image` in the portfolio, never in the résumé. `imageHidden: true` keeps it saved but off the public page. Replacing a hidden image or portrait keeps the replacement hidden until you explicitly show it. Images are JPG, PNG or WebP, stored in Cloudinary under `resumate/portfolio-images/<uid>/` and resized to at most 1600 px. `storedImage` drops any other address, and in a draft any other user's image.

- **From a website:** the AI picks an image only from the list Exa found, and only when its label or file name identifies the item. Kept images are copied by Cloudinary when the user confirms, so this server never opens them. One that fails to copy is skipped and counted. An item that already has an image keeps it.
- **Cleanup:** saving or publishing deletes images that neither the draft nor the live page still uses. Images added but not saved are deleted on discard or when leaving the page. That deletion first checks the saved draft and live page on the server, because a save can succeed even when its reply is lost. If the check fails, the image stays. Closing the browser first can leave an unused file behind.
- **Portraits:** custom portraits use the portfolio image uploader. Choosing the account portrait saves a reference to the image at that time. The editor never writes this choice back to the résumé or account. Shared photo cleanup checks the profile, résumé, template settings, draft and live site. A profile photo that changed in another tab must be reselected before saving.
- **Limits:** 40 images per import; 40 copy requests of up to 10 images per user per hour.

## Importing a website

**Import** (also available on the Overview page) reads the user's own site or text they paste. The user chooses the portfolio, the résumé or both. Expand a section to review individual entries. Each destination has its own visibility switch. Removing an entry skips it in both places, and **Undo** restores it before confirmation.

- **Reading:** `POST /api/import-website` takes `{ url }` or `{ text }`. `src/server/lib/website.js` checks the address, then asks Exa for the home page and up to three more pages of the same site. This server never opens the site itself. Private addresses, ports, and LinkedIn, GitHub and other social profiles are refused. Tracking queries are removed, addresses with any other query are refused, and a path on a shared host never leads to someone else’s pages. Cancelling stops the paid work.
- **Progress:** for URL imports the dialog requests `progress: true`. When reading finishes, the server sends `X-Import-Pages` and starts the JSON response with whitespace. The dialog shows how many pages were read while AI extraction runs. After headers are sent, an error arrives as `{ success: false, status, error }` in the body. Pasted text skips the website step.
- **Extraction:** `importWebsite` in `resumeAI.js` uses Claude Haiku 5.5 with a strict schema. Links, email addresses and phone numbers that don't appear in the source text are removed. Page text is treated as untrusted data.
- **Matching:** an item the user already has (same project, role, group or award name) is updated, and new items are added. Nothing they already have is deleted, and blank details never erase saved ones. Hiding an item they already have leaves theirs unchanged. A résumé holds one degree, so a different one replaces it only if the user turns it on.
- **Project titles:** exact names take priority. If a name differs by a role such as “(Frontend Developer)”, the importer checks for a single saved project with the same base name and a matching demo or repository link. Conflicting links prevent this fallback. Existing duplicates stay editable.
- **Existing portfolio:** the import becomes unsaved edits in the preview, to save or discard. Template, design and photo stay.
- **No portfolio yet:** the import creates a private draft with the résumé photo.
- **Résumé:** saved as soon as the user confirms, in a transaction. If it changed after the review started, nothing is written and the user confirms again. If the portfolio step then fails, a retry leaves the saved résumé alone.
- **Not kept:** the raw page text, and anything the user removes or doesn't confirm.
- **Limits:** 10 imports per user per hour, within the general AI limit. One costs about 0.5 cents.

Nothing is published by an import. The portrait isn't imported. Exa doesn't always return icon-only links, so the review names a missing GitHub or LinkedIn link. Sites that need a login, block crawlers or render empty pages can't be read; the dialog offers **Paste text** instead.

The route needs `EXA_API_KEY` on the server. Without it, only pasted text works.

## Publishing

**Publish** saves and publishes the current visible version at `/u/username`. Choose 3–30 lowercase letters or digits, optionally separated by single hyphens. Check the content, including photos, external links and free text, before publishing. A signed-out visitor can open the link directly.

Private saves do not change the published copy. Choose **Publish changes** to review an update, or **Manage publishing** when the site is up to date. **Update live site** replaces the published copy with the current visible version. **Unpublish** removes the public document and releases the username immediately. Another account may then claim that address. The owner keeps the saved draft and any pending edits. Unpublishing cannot remove copies already viewed, indexed or cached by others.

### Firestore rules

The live rules are managed in Firebase Console → Firestore Database → Rules. They keep `users/{uid}` and `portfolioOwners/{uid}` private to their owner, allow anyone to open a single `publishedPortfolios/{slug}` document, and block listing. Firestore grants access if any matching rule allows it, so never add a broad `match /{document=**}` rule.

The rules list every allowed template, palette, font, spacing option, section and content field. Update them in the console **before** deploying a new one, or publishing it will fail with a permissions error. Production must serve the SPA on direct `/u/*` visits; the existing Express fallback does this.

For Cove, Loom and Relay, extend each existing `templateId` allowlist for drafts and published sites to `['canvas', 'folio', 'axis', 'cove', 'loom', 'relay']`. Extend each `design.palette` allowlist to `['default', 'oxblood', 'rose', 'clay', 'honey', 'forest', 'ocean', 'midnight', 'plum', 'graphite', 'mono']`, the ids in `PORTFOLIO_PALETTES`. Keep all other validations. Templates store `design.palette` as `default` for their own colors. `studio`, `coast` and `silk` are only used while rendering. Existing explicit palette choices are preserved; select **Template** under **Design → Palette** to use the current template colors. Test a private save, publication and public read of each new ID before release.

## Preview

The editor, fullscreen preview and public route share the same renderer. Layout responds to its container width. The public route sits outside the account, profile and résumé providers.

The light and dark themes follow the system setting initially. Both previews share one theme preference, saved locally in the browser. Switching themes never changes the saved draft. `src/utils/themeSwap.js` pauses per-element color transitions so the page repaints once, then fades a single layer over it. Cove’s scene stays uncovered and plays its own dawn or dusk. Opening or closing fullscreen restores the approximate reading position based on scroll progress.

The portfolio route loads Geist, Fraunces and Geist Mono from `@fontsource-variable`. Vite bundles the font files locally, and the browser selects the character ranges needed for the displayed text. Keep `public/geist-license.txt`, `public/fraunces-license.txt` and `public/geist-mono-license.txt` with the distributed assets.

## Storage and access

The draft lives in the `portfolioDraft` field of `users/{uid}`, alongside the private upload list and design settings. Firestore's 1 MiB document limit applies to the entire profile, including the draft.

Creation reads the profile and `users/{uid}/resume/data` in a transaction. A competing tab receives the existing draft. Older Canvas drafts open with default design options and revision zero. Each mutation checks the saved revision and increments it on success. Private publication metadata tracks the username and last published revision.

Publishing atomically updates the private draft, reserves `portfolioOwners/{uid}` with a `slug`, and writes `publishedPortfolios/{slug}` with only `templateId`, `design` and the visible, allowlisted `content`. The rules require matching ownership and site writes for creation and deletion. Updating a site requires the same owner before and after the write. The UI never uses profile metadata as proof of ownership. Public reads use the server and revalidate the document. Rules check the top-level fields, design, contact, image and section lists. Firestore rules cannot iterate arbitrary list entries, so the renderer also normalizes every entry and validates all URLs.

The mapper converts rich descriptions to plain text and omits the account email, contact email, phone, home location, references, grades and uploaded documents. Free text and external links can still contain personal information. A visible portrait reuses a Cloudinary URL whose path includes the account identifier. Photo cleanup retains the original draft image even while hidden. Unpublishing leaves that existing image URL unchanged.

## Verification

1. Check that signed-out visits to `/portfolio` redirect to login and an account without a résumé can open the résumé form or upload flow.
2. Create a draft in two tabs. Both should show the same saved content. Verify that a different account cannot read or create that draft.
3. Change the résumé and reload the portfolio. Check that the original name, text and portrait remain.
4. Check a name-only résumé, a long unbroken name, missing photos, device previews and fullscreen. Empty sections should disappear. Verify that `-20% infrastructure cost` keeps its minus sign in both a paragraph and a list. Expand a long description and check that each sentence appears once.
5. Verify keyboard navigation, contrast in both themes, forced colors and reduced motion. Check the left menu at phone and tablet widths, including in a scaled preview. Open the menu in fullscreen and press Escape once to dismiss the menu, then again to leave fullscreen. Check that **Back to top** leaves the workspace toolbar in place. Hide all contact links and check the footer again.
6. Publish a test draft with hidden content. Check the raw public document for omitted fields, load its URL signed out, then save a private change and confirm that only an explicit update changes the public view.
7. Race two accounts for the same name. Verify that only one succeeds, that the second cannot overwrite or delete the site, and that one-sided writes, listing, and reads of other accounts' claims fail.
8. Unpublish while editing. Verify the old address no longer loads, the draft survives, and the username can be claimed again.
9. Import a site with no draft, with a saved draft and with unsaved edits. Check that unselected sections, the photo and the contact email survive, that Discard restores the last save, and that an unreadable address keeps what was typed and offers pasted text.
