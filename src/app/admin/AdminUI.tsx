import type { ReactNode } from "react";
import Pagination from "@/components/Pagination";

export function AdminPageTitle({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col justify-between gap-4 rounded-[22px] border-[2.5px] border-ink bg-sun p-4 shadow-[4px_4px_0_#0F1E3D] sm:flex-row sm:items-end sm:p-5">
      <div>
        <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#8C1C41]">{eyebrow}</p>
        <h1 className="mt-1 font-bricolage text-3xl font-black tracking-tight text-ink sm:text-4xl">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#273756]">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function AdminPagination({
  page,
  totalPages,
  total,
  pageSize,
  noun,
  hrefForPage,
}: {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  noun: string;
  hrefForPage: (page: number) => string;
}) {
  return (
    <div className="flex flex-col gap-3 border-t border-ink/10 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <p className="text-xs font-medium text-muted">{total === 0 ? "Aucun résultat" : `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} sur ${total}`} {noun}</p>
      <Pagination
        currentPage={page}
        totalPages={Math.max(1, totalPages)}
        ariaLabel={`Pages ${noun}`}
        hrefForPage={hrefForPage}
        variant="compact"
      />
    </div>
  );
}

export function AdminError({ message }: { message: string }) {
  return <div className="rounded-2xl border border-hibiscus/25 bg-hibiscus/10 p-5 text-sm leading-6 text-[#8C1C41]">{message}</div>;
}

export function adminPanelClass() {
  return "rounded-[22px] border-[2.5px] border-ink bg-papier text-ink shadow-[4px_4px_0_#0F1E3D]";
}
