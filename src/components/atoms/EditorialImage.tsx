import Image from "next/image";
import type { ImageAsset } from "@/lib/editorial/types";

interface EditorialImageProps {
  image: ImageAsset;
  className?: string;
  sizes?: string;
  /** La imagen principal de la página: `fetchpriority="high"` y sin carga diferida (spec § 9). */
  priority?: boolean;
}

/** `<img>` con `width`, `height` y `alt` del snapshot (el build rechaza imágenes sin ellos). */
export function EditorialImage({ image, className, sizes, priority = false }: EditorialImageProps) {
  return (
    <Image
      src={image.url}
      width={image.width ?? 1200}
      height={image.height ?? 630}
      alt={image.alt ?? ""}
      sizes={sizes}
      {...(priority ? { loading: "eager" as const, fetchPriority: "high" as const } : {})}
      className={className}
    />
  );
}
