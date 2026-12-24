# Maintaining the form's security and privacy

The quotation form prepares text in the browser. It has no quotation API or customer database. Keep input values out of browser persistence, site URLs, analytics, console logs and server requests. The intentional exceptions are the user-selected WhatsApp link and clipboard actions, explained beside the form and in `dist/privacidade.html`.

Render user content through text/value properties, never HTML. Unit destinations must continue to come from the fixed company configuration. Clearing the form must clear both the visible summary and its generated sharing link; it must not silently modify the user's clipboard or claim to delete sent messages.

## Build and publish

Run these commands before committing changes to executable code, HTML, CSS, assets, build configuration or security policies. For documentation-only changes, review consistency and run `git diff --check`; no site rebuild or publication is needed.

```sh
node scripts/build.mjs
node --test tests/*.test.mjs
```

Commit the generated HTML and `vercel.json` with source changes. The build calculates exact hashes for inline scripts and styles and keeps CSP metadata and response headers in sync. Vercel reads its configuration before the build: the build refuses stale committed security headers rather than publishing a page with a mismatched policy.

The policy permits same-origin scripts, assets, workers and model requests. It blocks inline event handlers, unapproved inline scripts, embedding and native form network submissions. Do not add `unsafe-inline` or `unsafe-eval` to bypass a failure. Check normal navigation, the intro, quotation preparation/clear/copy, WhatsApp and Instagram links, privacy page, photo/video dialogs and all three 3D products when changing the policy.

No credentials belong in `dist` or version control. Security headers and public HTML are not confidential. Do not add trackers or a new backend without reviewing the data flow, access controls, retention and privacy notice.

## Limits of the site controls

Opening WhatsApp includes the prepared text in its URL. Clipboard actions leave text under the device's control. HTTPS and security headers cannot delete conversations, forwarded messages, screenshots or backups, or protect a compromised hosting/attendant account. Administrative accounts need two-factor authentication and least-privilege access. The business owner must define access and retention for received quotations.
