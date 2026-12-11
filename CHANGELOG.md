# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.6.0] - 2026-12-11

### Changed
* The `layout` and `breakpoint` settings are still accepted but have no effect. A flipbook always shows two-page spreads, or one page for a one-page PDF.
* Activating the plugin no longer saves the default settings. Blank admin fields show the default as a placeholder and keep following it if a later release changes it.

### Removed
* The `force_native` shortcode attribute is removed. Continuous mode has one viewer, so there is nothing to choose. A shortcode that still has the attribute ignores it.

### Fixed
* A flipbook now keeps only the 8 most recently viewed pages in memory, drawn to suit the viewer's width. It used to keep every page it had shown, at a fixed size, which on a phone is far larger than the screen.
* A page that is slow to render no longer appears over the pages you have since moved to.
* A flipbook now resizes with its container, for example when the window is maximized or a tablet is rotated. It used to keep its first size unless the width crossed the breakpoint, and never resized with a fixed layout. The reading position and toolbar focus are kept.
* Continuous (document) mode now scrolls in fullscreen. Only the pages on the first screen could be read. The toolbar stays at the top, entering and exiting keep the current page, and the Up, Down, Space, PageUp, and PageDown keys scroll through tall pages.
* Continuous (document) mode now renders only the pages near the screen and frees the rest. It used to render every page as soon as the document loaded. A jump to a far page (End, Home, the page box) lands at once instead of scrolling there, and no page jump animates when the visitor prefers reduced motion.
* Continuous mode on phones and tablets now uses the same viewer as desktop, so text can be selected and links followed. It used to draw every page up front as an image and keep them all.
* Continuous mode pages keep their shape when the window narrows or a phone is rotated. They used to be stretched.
* The width and height attributes now honor CSS units. `width="80%"` used to draw an 80-pixel flipbook and `height="50vh"` a 50-pixel one. A value that is not a plain CSS length (number, px, %, em, rem, vw, or vh) now falls back to the default instead of reaching the page's style.
* `margin="0"` now gives an edge-to-edge flipbook. A zero margin was silently treated as 1%.
* With two continuous (document) viewers on one page, going to a page in one viewer no longer scrolls the other.
* The first flip to a new spread renders each page once. It used to start a fresh render of the same pages on every animation frame.
* Calling `BwsPdfViewerWP.initViewers()` again (for example after content loads by AJAX) no longer starts a second copy of viewers that are already running.
* All toolbar labels, the screen-reader page announcement, the loading text, and the error messages now go through WordPress translation. Download, first page, last page, and the "Jump to" field were English-only.

## [0.5.2] - 2026-10-30
* FIX: The Print button now prints the PDF itself. It used to open the browser's print dialog for the entire web page, so the PDF was squeezed onto page one and the site footer printed after it. Works when the PDF is hosted on a different domain than the page.
* FIX: Script cache-busting used a stale version constant (0.5.0), so browsers could keep serving an old copy of the viewer script after an update.

## [0.5.1] - 2026-07-21
* FIX: The release ZIP omitted three Plugin Update Checker files it actually needs (vendor/Parsedown.php, vendor/ParsedownModern.php, vendor/PucReadmeParser.php), so every update check on an installed site died with `Class "Parsedown" not found`. Packaging only — no code or behavior change. Sites running 0.5.0 must reinstall manually: the broken update check is the same mechanism that would have delivered this fix, so 0.5.1 will never be offered to them automatically.

## [0.5.0] - 2026-07-10
* NEW: Toolbar buttons now use icons. Previous/Next keep their text label beside the arrow; Fullscreen, Print, and the new buttons below are icon-only (with accessible labels and hover tooltips).
* NEW: First-page and last-page buttons flank Previous/Next in the flipbook toolbar, jumping straight to the first or last page. They appear only where page navigation is shown and disable at the corresponding edge.
* NEW: A Download button (all viewer modes) saves the source PDF. Toggle it with the show_download shortcode attribute or the "Show Download Button" admin default (both on by default).
* CHANGE: In document (continuous) mode the toolbar now sits ABOVE the pages; in flipbook mode it stays below. This matches how each mode is read.
* CHANGE: The flipbook page counter now shows the pages visible in the current spread as a range (e.g. "5–6 of 12"), collapsing to a single number for a lone page (cover, last page, or a one-page file).
* CHANGE: The page field is now a "Jump to…" box: type a page and press Enter to go there; it clears afterward rather than mirroring the current page. This removes the confusion where jumping to one page of a spread showed the other.
* CHANGE: Toolbar controls are grouped (page number · navigation · actions) so a narrow toolbar wraps between groups instead of splitting Previous/Next across two rows. Tightened spacing around the page counter and Jump-to field.

## [0.4.8] - 2026-07-09
* FIX: A one-page PDF in flipbook mode now fills the viewer width instead of being drawn at half width with empty space beside it.
* FIX: A two-page PDF now shows both pages side by side as a single spread, rather than each page alone with an awkward flip between them.
* FIX: A two-page PDF no longer lets you page forward to a blank "page 2" — there is only one spread, so the Previous/Next controls are hidden. Books of three or more pages still page and count normally.
* FIX: A flipbook now stays within an ancestor container's max-height instead of overflowing it. When a wrapper limits the height, the viewer scales down (keeping the page proportions and centering) rather than spilling past the box.

## [0.4.7] - 2026-07-09
* FIX: The toolbar is now reachable by keyboard on load. Previously, when the Previous button started disabled (on page 1), pressing Tab skipped the whole toolbar until you first navigated with the arrow keys.
* FIX: Clicking the page-number field now keeps focus so you can click and type a page directly. (It previously lost focus the instant you clicked it.)
* FIX: The page-number field no longer traps the arrow keys — arrowing to the edge of the text now moves focus back to the Previous/Next buttons, while arrows still edit the number mid-text.
* FIX: On the last spread of a book, the Next button now correctly disables and the counter reads the true last page (it previously under-counted and left Next enabled). Typing an odd page number in the jump field now sticks.
* FIX: Arrow, Space, and Page Up/Down keys now page the viewer in mobile (image) document mode, which previously ignored them.
* FIX: With multiple viewers on one page, leaving fullscreen on one no longer reloads the others.
* CHANGE: Toolbar labels (Previous, Next, Fullscreen, Print, page number) are now translatable and the site-wide Fullscreen/Print button defaults are editable under Settings > BWS PDF Viewer. The "Enable flip animations" setting can now be turned off and saved.
* INTERNAL: Removed unused search-UI styles.
* NEW: In-dashboard update notices and one-click updates via GitHub Releases, powered by the bundled Plugin Update Checker library.
* INTERNAL: Updated plugin description and contributor/author credits.
* INTERNAL: Reworked README — moved the underlying flipbook-viewer library's raw JS API out to docs/reference/flipbook-viewer-library.md; the main README now documents the shortcode only.

## [0.4.6] - 2026-07-09
* INTERNAL: Renamed the delivered viewer bundle from `flipbook-viewer.js` to `bws-viewer-engines.js` so the filename reflects that it bundles all three render engines (flipbook, native PDF.js, image), not just the flipbook. No change to viewer behavior, shortcodes, or settings.

## [0.4.5] - 2026-07-09
* FIX: Flipbook no longer leaves large empty bands above and below the pages at narrower widths. The canvas is now sized to the two-page spread the viewer actually draws, at every width, so the spread fills its box edge-to-edge with no letterbox. (The layout previously sized a tall single-page canvas just below the responsive breakpoint, while the viewer still rendered a wide spread into it.)
* FIX: A blank Width in Settings no longer collapses the viewer to a narrow, left-pinned box. Blank now means "fill the container" (its documented default) instead of an invalid size. Height, likewise, is derived from the page aspect ratio so the pages fit exactly.
* CHANGE: The Settings fields for Width, Height, Border, Margin, Background/Box Color, and Responsive Breakpoint now show their default as placeholder text and store nothing when left blank — so the plugin default always applies and a future default change reaches sites that never set a value. (Previously a blank or pre-filled field could silently freeze the current default into your saved settings.)
* NOTE: The "Layout Mode" option (Auto / Single Page / Double Page Spread) currently has no visible effect in flipbook mode — the flipbook always renders a two-page spread. It is retained pending a future single-page-on-narrow reading mode.

## [0.4.4] - 2026-07-08
* CHANGE: Flipbook background and box colors now default to transparent, so the host page/theme shows through around and behind the pages. Set a hex code (or the word "transparent") in Settings or via the background_color/box_color shortcode attributes to override; leave the admin field blank to use the default. Fullscreen keeps a solid dark backdrop. (Fixes cleared color fields that previously fell back to grey.)
* FIX: Flipbook cover/lone page now centers and fills the spread width instead of drawing in its left half with blank dead space beside it (traditional cover and trailing odd page). Restores the original single-page centering rule. (#5)
* FIX: Entering/exiting fullscreen now relayouts the flipbook so the canvas rescales to fill the fullscreen area in BOTH width and height (previously it kept its pre-fullscreen size, then only its width, leaving a black void below). The canvas reserves room for the docked toolbar. Document mode is unaffected (CSS reflow). (#6)
* CHANGE: The page-nav controls (prev/next + page-jump field + counter) are now hidden in Continuous/document mode and for single-page files, where paging is meaningless — all pages are already visible. Fullscreen and print stay. Flipbook multi-page still shows full nav. (#8)
* STYLE: Restyled the toolbar to a neutral flat PDF.js-like aesthetic (dark slate bar, monochrome buttons, subtle borders/hover) instead of the three bright WordPress-admin hues. Exposed `--bws-*` CSS variables so a theme or admin can override the palette. (#7)

## [0.4.3] - 2026-07-08
* REMOVE: Dead "Enable Portal Integration" admin setting. It was read by no runtime code (an orphan left after multi-domain URL rewriting moved to filter hooks) and misled admins into thinking it handled portal asset rewriting.
* DOCS: Rewrote the multi-domain section around the `bws_pdf_viewer_plugin_url` and `bws_pdf_viewer_pdf_url` filter hooks; removed the stale checkbox and Cloudflare-CORS configuration steps.
* CHANGE: Relabeled the admin view-mode option "Single Page" to "Continuous" (it scrolls through all pages; the old name misread as one-page-at-a-time). Stored value now defaults to `document`; the legacy `singlepage` value is still accepted. No runtime behavior change.

## [0.4.2] - 2026-07-07
* FIX: Page-jump, Home/End, and reinit page-restore now land on the correct spread in flipbook mode with book_layout="spread". The mapping was traditional-layout-only and put spread-layout jumps one spread off. Both layouts now share a single floor(page/2) spread calculation.

## [0.4.1] - 2026-07-07
* FIX: Document (native + image) mode no longer re-initialises on container resize. Reinit was a flipbook-only path; running it in document mode duplicated rendered pages and leaked IntersectionObservers. Document mode reflows via CSS instead.
* FIX: Fullscreen state listeners are now detached when the toolbar is rebuilt, preventing listener accumulation across responsive re-inits.
* FIX: Mobile/desktop auto-detection now correctly factors touch capability again (previously collapsed to a screen-width-only check).
* FIX: Prev/next buttons coerce the current page to a number, avoiding a stray string-concatenation jump when the page value arrives as a string.
* FIX: Native-mode pages guard against double-rendering when the lazy-load observer re-fires mid-render during fast scrolling.
* FIX: The show_controls default now flows through plugin defaults and a new admin setting (Settings > BWS PDF Viewer > Show Navigation Controls), restoring the documented default -> admin -> shortcode precedence.

## [0.4.0] - 2026-07-07
* NEW: Integrated viewer toolbar — a single docked overlay bar shared by both flipbook and document modes (prev/next, editable page-number jump field with "of N" count, fullscreen, print), replacing the previous detached control bar.
* NEW: Type a page number and press Enter to jump directly to it; out-of-range input clamps, invalid input restores the current page.
* ACCESSIBILITY: Toolbar now uses the WAI-ARIA toolbar pattern (role="toolbar", roving arrow-key focus, one Tab stop), labelled controls, retained "Page N of M" screen-reader announcements, visible focus indicators, and >=24x24px targets.
* CHANGED: Document (native) mode now renders its text and annotation layers with the official PDF.js viewer components (TextLayerBuilder / AnnotationLayerBuilder
  + a shared link service), replacing hand-rolled positioning. Internal-destination links now navigate; external links open in a new tab with a safe rel. This lays groundwork for in-document search.
* CHANGED: Upgraded bundled PDF.js to 6.1.200. Browser floor is now Chrome 125+, Safari 18+ / iOS 18+, and current Firefox (inherited from PDF.js 6).
* NOTE: The control bar moved from below the viewer to inside the viewer container. Sites that styled the old bar's outer margin may see minor spacing changes.
* Existing shortcode attributes (show_controls, show_fullscreen, show_print) are unchanged.

## [0.3.1] - 2026-07-07
* VERSIONING RESET: Switched to a 0.x.x scheme to reflect pre-1.0 status — no publicly usable release has shipped. This is the same codebase previously numbered 3.1.0; the reset acknowledges the viewer is still pre-release.
* Entries below (3.0.0 and earlier) are retained as historical development record from before the reset.

## [3.0.0] - 2026-07-07
* MAJOR UPDATE: Rebranded as general-purpose accessible PDF viewer
* BREAKING CHANGE: Default view mode changed to 'singlepage' (more accessible)
* NEW: Multi-domain plugin integration
* NEW: Enhanced WCAG 2.1 AA accessibility compliance
* NEW: Screen reader announcements for page changes
* NEW: Complete keyboard navigation (Home/End keys)
* IMPROVED: Better ARIA labels and semantic structure
* IMPROVED: Enhanced focus indicators for keyboard users
* IMPROVED: High contrast mode support
* NOTE: Existing users' settings are preserved during upgrade

## [2.0.0] - 2025-12-04
* Complete WordPress plugin transformation
* Added admin settings panel for default configurations
* Implemented container-based responsive layouts (not just viewport-based)
* Added `prefers-reduced-motion` accessibility support
* Implemented traditional book layout (page 1 as cover)
* Added comprehensive keyboard navigation
* Added single-page scrollable view mode
* Support for multiple instances on same page
* Enhanced shortcode with all library parameters

## [1.6.1] - 2022-11-16
* Original standalone library release

[Unreleased]: https://github.com/davidofchatham/bws-pdf-viewer/compare/v0.6.0...HEAD
[0.6.0]: https://github.com/davidofchatham/bws-pdf-viewer/compare/v0.5.2...v0.6.0
[0.5.2]: https://github.com/davidofchatham/bws-pdf-viewer/compare/v0.5.1...v0.5.2
[0.5.1]: https://github.com/davidofchatham/bws-pdf-viewer/compare/v0.5.0...v0.5.1
[0.5.0]: https://github.com/davidofchatham/bws-pdf-viewer/compare/v0.4.8...v0.5.0
[0.4.8]: https://github.com/davidofchatham/bws-pdf-viewer/compare/v0.4.7...v0.4.8
[0.4.7]: https://github.com/davidofchatham/bws-pdf-viewer/releases/tag/v0.4.7
