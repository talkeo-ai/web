import { SvgIcon, type IconProps } from "../svg-icon";

export function MapIcon(props: IconProps) {
  return (
    <SvgIcon viewBox="0 0 18 18" size={18} fill="none" strokeWidth="1.5" {...props}>
      <path stroke="currentColor" strokeLinecap="square" strokeLinejoin="round" d="M6.563 3.75v9.375m4.875-8.25v9.375m-9.375-1.706V5.956a1.5 1.5 0 0 1 1.025-1.423l3.018-1.006a1.5 1.5 0 0 1 .916-.01l3.956 1.217a1.5 1.5 0 0 0 .915-.01l2.07-.69a1.5 1.5 0 0 1 1.975 1.422v6.588a1.5 1.5 0 0 1-1.026 1.423l-3.019 1.006a1.5 1.5 0 0 1-.915.01l-3.956-1.216a1.5 1.5 0 0 0-.916.01l-2.07.69a1.5 1.5 0 0 1-1.973-1.423Z" />
    </SvgIcon>
  );
}
