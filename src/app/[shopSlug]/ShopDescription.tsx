"use client";

import { useState } from "react";

export default function ShopDescription({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const needsToggle = text.length > 105 || text.includes("\n");

  return (
    <div className={`mt-2.5 max-w-2xl text-[13px] leading-relaxed text-[#5B6785] sm:text-sm ${className}`.trim()}>
      <p className={expanded ? "whitespace-pre-line" : "line-clamp-2"}>
        {text}
      </p>
      {needsToggle && (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="mt-0.5 font-bold text-[#0F1E3D] underline underline-offset-2 hover:opacity-80"
        >
          {expanded ? "Voir moins" : "Voir plus"}
        </button>
      )}
    </div>
  );
}
