/**
 * The on-screen keyboard, for a screen that is exactly one window tall.
 *
 * A phone's keyboard is laid over the page. Where the browser resizes the
 * page for it (asked for in the viewport's `interactiveWidget`), nothing here
 * has anything to do. Where it does not, and iOS never does, the page keeps
 * its full height and its foot ends up under the keys; all the browser says
 * is how much of the page can still be seen (`visualViewport`). This gives a
 * full-height element that visible part's height and place for as long as
 * somebody is typing, and hands it back to its stylesheet after.
 */

/** Less than this and it is a toolbar coming or going, not a keyboard. */
const KEYBOARD_MIN = 120;
/** A little past the time the element takes to reach its new height. */
const SETTLE_MS = 280;

export type Seen = {
  /** The visible height with no keyboard up. */
  full: number;
  height: number;
  /** How far the visible part has been pushed down the page. */
  top: number;
  scale: number;
  typing: boolean;
};

/** The room left above the keyboard, or null when there is no keyboard to make room for. */
export function roomAboveKeyboard(seen: Seen): { height: number; top: number } | null {
  if (!seen.typing) return null;
  // Zoomed in, the visible part is small because of the zoom.
  if (seen.scale > 1.01) return null;
  if (seen.full - seen.height < KEYBOARD_MIN) return null;
  return { height: Math.round(seen.height), top: Math.max(0, Math.round(seen.top)) };
}

function typingNow() {
  const element = document.activeElement;
  if (!(element instanceof HTMLElement)) return false;
  if (element.isContentEditable || element instanceof HTMLTextAreaElement) return true;
  return element instanceof HTMLInputElement && !NOT_TYPED.has(element.type);
}

const NOT_TYPED = new Set(["button", "checkbox", "color", "file", "radio", "range", "reset", "submit"]);

/**
 * Keeps `element` inside what the keyboard leaves visible. While it does, the
 * element carries `data-keyboard`, so what is inside can tighten up.
 */
export function followKeyboard(element: HTMLElement) {
  const viewport = window.visualViewport;
  if (!viewport) return () => {};

  let full = viewport.height;
  let frame = 0;
  let settle: ReturnType<typeof setTimeout> | undefined;

  const apply = () => {
    frame = 0;
    const typing = typingNow();
    if (!typing && viewport.scale <= 1.01) full = viewport.height;
    const room = roomAboveKeyboard({
      full,
      height: viewport.height,
      top: viewport.offsetTop,
      scale: viewport.scale,
      typing,
    });
    if (!room) {
      clearTimeout(settle);
      element.style.removeProperty("height");
      element.style.removeProperty("translate");
      delete element.dataset.keyboard;
      return;
    }
    const height = `${room.height}px`;
    if (element.style.height !== height) {
      // On a small phone what is left may not hold the field and the foot
      // both. The field is what they are typing in, so once the element has
      // its new height the field is brought back into what scrolls.
      clearTimeout(settle);
      settle = setTimeout(() => {
        document.activeElement?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      }, SETTLE_MS);
    }
    element.style.height = height;
    element.style.translate = `0 ${room.top}px`;
    element.dataset.keyboard = "";
  };
  // Focus moves and the viewport changes in the same breath; one look a frame.
  const look = () => {
    frame ||= requestAnimationFrame(apply);
  };

  viewport.addEventListener("resize", look);
  viewport.addEventListener("scroll", look);
  document.addEventListener("focusin", look);
  document.addEventListener("focusout", look);
  look();

  return () => {
    cancelAnimationFrame(frame);
    clearTimeout(settle);
    viewport.removeEventListener("resize", look);
    viewport.removeEventListener("scroll", look);
    document.removeEventListener("focusin", look);
    document.removeEventListener("focusout", look);
    element.style.removeProperty("height");
    element.style.removeProperty("translate");
    delete element.dataset.keyboard;
  };
}
