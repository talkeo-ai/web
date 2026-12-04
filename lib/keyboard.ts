/**
 * The on-screen keyboard, for a screen that is exactly one window tall.
 *
 * A phone's keyboard is laid over the page. Where the browser resizes the
 * page for it (asked for in the viewport's `interactiveWidget`), nothing here
 * has anything to do. Where it does not, and iOS never does, the page keeps
 * its full height and its foot ends up under the keys; all the browser says
 * is how much of the page can still be seen (`visualViewport`). This gives a
 * full-height element that visible part's height for as long as somebody is
 * typing, and hands it back to its stylesheet after.
 *
 * The height changes at once and nothing is seen to jump for it: what is laid
 * out from the top stays where it was, and what is laid out from the foot is
 * marked `data-rides-keyboard` and travels to its new place on its own layer.
 * Easing the height itself laid the whole screen out again on every frame,
 * and on a phone that showed (Joaquin, 4/dic).
 */

/** Less than this and it is a toolbar coming or going, not a keyboard. */
const KEYBOARD_MIN = 120;
const RIDE_MS = 320;
/** Close to the curve iOS moves its own keyboard on. */
const RIDE_EASE = "cubic-bezier(0.32, 0.72, 0, 1)";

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

  const set = (room: { height: number; top: number } | null) => {
    if (!room) {
      element.style.removeProperty("height");
      element.style.removeProperty("translate");
      delete element.dataset.keyboard;
      return;
    }
    element.style.height = `${room.height}px`;
    element.style.translate = room.top ? `0 ${room.top}px` : "";
    element.dataset.keyboard = "";
  };

  const apply = () => {
    frame = 0;
    const typing = typingNow();
    if (!typing && viewport.scale <= 1.01) full = viewport.height;
    // iOS may slide the page up to show the field. The field is already in
    // sight here, so the page is put back and nothing ends up moved.
    if (typing && window.scrollY > 0) window.scrollTo(0, 0);
    const room = roomAboveKeyboard({
      full,
      height: viewport.height,
      top: viewport.offsetTop,
      scale: viewport.scale,
      typing,
    });

    const riders = [...element.querySelectorAll<HTMLElement>("[data-rides-keyboard]")];
    const before = riders.map((rider) => rider.getBoundingClientRect().top);
    set(room);
    riders.forEach((rider, index) => {
      const moved = before[index]! - rider.getBoundingClientRect().top;
      if (Math.abs(moved) < 1) return;
      rider.animate([{ translate: `0 ${moved}px` }, { translate: "0 0" }], {
        duration: RIDE_MS,
        easing: RIDE_EASE,
      });
    });
    // On a small phone what is left may not hold the field and the foot
    // both; the field is what they are typing in.
    if (room) document.activeElement?.scrollIntoView({ block: "nearest" });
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
    viewport.removeEventListener("resize", look);
    viewport.removeEventListener("scroll", look);
    document.removeEventListener("focusin", look);
    document.removeEventListener("focusout", look);
    set(null);
  };
}
