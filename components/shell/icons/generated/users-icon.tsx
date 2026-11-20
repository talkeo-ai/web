import { SvgIcon, type IconProps } from "../svg-icon";

export function UsersIcon(props: IconProps) {
  return (
    <SvgIcon viewBox="0 0 18 18" size={18} fill="none" strokeWidth="1.5" {...props}>
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" d="M6.938 7.313a2.625 2.625 0 1 1 0-5.25 2.625 2.625 0 0 1 0 5.25m4.312-5.25a2.625 2.625 0 0 1 0 5.25m-4.314 2.25c-2.547 0-4.735 1.45-5.684 3.427-.537 1.12.504 2.174 1.747 2.174h7.875c1.242 0 2.284-1.053 1.746-2.174-.95-1.977-3.137-3.427-5.684-3.427m6.752.569c1.558.552 2.791 1.848 3.377 3.23.404.954-.467 1.826-1.503 1.826" />
    </SvgIcon>
  );
}
