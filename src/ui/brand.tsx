import Image from "next/image";

/**
 * OLYMPUS brand marks. Official artwork: docs/branding/source/olympus-logo-2026-12-10.png (navy
 * letters + blue star on black). The web copies are that artwork with the black background keyed out
 * to transparent (edges recovered on each ink's own scale), cropped to the ink and downscaled — never
 * recolored or redrawn. The letters are near-black: always place them on a light surface.
 */
export const PRODUCT_NAME = "OLYMPUS";

/** Intrinsic size of WORDMARK_SRC: every rendered width keeps this ratio. */
const WORDMARK = { width: 1000, height: 137 };
/** Dated file name: a new logo gets a new URL, so no cache keeps showing the previous one. */
const WORDMARK_SRC = "/brand/olympus-wordmark-2026-12-10.png";

/**
 * `width` is the largest rendered width in px, also written to the <img> attributes so the logo
 * can never render at its 1000 px intrinsic size (stale CSS). Decorative: the parent link or heading
 * carries the name.
 */
export function OlympusWordmark({ width, className }: { width: number; className?: string }) {
  return (
    <Image
      src={WORDMARK_SRC}
      alt=""
      aria-hidden
      width={width}
      height={Math.round((width * WORDMARK.height) / WORDMARK.width)}
      priority
      unoptimized
      className={className ? `${className} h-auto` : "h-auto"}
    />
  );
}
