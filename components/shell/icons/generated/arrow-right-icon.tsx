import { SvgIcon, type IconProps } from "../svg-icon";

export function ArrowRightIcon(props: IconProps) {
  return (
    <SvgIcon viewBox="0 0 18 18" size={18} fill="none" strokeWidth="1.5" {...props}>
      <path d="M3.5 9L14.5 9M10 4.5L14.5 9L10 13.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
    </SvgIcon>
  );
}
