import type { SVGProps } from "react";

export type IconProps = Omit<SVGProps<SVGSVGElement>, "width" | "height"> & {
  /** Rendered size in px. The set is drawn on an 18px grid. */
  size?: number | string;
};

/**
 * Base wrapper for the shell icon set.
 *
 * Measured on the live app:
 *   18×18 grid · fill="none" · stroke="currentColor" · stroke-width 1.5
 *   stroke-linecap="round" · stroke-linejoin="round" · color inherits
 *
 * Server Component — no `use client`. Icons render to static markup and cost
 * zero client JS.
 */
export function SvgIcon({
  size = 18,
  viewBox = "0 0 18 18",
  children,
  ...props
}: IconProps & { viewBox?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={viewBox}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}
