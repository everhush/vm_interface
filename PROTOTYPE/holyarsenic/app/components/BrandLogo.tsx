export const brandName = "VM Interface";
export const brandIconPath = "/vm-interface-mark.svg";

export function BrandLogo({ size = 32 }: { size?: number }) {
  return <img src={brandIconPath} alt="" width={size} height={size} className="shrink-0" />;
}
