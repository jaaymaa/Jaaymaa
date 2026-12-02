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
  shadowOffset = 4,
  roundedTop = "rounded-t-[22px]",
  bg = "#FFFBF2",
  borderColor = "#0F1E3D",
}: TicketCardProps) {
  const isNumericRadius = typeof roundedTop === "number";
  const roundedClass = isNumericRadius ? "" : roundedTop.replace(/\brounded-t-/g, "rounded-");
  const radiusStyle = isNumericRadius ? { borderRadius: roundedTop } : undefined;

  return (
    <div
      className={`relative flex flex-col border-[2.5px] ${roundedClass} ${className}`.trim()}
      style={{
        backgroundColor: bg,
        borderColor,
        boxShadow: shadowOffset > 0 ? `${shadowOffset}px ${shadowOffset}px 0px ${borderColor}` : undefined,
        ...radiusStyle,
        ...style,
      }}
    >
      {children}
    </div>
  );
}
