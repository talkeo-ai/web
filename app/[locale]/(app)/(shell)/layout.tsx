import { ShellMock } from "@/components/shell/shell-mock";

/**
 * The shell mockup (#120, round 2), shared by the routes it shows.
 *
 * The shell lives here and not in each page so that going from one of its
 * routes to another keeps it mounted: the sidebar, the call and Talkeo's side
 * panel stay as they are and only the screen in the panel changes. The pages
 * under this layout render nothing; the shell reads the address and shows the
 * screen that goes with it.
 */
export default function ShellLayout({ children }: LayoutProps<"/[locale]">) {
  return (
    <>
      <ShellMock />
      {children}
    </>
  );
}
