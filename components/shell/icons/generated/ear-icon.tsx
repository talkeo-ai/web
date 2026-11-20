import { SvgIcon, type IconProps } from "../svg-icon";

export function EarIcon(props: IconProps) {
  return (
    <SvgIcon viewBox="0 0 18 18" size={18} fill="none" strokeWidth="1.5" {...props}>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" d="m11.238 12.167 1.88-1.862a4.46 4.46 0 0 0 1.32-3.166c0-2.796-2.267-5.076-5.063-5.076a5.063 5.063 0 0 0-5.062 5.062v5.92a2.893 2.893 0 0 0 5.475 1.304l.315-.623a6 6 0 0 1 1.135-1.559m.387-5.183c0-1.165-1.007-2.109-2.25-2.109s-2.25 1.085-2.25 2.25c0 1.673.9 2.39 0 4.5" />
    </SvgIcon>
  );
}
