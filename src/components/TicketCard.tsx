import React from "react";

interface TicketCardProps {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  teethHeight?: number;
  shadowOffset?: number;
  roundedTop?: string | number;
  bg?: string;
  borderColor?: string;
}

export default function TicketCard({
  children,
  className = "",
  style,
  teethHeight = 14,
  shadowOffset = 4,
  roundedTop = "rounded-t-[22px]",
  bg = "#FFFBF2",
  borderColor = "#0F1E3D",
}: TicketCardProps) {
  const isNumericRadius = typeof roundedTop === "number";
  const roundedTopClass = isNumericRadius ? "" : roundedTop;
  const topRadiusStyle = isNumericRadius
    ? { borderTopLeftRadius: roundedTop, borderTopRightRadius: roundedTop }
    : undefined;
  // 24 triangular teeth across 480 units of width
  // Each triangle is 20 units wide, dipping from 0 to 12
  const teethPath =
    "M0,0 " +
    Array.from({ length: 24 })
      .map((_, i) => `L${i * 20 + 10},12 L${(i + 1) * 20},0 `)
      .join("") +
    "Z";

  return (
    <div
      className={`relative flex flex-col ${className}`}
      style={{
        filter: shadowOffset > 0 ? `drop-shadow(${shadowOffset}px ${shadowOffset}px 0px ${borderColor})` : undefined,
        ...style,
      }}
    >
      <div
        className={`${roundedTopClass} border-t-[2.5px] border-x-[2.5px]`}
        style={{
          backgroundColor: bg,
          borderColor: borderColor,
          ...topRadiusStyle,
        }}
      >
        {children}
      </div>

      {/* Serrated zigzag bottom */}
      <div
        className="relative w-full overflow-hidden shrink-0"
        style={{ height: teethHeight, marginTop: "-1px" }}
      >
        <svg
          viewBox="0 0 480 14"
          preserveAspectRatio="none"
          className="w-full block"
          style={{ height: teethHeight }}
        >
          <path
            d={teethPath}
            fill={bg}
            stroke={borderColor}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </div>
  );
}
