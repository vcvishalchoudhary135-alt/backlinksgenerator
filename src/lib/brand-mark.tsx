import { BRAND_MARK_PNG } from "./brand-mark-image";

// The header logo mark (multicolor gradient with the pulse line), for generated share images.
// `scale` keeps the old sizing: 1 is about 63px.
export default function BrandMark({ scale }: { scale: number }) {
  const size = Math.round(63 * scale);
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={BRAND_MARK_PNG} width={size} height={size} alt="" />;
}
