import { SvgIcon, type IconProps } from "../svg-icon";

export function NavSidebarExpandIcon(props: IconProps) {
  return (
    <SvgIcon viewBox="0 0 20 20" size={20} fill="none" {...props}>
      <rect x="10.5" y="6.5" width="7" height="5" rx="1" transform="rotate(90 10.5 6.5)" fill="currentColor" />
      <rect x="3" y="4" width="14" height="12" rx="2.8" stroke="currentColor" strokeWidth="1.5" />
    </SvgIcon>
  );
}
