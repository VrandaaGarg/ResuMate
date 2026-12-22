# Portfolio editor and publishing

Signed-in users open **My portfolio** at `/portfolio`. Creating a draft copies the saved résumé once. Edits to either copy leave the other unchanged. The editor and publisher make no AI requests.

## Editing

1. Choose **Edit portfolio**. Under **Content**, edit the profile, links, projects, experience, skills, education, awards and certifications. The portrait comes from the initial résumé snapshot. Hide the portrait or entire sections without deleting their contents. The arrow controls reorder sections and individual entries.
2. Under **Design**, choose Canvas (split introduction), Folio (centered editorial layout) or Axis (profile and content columns). Changing templates restores its default palette and font. The palette, typography and spacing controls let you customize it further.
3. **Save changes** or Ctrl/Cmd+S writes the private draft. **Discard** restores the last save. Navigating away with pending changes prompts for a decision. If another tab saved first, copy any edits you want to keep before choosing **Reload latest**. A failed reload leaves those edits in the editor.

## Publishing

**Publish** saves and publishes the current visible version at `/u/username`. Choose 3–30 lowercase letters or digits, optionally separated by single hyphens. Check the content, including photos, external links and free text, before publishing. A signed-out visitor can open the link directly.

Private saves do not change the published copy. **Manage publishing → Update live site** replaces it with the current visible version. **Unpublish** removes the public document and releases the username immediately. Another account may then claim that address. The owner keeps the saved draft and any pending edits. Unpublishing cannot remove copies already viewed, indexed or cached by others.

### Firestore rules

The live rules are managed in Firebase Console → Firestore Database → Rules. They keep `users/{uid}` and `portfolioOwners/{uid}` private to their owner, allow anyone to open a single `publishedPortfolios/{slug}` document, and block listing. Firestore grants access if any matching rule allows it, so never add a broad `match /{document=**}` rule.

The rules list every allowed template, palette, font, spacing option, section and content field. Update them in the console **before** deploying a new one, or publishing it will fail with a permissions error. Production must serve the SPA on direct `/u/*` visits; the existing Express fallback does this.

## Preview

The editor, fullscreen preview and public route share the same renderer. Layout responds to its container width, and section links scroll the preview independently of the workspace. The public route sits outside the account, profile and résumé providers.

The light and dark themes follow the system setting initially. Both previews share one theme preference, saved locally in the browser. Switching themes never changes the saved draft. Opening or closing fullscreen restores the approximate reading position based on scroll progress.

The portfolio route loads Geist Variable from `@fontsource-variable/geist`. Vite bundles the font files locally, and the browser selects the character ranges needed for the displayed text. Keep `public/geist-license.txt` with the distributed assets.

## Storage and access

The draft lives in the `portfolioDraft` field of `users/{uid}`, alongside the private upload list and design settings. Firestore's 1 MiB document limit applies to the entire profile, including the draft.

Creation reads the profile and `users/{uid}/resume/data` in a transaction. A competing tab receives the existing draft. Older Canvas drafts open with default design options and revision zero. Each mutation checks the saved revision and increments it on success. Private publication metadata tracks the username and last published revision.

Publishing atomically updates the private draft, reserves `portfolioOwners/{uid}` with a `slug`, and writes `publishedPortfolios/{slug}` with only `templateId`, `design` and the visible, allowlisted `content`. The rules require matching ownership and site writes for creation and deletion. Updating a site requires the same owner before and after the write. The UI never uses profile metadata as proof of ownership. Public reads use the server and revalidate the document. Rules check the top-level fields, design, contact, image and section lists. Firestore rules cannot iterate arbitrary list entries, so the renderer also normalizes every entry and validates all URLs.

The mapper converts rich descriptions to plain text and omits the account email, contact email, phone, home location, references, grades and uploaded documents. Free text and external links can still contain personal information. A visible portrait reuses a Cloudinary URL whose path includes the account identifier. Photo cleanup retains the original draft image even while hidden. Unpublishing leaves that existing image URL unchanged.

## Verification

1. Check that signed-out visits to `/portfolio` redirect to login and an account without a résumé can open the résumé form or upload flow.
2. Create a draft in two tabs. Both should show the same saved content. Verify that a different account cannot read or create that draft.
3. Change the résumé and reload the portfolio. Check that the original name, text and portrait remain.
4. Check a name-only résumé, long text, missing photos, device previews, fullscreen and Escape. Empty sections should disappear.
5. Verify keyboard navigation, contrast in both themes and reduced motion. Check that jumping to a section leaves the workspace toolbar in place.
6. Publish a test draft with hidden content. Check the raw public document for omitted fields, load its URL signed out, then save a private change and confirm that only an explicit update changes the public view.
7. Race two accounts for the same name. Verify that only one succeeds, that the second cannot overwrite or delete the site, and that one-sided writes, listing, and reads of other accounts' claims fail.
8. Unpublish while editing. Verify the old address no longer loads, the draft survives, and the username can be claimed again.
