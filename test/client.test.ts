// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { enableGlossaryTooltips } from "../src/client.js";

const popover = () => document.querySelector<HTMLElement>(".glossary-popover");
const term = () => document.querySelector<HTMLElement>("abbr")!;
const pointer = (type: string, target: Element, relatedTarget: Element | null = null) =>
  target.dispatchEvent(
    new PointerEvent(type, { bubbles: true, pointerType: "mouse", relatedTarget }),
  );

let disable: () => void;

beforeEach(() => {
  document.head.innerHTML = "";
  document.body.innerHTML = '<p>The <abbr title="A set of rules.">API</abbr>.</p>';
});

afterEach(() => {
  disable();
  vi.useRealTimers();
});

describe("enableGlossaryTooltips", () => {
  it("shows the definition on click, with the title lifted until it closes", () => {
    disable = enableGlossaryTooltips();
    term().click();
    expect(popover()?.textContent).toBe("A set of rules.");
    expect(term().hasAttribute("title")).toBe(false);
    term().click();
    expect(popover()).toBeNull();
    expect(term().getAttribute("title")).toBe("A set of rules.");
    expect(term().hasAttribute("data-glossary-lifted")).toBe(false);
  });

  it("lifts the title for the whole hover delay, and restores it if the mouse leaves first", () => {
    vi.useFakeTimers();
    disable = enableGlossaryTooltips({ hoverDelay: 500 });
    pointer("pointerover", term());
    expect(term().hasAttribute("title")).toBe(false);
    pointer("pointerout", term(), document.body);
    expect(term().getAttribute("title")).toBe("A set of rules.");
    pointer("pointerover", term());
    vi.advanceTimersByTime(500);
    expect(popover()?.textContent).toBe("A set of rules.");
  });

  it("puts terms in the tab order unless keyboard or touchOnly says otherwise", () => {
    disable = enableGlossaryTooltips({ keyboard: false });
    expect(term().hasAttribute("tabindex")).toBe(false);
    disable();
    disable = enableGlossaryTooltips({ touchOnly: true });
    expect(term().hasAttribute("tabindex")).toBe(false);
    disable();
    disable = enableGlossaryTooltips();
    expect(term().getAttribute("tabindex")).toBe("0");
  });
});
