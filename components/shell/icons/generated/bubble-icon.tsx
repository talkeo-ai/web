import { SvgIcon, type IconProps } from "../svg-icon";

export function BubbleIcon(props: IconProps) {
  return (
    <SvgIcon viewBox="0 0 18 18" size={18} fill="none" strokeWidth="1.5" {...props}>
      <path stroke="currentColor" strokeLinecap="square" strokeLinejoin="round" d="M4.314 2.813h9.375a2.25 2.25 0 0 1 2.25 2.25v6.375a2.25 2.25 0 0 1-2.25 2.25H9.002l-3.75 2.062v-2.062h-.938a2.25 2.25 0 0 1-2.25-2.25V5.062a2.25 2.25 0 0 1 2.25-2.25Z" />
    </SvgIcon>
  );
}
