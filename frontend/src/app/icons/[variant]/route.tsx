import { ImageResponse } from "next/og";

import { BRAND } from "@/lib/seo/brand";

export const dynamic = "force-static";

const VARIANTS = { "192": 192, "512": 512, maskable: 512 } as const;
type Variant = keyof typeof VARIANTS;

export function generateStaticParams() {
  return Object.keys(VARIANTS).map((variant) => ({ variant }));
}

/** PNG app icons for the web manifest: app/icon.svg's pigeonhole rack, one slot filled with the accent. */
export async function GET(_req: Request, { params }: { params: Promise<{ variant: string }> }) {
  const { variant } = await params;
  if (!(variant in VARIANTS)) return new Response("Not found", { status: 404 });
  const size = VARIANTS[variant as Variant];
  const maskable = variant === "maskable";
  const art = Math.round(size * (maskable ? 0.72 : 1));
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: BRAND.page }}>
        <svg width={art} height={art} viewBox="0 0 32 32" aria-hidden="true">
          <g fill="none" stroke={BRAND.cell} strokeWidth={1.5}>
            <rect x="3.75" y="9.75" width="6.5" height="5.5" rx="1" />
            <rect x="21.75" y="9.75" width="6.5" height="5.5" rx="1" />
            <rect x="3.75" y="17.75" width="6.5" height="5.5" rx="1" />
            <rect x="12.75" y="17.75" width="6.5" height="5.5" rx="1" />
            <rect x="21.75" y="17.75" width="6.5" height="5.5" rx="1" />
          </g>
          <rect x="12" y="9" width="8" height="7" rx="1.5" fill={BRAND.accent} />
        </svg>
      </div>
    ),
    { width: size, height: size },
  );
}
