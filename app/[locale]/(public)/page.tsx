import { Hero } from "@/components/landing/hero";
import { SurfacesBar } from "@/components/landing/surfaces-bar";

/**
 * The landing page reads nothing that depends on the request, so it prerenders
 * whole — `next build` reports it as static. Keep it that way: anything
 * visitor-specific belongs behind a `<Suspense>` boundary, and the hero must
 * stay outside of one.
 */
export default function LandingPage() {
  return (
    <main>
      {/* The first screen is the hero and the row together, not the hero
          alone: the row is what tells you the page continues, so it has to be
          visible without scrolling for it to do that job.

          `min-h-dvh` and not `h-screen`, because on mobile `100vh` counts the
          browser's address bar and the row would sit just under the fold.
          `min-h-` rather than `h-`, so a short viewport scrolls instead of
          crushing the hero.

          On a phone the hero is the whole first screen and the row is not
          shown (Joaquin, 4/dic). The hero is laid out in the height that is
          free with the browser's bars showing (`svh`), so its buttons are
          never under them, and the screen itself runs to the height with the
          bars away (`lvh`): what shows through a see-through bar, or as the
          bars slide off, is more of the hero's white and not the footer.
          Neither of the two changes while the page is scrolled. `dvh` does:
          it grows as the bars slide away, so the hero stretched under the
          finger and what is below it moved. */}
      <div className="flex min-h-lvh flex-col md:min-h-dvh">
        <div className="flex min-h-svh flex-col md:min-h-0 md:flex-1">
          <Hero />
        </div>
        <div className="hidden md:block">
          <SurfacesBar />
        </div>
      </div>
    </main>
  );
}
