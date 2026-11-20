import { SvgIcon, type IconProps } from "../svg-icon";

export function ChartIcon(props: IconProps) {
  return (
    <SvgIcon viewBox="0 0 18 18" size={18} fill="none" strokeWidth="1.5" {...props}>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" d="M2.812 2.813h12.375m-12.375 0v7.874a2.25 2.25 0 0 0 2.25 2.25h7.876a2.25 2.25 0 0 0 2.25-2.25V2.814m-12.376 0H17.25h-2.062m-12.376 0H.75M9 5.813v4.125M6.188 8.813v1.124m5.625-2.624v2.625m-2.564 3.375 1.25 1.874M8.75 13.313 7.5 15.187" />
    </SvgIcon>
  );
}
