import { SvgIcon, type IconProps } from "../svg-icon";

export function MicIcon(props: IconProps) {
  return (
    <SvgIcon viewBox="0 0 18 18" size={18} fill="none" strokeWidth="1.5" {...props}>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" d="M9 14.25a5.63 5.63 0 0 0 5.158-3.375M9 14.25a5.63 5.63 0 0 1-5.157-3.375M9 14.25v1.688m0-4.126a3.187 3.187 0 0 1-3.188-3.187V5.25a3.187 3.187 0 1 1 6.375 0v3.375A3.19 3.19 0 0 1 9 11.813" />
    </SvgIcon>
  );
}
