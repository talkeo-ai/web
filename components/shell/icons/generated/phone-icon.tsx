import { SvgIcon, type IconProps } from "../svg-icon";

export function PhoneIcon(props: IconProps) {
  return (
    <SvgIcon viewBox="0 0 18 18" size={18} fill="none" strokeWidth="1.5" {...props}>
      <path stroke="currentColor" strokeLinejoin="round" d="M7.302 4.056a2.25 2.25 0 0 0-2.013-1.243h-.93c-.854 0-1.546.692-1.546 1.546 0 5.98 4.847 10.829 10.828 10.829.854 0 1.547-.693 1.547-1.547v-.93a2.25 2.25 0 0 0-1.244-2.013l-1.084-.541a1.19 1.19 0 0 0-1.372.222c-.336.337-.845.448-1.27.233-1.287-.652-2.178-1.543-2.83-2.83-.215-.425-.104-.934.233-1.27.362-.362.451-.914.222-1.372z" />
    </SvgIcon>
  );
}
