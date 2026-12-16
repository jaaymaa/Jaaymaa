import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getPaginationItems } from "@/lib/pagination";
import { hexToRgba } from "@/lib/shop-theme";

export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  ariaLabel: string;
  onPageChange?: (page: number) => void;
  hrefForPage?: (page: number) => string;
  prefetchLinks?: boolean;
  disabled?: boolean;
  accentColor?: string;
  accentForeground?: string;
  variant?: "default" | "compact";
  className?: string;
}

export default function Pagination({
  currentPage,
  totalPages,
  ariaLabel,
  onPageChange,
  hrefForPage,
  prefetchLinks = false,
  disabled = false,
  accentColor = "#FFC83D",
  accentForeground = "#0F1E3D",
  variant = "default",
  className = "",
}: PaginationProps) {
  const safeTotal = Math.max(1, Math.floor(totalPages));
  if (safeTotal <= 1) return null;

  const safeCurrent = Math.min(safeTotal, Math.max(1, Math.floor(currentPage)));
  const items = getPaginationItems(safeCurrent, safeTotal);
  const isCompact = variant === "compact";
  const isPrevDisabled = disabled || safeCurrent <= 1;
  const isNextDisabled = disabled || safeCurrent >= safeTotal;
  const accentSoftBg = hexToRgba(accentColor, 0.14);

  const navBtnBase = isCompact
    ? "inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-xs font-bold text-[#0F1E3D] transition-all active:scale-95"
    : "inline-flex h-9 items-center gap-1 rounded-full px-3 text-xs font-black text-[#0F1E3D] transition-all active:scale-95 sm:h-10 sm:px-3.5 sm:text-sm";

  const pageBtnBase = isCompact
    ? "inline-flex h-8 min-w-8 items-center justify-center rounded-full px-2 text-xs font-black transition-all active:scale-95"
    : "inline-flex h-9 min-w-9 items-center justify-center rounded-full px-2.5 text-xs font-black transition-all active:scale-95 sm:h-10 sm:min-w-10 sm:px-3 sm:text-sm";

  const renderControl = (
    key: string,
    targetPage: number,
    isDisabled: boolean,
    content: React.ReactNode,
    classNames: string,
    style?: React.CSSProperties,
    extraProps?: { "aria-current"?: "page"; "aria-label"?: string }
  ) => {
    if (hrefForPage) {
      if (isDisabled) {
        return (
          <span
            key={key}
            aria-disabled="true"
            className={`${classNames} pointer-events-none opacity-35`}
            style={style}
            {...extraProps}
          >
            {content}
          </span>
        );
      }
      return (
        <Link
          key={key}
          href={hrefForPage(targetPage)}
          prefetch={prefetchLinks}
          className={classNames}
          style={style}
          {...extraProps}
        >
          {content}
        </Link>
      );
    }

    return (
      <button
        key={key}
        type="button"
        disabled={isDisabled}
        onClick={() => onPageChange?.(targetPage)}
        className={`${classNames} disabled:pointer-events-none disabled:opacity-35`}
        style={style}
        {...extraProps}
      >
        {content}
      </button>
    );
  };

  return (
    <nav aria-label={ariaLabel} className={`flex justify-center ${className}`}>
      <div
        className={`inline-flex flex-wrap items-center justify-center gap-1 rounded-full border-[2px] border-[#0F1E3D] bg-[#FFFBF2] ${
          isCompact ? "p-1 shadow-[2px_2px_0_#0F1E3D]" : "p-1.5 shadow-[3.5px_3.5px_0_#0F1E3D] sm:gap-1.5"
        }`}
      >
        {renderControl(
          "prev",
          Math.max(1, safeCurrent - 1),
          isPrevDisabled,
          <>
            <ChevronLeft size={isCompact ? 14 : 16} strokeWidth={2.6} aria-hidden="true" />
            <span className="hidden min-[420px]:inline">Précédent</span>
          </>,
          `${navBtnBase} hover:bg-[#0F1E3D]/[0.06]`,
          undefined,
          { "aria-label": "Page précédente" }
        )}

        <div className="flex items-center gap-1">
          {items.map((item, index) => {
            if (item === "ellipsis") {
              return (
                <span
                  key={`ellipsis-${index}`}
                  aria-hidden="true"
                  className="px-1 text-xs font-black text-[#5B6785] sm:text-sm"
                >
                  …
                </span>
              );
            }

            const isActive = item === safeCurrent;
            return renderControl(
              `page-${item}`,
              item,
              disabled,
              item,
              `${pageBtnBase} ${isActive ? "border-[2px] border-[#0F1E3D]" : "border border-transparent text-[#0F1E3D]/75 hover:bg-[var(--hover-bg)] hover:text-[#0F1E3D]"}`,
              isActive
                ? {
                    backgroundColor: accentColor,
                    color: accentForeground,
                    boxShadow: "2px 2px 0 #0F1E3D",
                  }
                : {
                    ["--hover-bg" as string]: accentSoftBg,
                  },
              {
                "aria-current": isActive ? "page" : undefined,
                "aria-label": `Page ${item}`,
              }
            );
          })}
        </div>

        {renderControl(
          "next",
          Math.min(safeTotal, safeCurrent + 1),
          isNextDisabled,
          <>
            <span className="hidden min-[420px]:inline">Suivant</span>
            <ChevronRight size={isCompact ? 14 : 16} strokeWidth={2.6} aria-hidden="true" />
          </>,
          `${navBtnBase} border-[1.5px] border-[#0F1E3D]`,
          {
            backgroundColor: isNextDisabled ? "transparent" : accentSoftBg,
            color: "#0F1E3D",
          },
          { "aria-label": "Page suivante" }
        )}
      </div>
    </nav>
  );
}
