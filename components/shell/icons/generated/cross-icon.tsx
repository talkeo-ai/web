import { SvgIcon, type IconProps } from "../svg-icon";

export function CrossIcon(props: IconProps) {
  return (
    <SvgIcon viewBox="0 0 18 18" size={18} fill="none" strokeWidth="1.5" {...props}>
      <path stroke="currentColor" strokeLinecap="round" d="m4.688 4.688 8.625 8.625m0-8.625-8.625 8.625" />
    </SvgIcon>
  );
}
