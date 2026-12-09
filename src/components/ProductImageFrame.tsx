const WAX_PATTERNS = [
  {
    bg: "#0E7C66",
    image: "radial-gradient(circle at 50% 50%, #FFC83D 28%, transparent 28%), radial-gradient(circle at 50% 50%, #C8265A 12%, transparent 12%), radial-gradient(circle at 0 0, #0B5E4E 12%, transparent 12%), radial-gradient(circle at 100% 100%, #0B5E4E 12%, transparent 12%)",
    size: "40px 40px",
  },
  {
    bg: "#0F1E3D",
    image: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='36' height='24'%3E%3Cpolygon points='18,3 31,12 18,21 5,12' fill='%23FFC83D'/%3E%3C/svg%3E")`,
    size: "36px 24px",
  },
  {
    bg: "#C8265A",
    image: "radial-gradient(circle, transparent 37%, #FFC83D 37%, #FFC83D 55%, transparent 55%), radial-gradient(circle, #0F1E3D 15%, transparent 15%)",
    size: "40px 40px",
  },
  {
    bg: "#FFC83D",
    image: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='36' height='24'%3E%3Cpath d='M0 12Q9 0 18 12T36 12' fill='none' stroke='%230F1E3D' stroke-width='4'/%3E%3C/svg%3E")`,
    size: "36px 24px",
  },
] as const;

export type WaxPattern = (typeof WAX_PATTERNS)[number];
export { WAX_PATTERNS };

export default function ProductImageFrame({
  imageUrl,
  alt,
  wax,
  height,
  loading = "lazy",
  fetchPriority = "auto",
  desktopClean = false,
  cover = false,
  desktopContain = false,
  fillContainer = false,
  whiteOnDesktop = false,
  noWax = false,
  thinFrame = false,
}: {
  imageUrl?: string | null;
  alt: string;
  wax: WaxPattern;
  height: number;
  loading?: "eager" | "lazy";
  fetchPriority?: "high" | "low" | "auto";
  desktopClean?: boolean;
  cover?: boolean;
  desktopContain?: boolean;
  fillContainer?: boolean;
  whiteOnDesktop?: boolean;
  noWax?: boolean;
  thinFrame?: boolean;
}) {
  if (noWax) {
    return (
      <div
        className={`relative overflow-hidden bg-white ${fillContainer ? "h-full w-full" : ""}`}
        style={{ height: fillContainer ? undefined : height }}
      >
        {imageUrl ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={imageUrl}
            alt={alt}
            loading={loading}
            fetchPriority={fetchPriority}
            decoding="async"
            className={cover ? "h-full w-full object-cover" : "h-full w-full object-contain p-2"}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-[#FFFBF2] select-none">
            <span className="font-bricolage font-black text-2xl text-ink leading-none">
              {(alt || "P").charAt(0).toUpperCase()}
            </span>
            <span className="text-[9px] font-black text-[#65708A] mt-1 tracking-wider uppercase">
              Jaaymaa
            </span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden ${thinFrame ? "border-b border-[#0F1E3D]/10" : "rounded-xl border-[1.5px] border-ink/15"} ${fillContainer ? "h-full w-full" : ""}`}
      style={{
        height: fillContainer ? undefined : height,
        backgroundColor: wax.bg,
        backgroundImage: wax.image,
        backgroundSize: wax.size,
      }}
    >
      {whiteOnDesktop && (
        <div aria-hidden="true" className="absolute inset-0 z-0 hidden bg-white md:block" />
      )}
      {imageUrl ? (
        <div
          className={`absolute overflow-hidden ${whiteOnDesktop ? "z-10 " : ""}${cover ? `${thinFrame ? "rounded-t-[13px] rounded-b-md" : "rounded-xl md:rounded-lg"} ${desktopContain ? "bg-white" : ""}` : "rounded-xl border border-ink/15 bg-white"}`}
          style={{ inset: thinFrame ? 2 : desktopClean ? 5 : height >= 200 ? 4 : 3 }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrl}
            alt={alt}
            loading={loading}
            fetchPriority={fetchPriority}
            decoding="async"
            className={cover
              ? `h-full w-full object-cover p-0 ${desktopContain ? (thinFrame ? "md:object-contain md:p-1" : "md:object-contain md:p-2") : ""}`
              : `h-full w-full object-contain p-2 ${desktopClean ? "md:p-2.5" : ""}`}
          />
        </div>
      ) : (
        !cover && (
          <div
            className="absolute flex flex-col items-center justify-center rounded-xl border-[1.5px] border-ink shadow-[2px_2px_0_#0F1E3D] select-none"
            style={{ inset: height >= 160 ? 8 : 5, backgroundColor: "#FFFBF2" }}
          >
            <span className="font-bricolage font-black text-2xl text-ink leading-none">
              {(alt || "P").charAt(0).toUpperCase()}
            </span>
            <span className="text-[9px] font-black text-[#65708A] mt-1 tracking-wider uppercase">
              Jaaymaa
            </span>
          </div>
        )
      )}
    </div>
  );
}
