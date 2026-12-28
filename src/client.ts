import { enablePopovers } from "./popover.js";

export interface GlossaryTooltipOptions {
  /**
   * CSS selector for the elements that carry a definition in their
   * `title` attribute. Default: `"abbr[title]"`.
   */
  selector?: string;
  /**
   * Show the popover when the mouse hovers a term, in addition to click
   * and tap. Set to `false` to turn off hover. Default: `true`.
   */
  hover?: boolean;
  /**
   * Milliseconds the mouse must rest on a term before its popover appears,
   * like the delay on a browser's native tooltip. Moving off the term
   * first cancels it, and a click opens it immediately. Set to `0` to
   * show it instantly. Default: `500`.
   */
  hoverDelay?: number;
  /**
   * Let the keyboard reach terms: each gets a tab stop, and its popover shows
   * while it has focus. Default: `true`.
   */
  keyboard?: boolean;
  /**
   * Only respond to touch input (touch screens), leaving mouse users with
   * the browser's native `title` tooltip. Default: `false`.
   */
  touchOnly?: boolean;
  /**
   * Inject the default popover styles. Set to `false` to style
   * `.glossary-popover` yourself. Default: `true`.
   */
  injectStyles?: boolean;
}

const STYLE_ID = "glossary-popover-style";
// Marks a term whose `title` is lifted, so selectors keep matching it.
const LIFTED = "[data-glossary-lifted]";

// Colors fall back to VitePress theme variables, then to neutral values,
// and can be overridden with --glossary-popover-bg / -fg / -border.
const CSS = `
.glossary-popover {
  position: absolute;
  z-index: 1000;
  box-sizing: border-box;
  max-width: min(20rem, calc(100vw - 1.5rem));
  padding: 0.5rem 0.75rem;
  border: 1px solid var(--glossary-popover-border, var(--vp-c-divider, #d0d0d0));
  border-radius: 8px;
  background: var(--glossary-popover-bg, var(--vp-c-bg-elv, #fff));
  color: var(--glossary-popover-fg, var(--vp-c-text-1, #222));
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.18);
  font-size: 0.875rem;
  line-height: 1.4;
  overflow-wrap: anywhere;
}
`;

/**
 * Shows glossary definitions in a small popover that works with every
 * kind of input, instead of relying on `<abbr title>`'s native tooltip
 * (which needs a mouse hover, so it never appears on touch screens).
 *
 * - **Mouse:** hover a term to show it; click to pin it open.
 * - **Touch:** tap a term to show it.
 * - **Keyboard:** Tab to a term to show it; Enter or Space toggles it.
 * - Tap the term again, tap elsewhere, scroll, or press Escape to dismiss.
 *
 * While a popover is open the term's `title` is removed so the browser's
 * own tooltip doesn't show on top of it, then restored on close. Call
 * once in the browser — in VitePress, from your theme's `enhanceApp`.
 *
 * ```ts
 * // .vitepress/theme/index.ts
 * import DefaultTheme from "vitepress/theme";
 * import { enableGlossaryTooltips } from "markdown-it-glossary/client";
 *
 * export default {
 *   extends: DefaultTheme,
 *   enhanceApp() {
 *     enableGlossaryTooltips();
 *   },
 * };
 * ```
 *
 * Returns a function that removes the listeners and any open popover.
 * Safe to call during SSR — it does nothing without a `document`.
 */
export function enableGlossaryTooltips(options: GlossaryTooltipOptions = {}): () => void {
  if (typeof document === "undefined" || typeof window === "undefined") return () => {};

  const {
    selector = "abbr[title]",
    hover = true,
    hoverDelay = 500,
    keyboard = true,
    touchOnly = false,
    injectStyles = true,
  } = options;

  // `pointer: coarse` catches iPads in "desktop site" mode, which can
  // report a hover-capable primary input despite being touch-only.
  const isTouchDevice = (): boolean =>
    window.matchMedia("(hover: none), (pointer: coarse)").matches;

  // Decided per event, not once at load: the device can change (DevTools
  // emulation, a tablet docked to a mouse), and the event itself says
  // what kind of pointer it came from.
  const allowed = (event: Event): boolean =>
    !touchOnly || isTouchDevice() || (event as PointerEvent).pointerType === "touch";

  let style: HTMLStyleElement | null = null;
  const injectStyle = (): void => {
    if (style || document.getElementById(STYLE_ID)) return;
    style = document.createElement("style");
    style.id = STYLE_ID;
    // iOS Safari only dispatches `click` for elements it considers
    // clickable, which a bare <abbr> isn't, and `cursor: pointer` opts it
    // in. That is only needed on touch screens, so it is scoped to them and
    // injected even with `injectStyles: false`; it is forced because themes
    // often set another cursor here. Mouse users get the `help` cursor
    // (overridable). While a popover is open the term's `title` is lifted,
    // so `LIFTED` keeps it matching.
    const targets = `${selector}, ${LIFTED}`;
    style.textContent =
      `@media (hover: none), (pointer: coarse) {\n  ${targets} {\n    cursor: pointer !important;\n    -webkit-tap-highlight-color: transparent;\n  }\n}\n` +
      (injectStyles ? `${targets} {\n  cursor: help;\n}\n${CSS}` : "");
    document.head.appendChild(style);
  };

  if (!touchOnly || isTouchDevice()) injectStyle();

  // Definitions of terms whose `title` is lifted while their popover is open.
  const lifted = new Map<Element, string>();

  return enablePopovers({
    // A term whose title is lifted no longer matches `selector`.
    selector: `${selector}, ${LIFTED}`,
    name: "glossary-popover",
    hover: hover && !touchOnly,
    hoverDelay,
    keyboard: keyboard && !touchOnly,
    allowed(event) {
      if (!allowed(event)) return false;
      injectStyle();
      return true;
    },
    fill(term, popover) {
      const text = term.getAttribute("title");
      if (!text) return false;
      popover.textContent = text;
      return true;
    },
    // From the start of the hover delay, so the browser's own tooltip can't appear first.
    hold(term) {
      const text = term.getAttribute("title");
      if (!text) return;
      term.removeAttribute("title");
      term.setAttribute("data-glossary-lifted", "");
      lifted.set(term, text);
    },
    release() {
      for (const [term, text] of lifted) {
        term.setAttribute("title", text);
        term.removeAttribute("data-glossary-lifted");
      }
      lifted.clear();
    },
  });
}
