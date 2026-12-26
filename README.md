# Afficionado

Free, open-source, platform-agnostic automatic affiliate linker powered by a single `<script>` tag and a plain `links.txt` file. Licensed under the [MIT License](LICENSE).

- **Website:** https://angelcosta.github.io/afficionado/
- **Documentation & Live Sandbox:** https://angelcosta.github.io/afficionado/docs/
- **links.txt Generator:** https://angelcosta.github.io/afficionado/generator/
- **Changelog:** https://angelcosta.github.io/afficionado/changelog/
- **Issues & Feature Requests:** https://github.com/angelcosta/afficionado/issues
- **CDN Script (minified, v1.x via jsDelivr):** `https://cdn.jsdelivr.net/gh/angelcosta/afficionado@1/autolink.min.js`
- **CDN Script (source via jsDelivr):** `https://cdn.jsdelivr.net/gh/angelcosta/afficionado@1/autolink.js`

---

## Quick Start

### 1. Create `/links.txt` at your site root

```txt
# Optional settings (smart defaults if omitted)
@exclude span.badge, .sidebar
@class autolink

# Single keyword
Cloudflare, https://cloudflare.com

# Multiple keywords sharing one URL (comma or | separated)
WordPress hosting, WP hosting, managed WordPress, https://example.com/wp-hosting
```

### 2. Add one `<script>` tag in your `<head>`

```html
<script src="https://cdn.jsdelivr.net/gh/angelcosta/afficionado@1/autolink.min.js" defer></script>
```

> **Tip:** `@1` automatically receives non-breaking v1.x bug fixes and updates via jsDelivr. If you prefer an immutable release, pin an exact tag such as `@v1.6.0` — or download [`autolink.min.js`](autolink.min.js) and self-host it directly on your own server.

---

## Configuration Reference

Settings can be defined inside `links.txt` using `@directives` (recommended) or overridden on the `<script>` tag with `data-*` attributes.

**Precedence:** `<script data-*>` → `links.txt @directive` → Built-in default.

| `links.txt` directive | `<script>` attribute | Default | Description |
| --- | --- | --- | --- |
| — | `data-src` | `/links.txt` | Path or full `https://` URL to your keyword file (remote hosts must send CORS `Access-Control-Allow-Origin: *`) |
| `@include` / `@root` | `data-include` / `data-root` | `body` | CSS selector allowlist (e.g. `p, li`, `article p`) or `auto` for common article/post containers (falls back to `body`) |
| `@exclude` | `data-exclude` | *(empty)* | CSS selector blacklist (e.g. `span, .sidebar, div.card`) |
| `@max-links` | `data-max-links` | `0` (unlimited) | Cap total auto-links created per page (e.g. `5`; `0` or `none` for unlimited) |
| `@max-per-keyword` | `data-max-per-keyword` | `0` (follows `@once`) | Cap occurrences per keyword on a page (e.g. `2` for long articles) |
| `@skip-url` | `data-skip-url` | *(empty)* | Comma-separated paths/patterns to skip (e.g. `/checkout, /cart, /pricing, /admin*`) |
| `@utm` | `data-utm` | *(empty)* | Auto-append UTM/query params (e.g. `utm_source=blog&utm_medium=autolink`) without overwriting existing params |
| `@track` | `data-track` | *(empty)* | Opt-in click events for your existing analytics: `ga4`, `plausible`, `custom` (`autolink:click`), or `all` |
| `@case-sensitive` | `data-case-sensitive` | `false` | Require exact casing globally (or prefix individual keywords with `=`, e.g. `=Go`, `=AWS`) |
| `@class` | `data-class` | `autolink` | CSS class added to generated links (`none` to omit) |
| `@once` | `data-once` | `true` | Link only the first occurrence per keyword (`false` links all) |
| `@once-per-url` | `data-once-per-url` | *follows `@once`* | Avoid linking two synonym keywords to the same URL on one page |
| `@target` | `data-target` | `_blank` | Anchor `target` (`none` or `""` for same tab) |
| `@rel` | `data-rel` | `sponsored noopener noreferrer` | Anchor `rel` (`none` to omit) |
| `@title` | `data-title` | *(empty)* | Optional hover tooltip text (e.g. `Sponsored link`) |
| `@observe` | `data-observe` | `true` | Observe dynamic DOM/SPA updates via `MutationObserver` |
| `@debug` | `data-debug` | `false` | Highlight links & log console summary (or append `?autolink_debug=1` to any page URL) |
| — | `data-auto` | `true` | Set `false` to load `window.AfficionadoAutoLink` without auto-fetching `/links.txt` |

---

## Styling & Analytics Hooks

Every generated link receives `class="autolink"` (or your custom `@class`), `data-autolink="true"`, and `data-autolink-keyword="<keyword>"` (useful for tracking clicks in your own Plausible, GA4, or Clicky setup — or enable `@track ga4` / `@track plausible` / `@track all` for automatic `affiliate_click` events):

```css
.autolink {
  color: #b45309;
  text-decoration: underline dotted;
  text-underline-offset: 3px;
}
```

Append `?autolink_debug=1` to any page URL to highlight all auto-linked words on the page and log a summary in the browser console.

## Targeting, Exclusions & Self-Hosting

- Automatically skips `h1`–`h6`, `nav`, `header`, `footer`, `aside`, ARIA landmarks (`navigation`, `banner`, `contentinfo`, `menu`, `menubar`), existing `<a>` links, `code`, `pre`, form inputs/labels/buttons, and `contenteditable`.
- Opt out individual elements with `data-no-autolink` or `class="no-autolink"`, or wrap Markdown/CMS sections in `<!-- no-autolink --> ... <!-- /no-autolink -->` comments.
- Avoid bare `@exclude div` (since most pages wrap main content in container `<div>`s); use `@include auto`, specific selectors like `div.card`, or an allowlist like `@include p, li`.
- **Zero tracking & self-hostable:** `autolink.min.js` sets no cookies and sends no telemetry. You can audit [`autolink.js`](autolink.js) or download [`autolink.min.js`](autolink.min.js) and host it directly on your own server.

## Remote & Multi-Site Hosting

Host one `links.txt` file on any CORS-enabled host (GitHub Raw, GitHub Gist raw, jsDelivr, Cloudflare R2/Pages with `Access-Control-Allow-Origin: *`) and point multiple websites to it:

```html
<script
  src="https://cdn.jsdelivr.net/gh/angelcosta/afficionado@1/autolink.min.js"
  data-src="https://gist.githubusercontent.com/USER/GIST_ID/raw/links.txt"
  defer
></script>
```

## Programmatic API

Load with `data-auto="false"` and run on any container element:

```js
window.AfficionadoAutoLink.applyToContainer(element, linksTxt, overrides, pageUrl);
```

## Repository Structure

```text
.
├── index.html          # Landing page (https://angelcosta.github.io/afficionado/)
├── docs/
│   └── index.html      # Full documentation & live sandbox
├── generator/
│   └── index.html      # Visual links.txt & CSV/Sheets builder
├── changelog/
│   └── index.html      # Public release history
├── privacy/
│   └── index.html      # Privacy Policy
├── terms/
│   └── index.html      # Terms of Use
├── autolink.js         # Readable source script
├── autolink.min.js     # Minified production script
├── LICENSE             # MIT License
├── logo.png
├── robots.txt
└── sitemap.xml
```

## License

Released under the [MIT License](LICENSE). Free for personal and commercial use.
