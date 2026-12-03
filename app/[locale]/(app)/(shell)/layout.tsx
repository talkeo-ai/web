import { ShellMock } from "@/components/shell/shell-mock";

/**
 * The onboarding screen's mockup (#120, round 2).
 *
 * It lives in a layout and not in the page so that a screen added beside
 * `/onboarding` shares it mounted: going from one to the other keeps the call
 * as it is. The pages under this layout render nothing.
 */
export default function ShellLayout({ children }: LayoutProps<"/[locale]">) {
  return (
    <>
      <ShellMock />
      {children}
    </>
  );
}
