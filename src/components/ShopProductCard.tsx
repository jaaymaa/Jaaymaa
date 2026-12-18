import type { ReactNode } from "react";
import Link from "next/link";
import type { Product } from "@/types/schema";
import ProductImageFrame, { type WaxPattern } from "@/components/ProductImageFrame";
import PriceDisplay from "@/components/PriceDisplay";
import { getProductStartingPrice, parseProductOptionsJson } from "@/lib/product-variants";

type ShopProductCardData = Pick<Product, "id" | "name" | "price" | "optionsJson" | "imageUrl">;

export default function ShopProductCard({
  product,
  href,
  wax,
  action,
  footer,
  id,
  imageUrl,
  loading = "lazy",
  fetchPriority = "auto",
  onPrefetch,
  prefetch,
  className = "",
}: {
  product: ShopProductCardData;
  href?: string;
  wax: WaxPattern;
  action?: ReactNode;
  footer?: ReactNode;
  id?: string;
  imageUrl?: string | null;
  loading?: "eager" | "lazy";
  fetchPriority?: "high" | "low" | "auto";
  onPrefetch?: () => void;
  prefetch?: boolean;
  className?: string;
}) {
  const options = parseProductOptionsJson(product.optionsJson);
  const startingPrice = getProductStartingPrice(product.price, options);
  const hasVariablePrice = options.some((option) => option.priceByValue !== undefined);
  const imageContent = (
    <div className="md:p-3 md:pb-0">
      <div className="relative h-[190px] overflow-hidden md:h-[235px] md:rounded-[14px] md:border md:border-[#0F1E3D]/[0.06]">
        <ProductImageFrame
          imageUrl={imageUrl === undefined ? product.imageUrl : imageUrl}
          alt={product.name}
          wax={wax}
          height={270}
          loading={loading}
          fetchPriority={fetchPriority}
          fillContainer
          desktopClean
          cover
          desktopContain
          thinFrame
        />
        <span
          aria-hidden="true"
          className="absolute right-2.5 top-2.5 z-20 h-2.5 w-2.5 rounded-full border border-[#0F1E3D]/40 bg-[#C8265A]"
        />
      </div>
    </div>
  );
  const details = (
    <>
      <p className="line-clamp-2 min-h-[2rem] text-xs font-semibold leading-tight text-ink md:min-h-[2.5rem] md:text-sm md:font-bold md:group-hover:underline">
        {product.name}
      </p>
      {hasVariablePrice && (
        <span className="block text-[10px] font-semibold text-muted md:mt-1">
          À partir de
        </span>
      )}
      <PriceDisplay
        amount={startingPrice}
        className="text-[clamp(1.125rem,6vw,1.5625rem)] leading-tight text-ink md:mt-1 md:text-xl md:font-black"
      />
    </>
  );

  return (
    <article
      id={id}
      onPointerEnter={onPrefetch}
      onFocus={onPrefetch}
      onTouchStart={onPrefetch}
      className={`group flex h-full min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-[#0F1E3D]/15 bg-[#FFFBF2] text-left shadow-[0_2px_8px_rgba(15,30,61,0.05)] transition-all hover:-translate-y-0.5 hover:border-[#0F1E3D]/35 hover:shadow-[0_6px_18px_rgba(15,30,61,0.08)] md:rounded-[20px] md:border-[#0F1E3D]/10 md:bg-white ${className}`}
    >
      {href ? (
        <Link href={href} prefetch={prefetch} className="relative isolate block cursor-pointer active:scale-[0.99]">
          {imageContent}
        </Link>
      ) : (
        <div className="relative isolate block">{imageContent}</div>
      )}

      <div className="flex items-end justify-between gap-1.5 px-2.5 pb-3 pt-2 md:gap-2 md:px-3.5 md:pb-3.5 md:pt-2.5">
        {href ? (
          <Link href={href} prefetch={prefetch} className="min-w-0 flex-1 cursor-pointer">{details}</Link>
        ) : (
          <div className="min-w-0 flex-1">{details}</div>
        )}
        {action}
      </div>
      {footer}
    </article>
  );
}
