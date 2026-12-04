"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy } from "lucide-react";
import { JaaymaLoader } from "@/components/JaaymaLoader";
import { duplicateProduct } from "../../actions/product";

export default function DuplicateProductButton({
  id,
  name,
  variant = "icon",
}: {
  id: string;
  name: string;
  variant?: "icon" | "menu-item";
}) {
  const router = useRouter();
  const [isDuplicating, setIsDuplicating] = useState(false);

  async function handleDuplicate(e: React.MouseEvent<HTMLButtonElement>) {
    e.preventDefault();
    e.stopPropagation();
    if (isDuplicating) return;

    setIsDuplicating(true);
    try {
      const res = await duplicateProduct(id);
      if (res.success && res.productId) {
        router.push(`/espace/produits/${res.productId}`);
        router.refresh();
        return;
      }
      if (res.error) {
        window.alert(res.error);
      }
    } catch {
      window.alert("Impossible de dupliquer cet article pour le moment.");
    } finally {
      setIsDuplicating(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleDuplicate}
      disabled={isDuplicating}
      className={variant === "menu-item"
        ? "flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-bold text-[#0F1E3D] transition-colors hover:bg-[#F0EDE8] disabled:opacity-50"
        : "p-2 text-[#7A87A5] hover:text-[#0E7C66] hover:bg-[#0E7C66]/10 rounded-xl transition-colors disabled:opacity-50"}
      title="Dupliquer l'article (brouillon)"
      aria-label={`Dupliquer ${name}`}
    >
      {isDuplicating ? <JaaymaLoader size={20} /> : <Copy className="h-3.5 w-3.5" />}
      {variant === "menu-item" && <span>Dupliquer</span>}
    </button>
  );
}
