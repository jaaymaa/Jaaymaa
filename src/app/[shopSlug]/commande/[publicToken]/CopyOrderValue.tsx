"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export default function CopyOrderValue({
  value,
  label,
  className,
  iconOnly = false,
}: {
  value: string;
  label: string;
  className: string;
  iconOnly?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const input = document.createElement("textarea");
      input.value = value;
      input.setAttribute("readonly", "");
      input.style.position = "fixed";
      input.style.opacity = "0";
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      input.remove();
    }

    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={copied ? "Copié" : label}
      title={copied ? "Copié" : label}
      className={className}
    >
      {copied ? <Check className="h-4 w-4 shrink-0" /> : <Copy className="h-4 w-4 shrink-0" />}
      {!iconOnly && <span>{copied ? "Copié !" : label}</span>}
    </button>
  );
}
