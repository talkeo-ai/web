import { SvgIcon, type IconProps } from "../svg-icon";

export function PencilLineIcon(props: IconProps) {
  return (
    <SvgIcon viewBox="0 0 18 18" size={18} fill="none" strokeWidth="1.5" {...props}>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" d="M2.063 15.942v-2.256c0-.597.237-1.169.659-1.59l9.375-9.376a2.253 2.253 0 0 1 3.187 3.188l-9.375 9.375a2.25 2.25 0 0 1-1.591.659z" />
      <path stroke="currentColor" strokeLinecap="round" d="M9.563 15.941h6.374" />
    </SvgIcon>
  );
}
