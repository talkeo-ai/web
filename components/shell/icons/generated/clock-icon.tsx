import { SvgIcon, type IconProps } from "../svg-icon";

export function ClockIcon(props: IconProps) {
  return (
    <SvgIcon viewBox="0 0 24 24" size={16} fill="none" {...props}>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" strokeWidth="1.5" />
    </SvgIcon>
  );
}
