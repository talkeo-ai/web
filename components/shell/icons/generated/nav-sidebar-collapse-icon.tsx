import { SvgIcon, type IconProps } from "../svg-icon";

export function NavSidebarCollapseIcon(props: IconProps) {
  return (
    <SvgIcon viewBox="0 0 20 20" size={20} fill="none" {...props}>
      <rect x="7" y="6.5" width="7" height="1.5" rx="0.75" transform="rotate(90 7 6.5)" fill="currentColor" />
      <rect x="3" y="4" width="14" height="12" rx="2.8" stroke="currentColor" strokeWidth="1.5" />
    </SvgIcon>
  );
}
