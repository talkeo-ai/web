import { SvgIcon, type IconProps } from "../svg-icon";

export function ArrowUpIcon(props: IconProps) {
  return (
    <SvgIcon viewBox="0 0 18 18" size={18} fill="none" strokeWidth="1.5" {...props}>
      <path d="M9 14.5L9 3.5M4.5 8L9 3.5L13.5 8" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
    </SvgIcon>
  );
}
