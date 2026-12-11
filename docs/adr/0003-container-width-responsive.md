# ADR-0003 — Container-width responsive via ResizeObserver, not viewport

**Status:** accepted — pending retirement into the invariants when the arrangement-axis design ships (FW-15)
**Cites:** I.wp · relates to invariant V3

## Context

Multiple viewers can sit on one page, each in a different-width column or
container. Viewport-based media queries would force every viewer on the page to
the same breakpoint decision regardless of its actual box.

## Decision

Size each flipbook from its **container's** measured width via `ResizeObserver`, not the viewport. Each instance adapts independently. V3 owns the rebuild rule. The 768px single-vs-spread breakpoint first decided here no longer applies.

## Consequences

- `setupResponsiveBehavior()` observes each container.
- Two viewers on the same page can be different sizes simultaneously.
- Flipbook arrangement is limited by the library (always a spread — see V24).
