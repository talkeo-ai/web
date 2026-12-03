import { SvgIcon, type IconProps } from "../svg-icon";

export function PlusIcon(props: IconProps) {
  return (
    <SvgIcon viewBox="0 0 18 18" size={18} fill="none" strokeWidth="1.5" {...props}>
      <path stroke="currentColor" strokeLinecap="round" d="M9 3.938V9m0 0v5.063M9 9H3.938M9 9h5.063" />
    </SvgIcon>
  );
}
