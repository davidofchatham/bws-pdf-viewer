=== BWS PDF Viewer ===
Contributors:  Charles (theproductiveprogrammer), David Mitchell (Bridge Web Solutions), and Claude AI
Tags: pdf, flipbook, page-flip, pdf-viewer, animation, accessibility, wcag, screen-reader
Requires at least: 6.0
Tested up to: 7.0
Stable tag: 0.5.2
Requires PHP: 7.4
License: MIT
License URI: https://opensource.org/licenses/MIT

PRE-RELEASE (pre-1.0) — NOT for production use. May break; no support or stability guarantee.

== Description ==

**⚠️ PRE-RELEASE — NOT SAFE TO USE.** This plugin is pre-1.0 and has never
shipped a publicly usable release. It is under active development, may break
without notice, and is not intended for production sites. No support, no
stability guarantee, and no backward-compatibility promise between versions.
Shortcode attributes and defaults may change without a migration path. Use at
your own risk.

Embed PDFs via shortcode with support for flipbook effects, flow mode, and 
image fallback for mobile devices. See README.md for instructions and details.

== Upgrade Notice ==

= 0.4.2 =
Pre-release (pre-1.0). Not for production. Shortcode attributes and defaults may change between versions without a migration path — re-test before updating.

= 3.0.0 =
Major accessibility update! Default view mode is now 'singlepage' for better WCAG compliance. Existing settings are preserved. New multi-domain plugin integration. Enhanced screen reader support and keyboard navigation.

= 2.0.0 =
Major update transforming the library into a full WordPress plugin with admin interface, accessibility features, and container-based responsive layouts.

== Technical Details ==

**Browser Support:**
- Modern browsers (Chrome, Firefox, Safari, Edge)
- Requires JavaScript enabled
- Uses ResizeObserver API for container queries (graceful degradation for older browsers)

**Performance:**
- Lazy loads PDF pages
- Caches rendered pages for smooth navigation
- Optimized for HiDPI/Retina displays

**Dependencies:**
- PDF.js (bundled)
- No jQuery required
- No external CDN dependencies

**Credits:**
Built on [flipbook-viewer](https://github.com/theproductiveprogrammer/flipbook-viewer) by Charles (theproductiveprogrammer) and [PDF.js](https://mozilla.github.io/pdf.js/) from Mozilla.
