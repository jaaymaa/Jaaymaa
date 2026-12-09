"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Copy, Plus, Trash2 } from "lucide-react";
import { JaaymaLoader } from "@/components/JaaymaLoader";
import { upsertShop } from "../../actions/shop";
import { formatPhone } from "@/lib/phone";
import { suggestSlug } from "@/lib/slug";
import { DEFAULT_SHOP_THEME, getShopThemeForeground, hexToRgba, SHOP_THEMES } from "@/lib/shop-theme";
import type { DeliveryZone, Shop } from "@/types/schema";
import ImageUploader from "@/components/ImageUploader";
import ShopDeletionCard from "./ShopDeletionCard";
import { useRouter } from "next/navigation";
import Link from "next/link";

const initialState: { error?: string; success?: boolean } = {};

const SHOP_CATEGORIES = [
  "Mode",
  "Beauté",
  "Alimentation",
  "Maison",
  "High-Tech",
  "Artisanat",
  "Autre",
];

export default function ShopForm({ shop, publicOrigin, canUseMarketingTools }: { shop: Shop | null; publicOrigin: string; canUseMarketingTools: boolean }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, isPending] = useActionState(upsertShop, initialState);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const isUploadingImage = isUploadingLogo || isUploadingCover;
  const [name, setName] = useState(shop?.name || "");
  const [slug, setSlug] = useState(shop?.slug || "");
  const [selectedCategory, setSelectedCategory] = useState(shop?.category || "");
  const [selectedTheme, setSelectedTheme] = useState(shop?.themeColor || DEFAULT_SHOP_THEME);
  const [deliveryZones, setDeliveryZones] = useState<DeliveryZone[]>(shop?.deliveryZones ?? []);
  const [waveNumber, setWaveNumber] = useState(
    shop?.waveNumber ? formatPhone(shop.waveNumber) : ""
  );
  const [wavePaymentLink, setWavePaymentLink] = useState(shop?.wavePaymentLink || "");
  const [orangeMoneyNumber, setOrangeMoneyNumber] = useState(
    shop?.orangeMoneyNumber ? formatPhone(shop.orangeMoneyNumber) : ""
  );
  const [slugTouched, setSlugTouched] = useState(Boolean(shop?.slug));
  const [copiedFeed, setCopiedFeed] = useState(false);
  const isSuspended = Boolean(shop?.isSuspended || shop?.status === "SUSPENDED");
  const publicHost = new URL(publicOrigin).host;
  const paymentAndDeliveryReady = Boolean(
    shop &&
      (shop.acceptsCash || shop.wavePaymentLink || shop.waveNumber || shop.orangeMoneyNumber) &&
      shop.deliveryNote?.trim()
  );
  const selectedThemePreset = SHOP_THEMES.find(({ value }) => value === selectedTheme);
  const isCustomTheme = !selectedThemePreset;

  useEffect(() => {
    if (shop) {
      setName(shop.name);
      setSlug(shop.slug);
      setSelectedCategory(shop.category || "");
      setSelectedTheme(shop.themeColor || DEFAULT_SHOP_THEME);
      setDeliveryZones(shop.deliveryZones ?? []);
      setWaveNumber(shop.waveNumber ? formatPhone(shop.waveNumber) : "");
      setWavePaymentLink(shop.wavePaymentLink || "");
      setOrangeMoneyNumber(shop.orangeMoneyNumber ? formatPhone(shop.orangeMoneyNumber) : "");
    }
  }, [shop]);

  useEffect(() => {
    if (state?.success) {
      router.refresh();
    }
  }, [state, router]);

  useEffect(() => {
    const viewport = window.matchMedia("(min-width: 768px)");
    const syncDesktopSections = () => {
      formRef.current?.querySelectorAll<HTMLDetailsElement>("#storefront-settings, #payment-settings").forEach((section) => {
        section.open = viewport.matches;
      });
    };
    syncDesktopSections();
    viewport.addEventListener("change", syncDesktopSections);
    return () => viewport.removeEventListener("change", syncDesktopSections);
  }, []);

  return (
    <div className="mx-auto min-h-screen max-w-xl p-5 pb-24 bg-[#0F1E3D] md:min-h-0 md:bg-transparent md:max-w-6xl md:px-8 md:py-7 xl:max-w-[1400px]">
      {shop?.deletedAt && (
        <ShopDeletionCard shopName={shop.name} deletedAt={shop.deletedAt} />
      )}
      {isSuspended && (
        <div className="mb-6 p-4 rounded-2xl border-[2.5px] border-[#C8265A] bg-[#C8265A]/15 text-[#FFFBF2] flex items-start gap-3.5 shadow-[3px_3px_0_#0F1E3D] md:border md:bg-[#FFF1F2] md:text-[#0F1E3D] md:shadow-sm">
          <span className="text-2xl shrink-0" aria-hidden="true">⛔</span>
          <div className="min-w-0">
            <h2 className="font-bricolage font-black text-base text-[#FFC83D] md:text-[#C8265A]">Boutique suspendue par l&apos;administration</h2>
            <p className="text-xs text-[#E1E6F0] md:text-[#334155] mt-1 leading-relaxed">
              Votre boutique a été suspendue par l&apos;équipe Jaaymaa. Votre catalogue public et la réception de commandes sont désactivés. Vous ne pouvez pas réactiver la boutique vous-même. Veuillez contacter le support pour résoudre cette situation.
            </p>
          </div>
        </div>
      )}
      <form ref={formRef} action={formAction} className="space-y-6 md:grid md:grid-cols-2 md:items-start md:gap-6 md:space-y-0">
      <div className="space-y-6 md:space-y-5 md:rounded-2xl md:border md:border-[#E2E8F0] md:bg-white md:p-6 md:shadow-sm">
      {/*  HEADER  */}
      <div className="flex items-center gap-4 mb-10 mt-4 md:mb-4 md:mt-0 md:border-b md:border-[#F1F5F9] md:pb-5">
        <ImageUploader
          currentKey={shop?.logoKey ?? null}
          shopId={shop?.id}
          inputName="logoKey"
          folder="logos"
          variant="avatar"
          tone="dark"
          label=""
          onUploadingChange={setIsUploadingLogo}
        />
        <div className="min-w-0 flex-1">
          <h1 className="mb-1 font-bricolage text-2xl font-black leading-none text-white md:text-[#0F1E3D]">{shop ? (name || shop.name) : "Créer ta boutique"}</h1>
          <p className="text-xs font-bold leading-snug sm:text-sm text-[#FFC83D] md:text-[#0E7C66]" style={{ overflowWrap: "anywhere" }}>
            {shop ? (
              <>
                <span className="block">{publicHost}</span>
                <span className="block">/{slug || shop.slug}</span>
              </>
            ) : "Commence avec l’essentiel, tu pourras compléter ta vitrine après."}
          </p>
        </div>
      </div>

        {/*  NOM ET SLUG DE LA BOUTIQUE  */}
        <div id="profile-settings" className="space-y-4">
          <div>
            <label className="block text-xs font-bold mb-1.5 text-[#C3CCE6] md:text-[#334155]">Nom de la boutique</label>
            <input
              name="name"
              type="text"
              required
              value={name}
              onChange={(e) => {
                const next = e.target.value;
                setName(next);
                if (!slugTouched) setSlug(suggestSlug(next));
              }}
              placeholder="Awa Couture"
              className="w-full px-4 py-3.5 rounded-2xl text-sm font-bold outline-none border-[2.5px] border-ink bg-[#FFFBF2] text-[#0F1E3D] focus:border-sun placeholder:text-[#8D98AF] placeholder:font-normal md:rounded-xl md:border md:border-[#CBD5E1] md:bg-white md:focus:border-[#0F1E3D] md:focus:ring-2 md:focus:ring-[#0F1E3D]/10"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1.5 text-[#C3CCE6] md:text-[#334155]">Lien de la boutique</label>
            <div className="flex min-w-0 flex-col overflow-hidden rounded-2xl border-[2.5px] border-ink bg-[#FFFBF2] sm:flex-row sm:items-center md:rounded-xl md:border md:border-[#CBD5E1] md:bg-[#F8FAFC] md:focus-within:border-[#0F1E3D]">
              <span className="px-4 pt-3 text-xs font-medium sm:shrink-0 sm:py-3.5 text-[#3F4B69] md:border-r md:border-[#E2E8F0] md:bg-[#F1F5F9]" style={{ overflowWrap: "anywhere" }}>{publicHost}/</span>
              <input
                name="slug"
                type="text"
                required
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value);
                }}
                className="w-full min-w-0 px-4 pb-3 pt-1 text-sm font-bold outline-none bg-transparent sm:flex-1 sm:px-3 sm:py-3.5 md:bg-white"
                style={{ color: "#0F1E3D" }}
              />
            </div>
          </div>

          {/*  CATÉGORIE (Pills)  */}
          <div>
            <label className="block text-xs font-bold mb-2 text-[#C3CCE6] md:text-[#334155]">
              Catégorie d&apos;activité
            </label>
            <input type="hidden" name="category" value={selectedCategory} />
            <div className="flex flex-wrap gap-2">
              {SHOP_CATEGORIES.map((cat) => {
                const isSelected = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(isSelected ? "" : cat)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold border-[2px] transition-all active:scale-95 md:rounded-lg md:border ${
                      isSelected
                        ? "bg-[#FFC83D] text-[#0F1E3D] border-[#0F1E3D] shadow-[2px_2px_0_#0F1E3D] md:shadow-none"
                        : "bg-[#16264D] text-[#C3CCE6] border-white/15 md:bg-[#F8FAFC] md:text-[#475569] md:border-[#E2E8F0] md:hover:bg-[#F1F5F9]"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

        {/* Thème de la boutique (toujours visible sur mobile et desktop) */}
        <div className="rounded-2xl border border-white/10 bg-[#16264D]/45 p-4 md:border-[#E2E8F0] md:bg-[#F8FAFC]">
          <input type="hidden" name="themeColor" value={selectedTheme} />
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <label className="block text-xs font-bold text-[#C3CCE6] md:text-[#334155]">Couleur de ta boutique</label>
              <p className="mt-1 text-[11px] text-[#8D98AF] md:text-[#64748B]">Personnalise la bannière et les accents de ta vitrine.</p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white md:text-[#0F1E3D]">
              <span
                aria-hidden="true"
                className="h-3 w-3 shrink-0 rounded-full border border-white/40 md:border-[#0F1E3D]/20"
                style={{ backgroundColor: selectedTheme }}
              />
              <span>
                {selectedThemePreset?.name ?? "Personnalisée"}
                <span className="mt-0.5 block text-right text-[10px] font-medium opacity-70">{selectedTheme.toUpperCase()}</span>
              </span>
            </span>
          </div>
          <div className="flex flex-wrap gap-3" role="group" aria-label="Choisir la couleur de la boutique">
            {SHOP_THEMES.map((theme) => {
              const isSelected = selectedTheme === theme.value;
              return (
                <button
                  key={theme.value}
                  type="button"
                  onClick={() => setSelectedTheme(theme.value)}
                  aria-label={`Choisir le thème ${theme.name}`}
                  aria-pressed={isSelected}
                  title={theme.name}
                  className={`flex h-11 w-11 items-center justify-center rounded-full border-[2.5px] transition-transform active:scale-90 ${isSelected ? "border-white ring-2 ring-[#FFC83D] ring-offset-2 ring-offset-[#0F1E3D] md:border-[#0F1E3D] md:ring-offset-white" : "border-white/25 hover:border-white/70 md:border-[#CBD5E1] md:hover:border-[#0F1E3D]/50"}`}
                  style={{ backgroundColor: theme.value, color: getShopThemeForeground(theme.value) }}
                >
                  {isSelected && <Check className="h-5 w-5" strokeWidth={3} />}
                </button>
              );
            })}
            <label
              className={`relative inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border-2 px-3 text-xs font-bold transition-colors focus-within:ring-2 focus-within:ring-[#FFC83D] focus-within:ring-offset-2 focus-within:ring-offset-[#0F1E3D] md:focus-within:ring-offset-white ${!isCustomTheme ? "border-white/25 text-[#C3CCE6] hover:border-white/70 md:border-[#CBD5E1] md:text-[#475569] md:hover:border-[#0F1E3D]/50" : "border-white text-white ring-2 ring-[#FFC83D] md:border-[#0F1E3D] md:text-[#0F1E3D]"}`}
              title="Choisir une couleur personnalisée"
            >
              <input
                type="color"
                value={selectedTheme}
                onChange={(event) => setSelectedTheme(event.target.value.toUpperCase())}
                aria-label="Choisir une couleur personnalisée"
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none flex h-6 w-6 items-center justify-center rounded-full border border-white/50 md:border-[#0F1E3D]/30"
                style={{ background: !isCustomTheme ? "conic-gradient(#f43f5e, #f59e0b, #22c55e, #3b82f6, #a855f7, #f43f5e)" : selectedTheme }}
              >
                {isCustomTheme && <Check className="h-4 w-4" color={getShopThemeForeground(selectedTheme)} strokeWidth={3} />}
              </span>
              <span className="pointer-events-none">Personnalisée</span>
            </label>
          </div>
          <div className="mt-4 overflow-hidden rounded-2xl border border-[#0F1E3D]/12 bg-[#FFFBF2] shadow-sm">
            <div
              className="relative h-14 overflow-hidden"
              style={{
                background: `linear-gradient(135deg, rgba(15,30,61,0.88) 0%, ${hexToRgba(selectedTheme, 0.85)} 65%, ${hexToRgba(selectedTheme, 0.72)} 100%)`,
              }}
            >
              <span className="absolute -left-3 -top-4 h-14 w-14 rounded-full bg-white/15" />
              <span className="absolute right-3 top-1 h-12 w-12 rounded-full bg-white/15" />
            </div>
            <div className="px-3.5 pb-3">
              <div className="relative z-10 -mt-5 mb-1.5 flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#FFFBF2] bg-[#0F1E3D] font-bricolage text-xs font-black text-[#FFC83D] shadow-sm">
                {(name.trim().slice(0, 2) || "MB").toUpperCase()}
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-bricolage text-sm font-black text-[#0F1E3D]">
                  {name || "Ma boutique"}
                </span>
                {selectedCategory && (
                  <span
                    className="shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold text-[#0F1E3D]"
                    style={{ backgroundColor: hexToRgba(selectedTheme, 0.16) }}
                  >
                    {selectedCategory}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        </div>

        <details id="storefront-settings" className="group rounded-2xl border border-white/10 bg-[#16264D]/45 md:border-[#E2E8F0] md:bg-[#F8FAFC]">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-4 text-sm font-bold text-white md:text-[#0F1E3D]">
            <span>Personnaliser la vitrine</span>
            <span className="flex items-center gap-2 text-[11px] font-semibold text-[#C3CCE6] md:text-[#64748B]">
              Facultatif <ChevronDown size={16} className="transition-transform group-open:rotate-180" />
            </span>
          </summary>
          <div className="space-y-4 border-t border-white/10 p-4 md:border-[#E2E8F0] md:bg-white md:rounded-b-2xl">

          {/*  ACCROCHE / SLOGAN  */}
          <div>
            <label className="block text-xs font-bold mb-1.5 text-[#C3CCE6] md:text-[#334155]">
              Slogan / Accroche courte
            </label>
            <input
              name="tagline"
              type="text"
              defaultValue={shop?.headline || shop?.tagline || ""}
              placeholder="Ex: Créations sur mesure & prêt-à-porter sénégalais"
              className="w-full px-4 py-3.5 rounded-2xl text-sm font-bold outline-none border-[2.5px] border-ink bg-[#FFFBF2] text-[#0F1E3D] focus:border-sun placeholder:text-[#8D98AF] placeholder:font-normal md:rounded-xl md:border md:border-[#CBD5E1] md:bg-white md:focus:border-[#0F1E3D]"
            />
          </div>

          {/*  QUARTIER / VILLE  */}
          <div>
            <label className="block text-xs font-bold mb-1.5 text-[#C3CCE6] md:text-[#334155]">
              Quartier / Ville
            </label>
            <input
              name="quartier"
              type="text"
              defaultValue={shop?.area || shop?.quartier || ""}
              placeholder="Ex: Mermoz, Dakar"
              className="w-full px-4 py-3.5 rounded-2xl text-sm font-bold outline-none border-[2.5px] border-ink bg-[#FFFBF2] text-[#0F1E3D] focus:border-sun placeholder:text-[#8D98AF] placeholder:font-normal md:rounded-xl md:border md:border-[#CBD5E1] md:bg-white md:focus:border-[#0F1E3D]"
            />
          </div>

          {/*  DESCRIPTION  */}
          <div>
            <label className="block text-xs font-bold mb-1.5 text-[#C3CCE6] md:text-[#334155]">
              Description détaillée
            </label>
            <textarea
              name="description"
              rows={3}
              defaultValue={shop?.description || ""}
              placeholder="Présente ton univers, ton savoir-faire et tes produits..."
              className="w-full px-4 py-3.5 rounded-2xl text-sm font-bold outline-none border-[2.5px] border-ink bg-[#FFFBF2] text-[#0F1E3D] focus:border-sun resize-none placeholder:text-[#8D98AF] placeholder:font-normal md:rounded-xl md:border md:border-[#CBD5E1] md:bg-white md:focus:border-[#0F1E3D]"
            />
          </div>

        <ImageUploader
          currentKey={shop?.coverKey ?? null}
          shopId={shop?.id}
          inputName="coverKey"
          folder="covers"
          label="Photo de couverture"
          aspectRatio="wide"
          tone="dark"
          onUploadingChange={setIsUploadingCover}
        />
          </div>
        </details>
      </div>

        {/*  CONTACTS  */}
        <div className="space-y-6 md:col-start-2 md:row-start-1 md:space-y-5 md:rounded-2xl md:border md:border-[#E2E8F0] md:bg-white md:p-6 md:shadow-sm">
        <div className="space-y-4 pt-4 md:pt-0">
          <div>
            <label className="block text-xs font-bold mb-1.5 text-[#C3CCE6] md:text-[#334155]">WhatsApp</label>
            <input
              name="whatsapp"
              type="tel"
              defaultValue={shop?.whatsapp ? formatPhone(shop.whatsapp) : ""}
              placeholder="77 123 45 67"
              className="w-full px-4 py-3.5 rounded-2xl text-sm font-bold outline-none border-[2.5px] border-ink bg-[#FFFBF2] text-[#0F1E3D] focus:border-sun placeholder:text-[#8D98AF] placeholder:font-normal md:rounded-xl md:border md:border-[#CBD5E1] md:bg-white md:focus:border-[#0F1E3D]"
            />
          </div>

        <details
            id="payment-settings"
            className="group rounded-2xl border border-white/10 bg-[#16264D]/45 md:border-[#E2E8F0] md:bg-[#F8FAFC]"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-4 text-sm font-bold text-white md:text-[#0F1E3D]">
              <span>Paiements et livraison</span>
              <span className="flex items-center gap-2 text-[11px] font-semibold text-[#C3CCE6] md:text-[#64748B]">
                {paymentAndDeliveryReady ? "Configuré" : "À compléter"}
                <ChevronDown size={16} className="transition-transform group-open:rotate-180" />
              </span>
            </summary>
            <div className="space-y-4 border-t border-white/10 p-4 md:border-[#E2E8F0] md:bg-white md:rounded-b-2xl">
          <div className="space-y-3">
            <div>
              <p className="text-xs font-bold text-[#C3CCE6] md:text-[#334155]">Zones de livraison</p>
              <p className="mt-1 text-[11px] leading-relaxed text-[#8D98AF] md:text-[#64748B]">
                Ajoute les quartiers desservis et leur tarif. Le client choisira sa zone au moment de commander.
              </p>
            </div>
            <input type="hidden" name="deliveryZones" value={JSON.stringify(deliveryZones)} />
            {deliveryZones.map((zone, index) => (
              <div key={zone.id} className="grid grid-cols-[minmax(0,1fr)_7rem_2.75rem] items-end gap-2 rounded-xl border border-white/10 bg-[#0F1E3D]/60 p-3 md:border-[#E2E8F0] md:bg-[#F8FAFC]">
                <label className="min-w-0 text-[11px] font-semibold text-[#C3CCE6] md:text-[#475569]">
                  Zone
                  <input
                    type="text"
                    value={zone.name}
                    maxLength={80}
                    onChange={(event) => setDeliveryZones((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, name: event.target.value } : item))}
                    placeholder="Ex. Parcelles Assainies"
                    className="mt-1 w-full rounded-lg border border-ink bg-[#FFFBF2] px-3 py-2.5 text-sm font-bold text-[#0F1E3D] outline-none focus:border-sun md:border-[#CBD5E1] md:bg-white md:focus:border-[#0F1E3D]"
                  />
                </label>
                <label className="text-[11px] font-semibold text-[#C3CCE6] md:text-[#475569]">
                  Tarif (FCFA)
                  <input
                    type="number"
                    min={0}
                    max={1000000}
                    step={1}
                    value={zone.fee}
                    onChange={(event) => setDeliveryZones((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, fee: Number(event.target.value) } : item))}
                    className="mt-1 w-full rounded-lg border border-ink bg-[#FFFBF2] px-3 py-2.5 text-sm font-bold text-[#0F1E3D] outline-none focus:border-sun md:border-[#CBD5E1] md:bg-white md:focus:border-[#0F1E3D]"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setDeliveryZones((current) => current.filter((item) => item.id !== zone.id))}
                  aria-label={`Supprimer la zone ${zone.name || index + 1}`}
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#C8265A]/40 text-[#FF9EB8] md:text-[#C8265A] md:bg-white md:hover:bg-[#FFF1F2]"
                >
                  <Trash2 size={17} aria-hidden="true" />
                </button>
              </div>
            ))}
            {deliveryZones.length < 30 && (
              <button
                type="button"
                onClick={() => setDeliveryZones((current) => [...current, { id: crypto.randomUUID(), name: "", fee: 0 }])}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-dashed border-white/30 px-4 text-xs font-bold text-white transition-colors hover:border-sun hover:text-sun md:border-[#CBD5E1] md:text-[#0F1E3D] md:hover:border-[#0F1E3D] md:hover:bg-[#F8FAFC]"
              >
                <Plus size={16} aria-hidden="true" /> Ajouter une zone
              </button>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold mb-1.5 text-[#C3CCE6] md:text-[#334155]">Tarif par défaut si aucune zone n’est définie (FCFA)</label>
            <input
              name="deliveryFee"
              type="number"
              defaultValue={shop?.deliveryFee ?? 0}
              className="w-full px-4 py-3.5 rounded-2xl text-sm font-bold outline-none border-[2.5px] border-ink bg-[#FFFBF2] text-[#0F1E3D] focus:border-sun placeholder:text-[#8D98AF] placeholder:font-normal md:rounded-xl md:border md:border-[#CBD5E1] md:bg-white md:focus:border-[#0F1E3D]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1.5 text-[#C3CCE6] md:text-[#334155]">Note &amp; Délais de livraison</label>
            <input
              name="deliveryNote"
              type="text"
              defaultValue={shop?.deliveryNote || ""}
              placeholder="Ex: Livré sous 24h à Dakar, expédition partout au Sénégal"
              className="w-full px-4 py-3.5 rounded-2xl text-sm font-bold outline-none border-[2.5px] border-ink bg-[#FFFBF2] text-[#0F1E3D] focus:border-sun placeholder:text-[#8D98AF] placeholder:font-normal md:rounded-xl md:border md:border-[#CBD5E1] md:bg-white md:focus:border-[#0F1E3D]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1.5 text-[#C3CCE6] md:text-[#334155]">Lien de paiement marchand Wave (optionnel)</label>
            <input
              name="wavePaymentLink"
              type="url"
              value={wavePaymentLink}
              onChange={(e) => setWavePaymentLink(e.target.value)}
              placeholder="https://pay.wave.com/m/..."
              autoComplete="url"
              className="w-full px-4 py-3.5 rounded-2xl text-sm font-bold outline-none border-[2.5px] border-ink bg-[#FFFBF2] text-[#0F1E3D] focus:border-sun placeholder:text-[#8D98AF] placeholder:font-normal md:rounded-xl md:border md:border-[#CBD5E1] md:bg-white md:focus:border-[#0F1E3D]"
            />
            <p className="mt-2 text-xs leading-relaxed text-[#C3CCE6] md:text-[#64748B]">
              Le client ouvrira ce lien et saisira ou vérifiera le total de sa commande dans Wave. Le paiement reste à confirmer par toi.
            </p>
          </div>
          <div>
            <label className="block text-xs font-bold mb-1.5 text-[#C3CCE6] md:text-[#334155]">Numéro Wave (si tu n’as pas de lien marchand)</label>
            <input
              name="waveNumber"
              type="tel"
              value={waveNumber}
              onChange={(e) => setWaveNumber(e.target.value)}
              placeholder="77 000 00 00"
              className="w-full px-4 py-3.5 rounded-2xl text-sm font-bold outline-none border-[2.5px] border-ink bg-[#FFFBF2] text-[#0F1E3D] focus:border-sun placeholder:text-[#8D98AF] placeholder:font-normal md:rounded-xl md:border md:border-[#CBD5E1] md:bg-white md:focus:border-[#0F1E3D]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1.5 text-[#C3CCE6] md:text-[#334155]">Numéro Orange Money</label>
            <input
              name="orangeMoneyNumber"
              type="tel"
              value={orangeMoneyNumber}
              onChange={(e) => setOrangeMoneyNumber(e.target.value)}
              placeholder="78 000 00 00"
              className="w-full px-4 py-3.5 rounded-2xl text-sm font-bold outline-none border-[2.5px] border-ink bg-[#FFFBF2] text-[#0F1E3D] focus:border-sun placeholder:text-[#8D98AF] placeholder:font-normal md:rounded-xl md:border md:border-[#CBD5E1] md:bg-white md:focus:border-[#0F1E3D]"
            />
          </div>
            </div>
          </details>
        </div>

        {/*  MARKETING & PIXELS (Meta, TikTok, Catalogue)  */}
        <details className="group rounded-2xl border border-white/10 bg-[#16264D]/45 md:border-[#E2E8F0] md:bg-[#F8FAFC]">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-4 text-sm font-bold text-white md:text-[#0F1E3D]">
            <span>Outils marketing</span>
            <span className="flex items-center gap-2 text-[11px] font-semibold text-[#C3CCE6] md:text-[#64748B]">
              {canUseMarketingTools ? "Inclus avec Pro et Pro+" : "Pro et Pro+"} <ChevronDown size={16} className="transition-transform group-open:rotate-180" />
            </span>
          </summary>
          <div className="space-y-4 border-t border-white/10 p-4 md:border-[#E2E8F0] md:bg-white md:rounded-b-2xl">
          {canUseMarketingTools ? <>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-sm font-bold text-white md:text-[#0F1E3D]">Tracking &amp; Pixels Publicitaires</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-[#FFC83D] text-[#0F1E3D]">
                Marketing
              </span>
            </div>
            <p className="text-xs text-[#8D98AF] md:text-[#64748B]">
              Connecte tes pixels pour tracker tes visites, conversions et optimiser tes pubs Facebook, Instagram et TikTok.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1.5 text-[#C3CCE6] md:text-[#334155]">
              ID Pixel Meta (Facebook &amp; Instagram)
            </label>
            <input
              name="facebookPixelId"
              type="text"
              defaultValue={shop?.facebookPixelId || ""}
              placeholder="Ex: 1234567890123456"
              className="w-full px-4 py-3.5 rounded-2xl text-sm font-bold outline-none border-[2.5px] border-ink bg-[#FFFBF2] text-[#0F1E3D] focus:border-sun placeholder:text-[#8D98AF] placeholder:font-normal font-mono md:rounded-xl md:border md:border-[#CBD5E1] md:bg-white md:focus:border-[#0F1E3D]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1.5 text-[#C3CCE6] md:text-[#334155]">
              ID Pixel TikTok
            </label>
            <input
              name="tiktokPixelId"
              type="text"
              defaultValue={shop?.tiktokPixelId || ""}
              placeholder="Ex: C1234567890ABCDEF"
              className="w-full px-4 py-3.5 rounded-2xl text-sm font-bold outline-none border-[2.5px] border-ink bg-[#FFFBF2] text-[#0F1E3D] focus:border-sun placeholder:text-[#8D98AF] placeholder:font-normal font-mono md:rounded-xl md:border md:border-[#CBD5E1] md:bg-white md:focus:border-[#0F1E3D]"
            />
          </div>

          {shop?.slug && (
            <div className="p-4 rounded-2xl border-[2px] border-dashed border-[#FFC83D]/40 bg-[#16264D]/60 space-y-2 md:bg-[#FFFBEB] md:border-[#EAB308]/50">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#FFC83D] md:text-[#9A6700]">Flux Catalogue Produits (XML)</span>
                <button
                  type="button"
                  onClick={() => {
                    const url = `${publicOrigin}/api/shops/${shop.slug}/catalog.xml`;
                    navigator.clipboard.writeText(url);
                    setCopiedFeed(true);
                    setTimeout(() => setCopiedFeed(false), 2000);
                  }}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold border border-white/20 hover:border-[#FFC83D] text-white transition-colors flex items-center gap-1.5 md:border-[#CBD5E1] md:bg-white md:text-[#0F1E3D]"
                >
                  {copiedFeed ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#0E7C66]" />
                      <span>Copié !</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copier le lien</span>
                    </>
                  )}
                </button>
              </div>
              <p className="text-[11px] text-[#8D98AF] md:text-[#475569] leading-relaxed">
                Utilise ce lien dans Meta Commerce Manager ou TikTok Catalog pour synchroniser automatiquement tes produits et faire du retargeting.
              </p>
              <div className="text-[11px] font-mono p-2 rounded-xl bg-[#0F1E3D] text-[#C3CCE6] truncate border border-white/5 select-all md:bg-white md:text-[#0F1E3D] md:border-[#E2E8F0]">
                {`${publicOrigin}/api/shops/${shop.slug}/catalog.xml`}
              </div>
            </div>
          )}
          </> : (
            <div className="space-y-3 rounded-2xl border border-[#FFC83D]/30 bg-[#0F1E3D]/60 p-4 md:bg-[#FFFBEB] md:border-[#EAB308]/40">
              <p className="text-xs leading-5 text-[#C3CCE6] md:text-[#475569]">
                Les pixels Meta et TikTok ainsi que le flux catalogue sont inclus dans les formules Pro et Pro+.
              </p>
              <Link
                href="/espace/abonnement"
                className="inline-flex min-h-10 items-center justify-center rounded-xl border-2 border-ink bg-sun px-4 text-xs font-black text-ink shadow-[2px_2px_0_#0F1E3D] md:border-0 md:shadow-sm"
              >
                Voir les forfaits Pro et Pro+
              </Link>
            </div>
          )}
          </div>
        </details>
        </div>

        {/*  TOGGLES  */}
        <div id="publication-settings" className="pt-6 space-y-5 md:col-span-2 md:pt-0 md:rounded-2xl md:border md:border-[#E2E8F0] md:bg-white md:p-6 md:shadow-sm md:grid md:grid-cols-2 md:gap-6 md:space-y-0">
          <div className="flex items-center justify-between md:rounded-xl md:border md:border-[#E2E8F0] md:bg-[#F8FAFC] md:p-4">
            <span className="text-[15px] font-bold text-white md:text-[#0F1E3D]">Espèces à la livraison</span>
            <label className="relative inline-block w-11 h-6">
              <input
                type="checkbox"
                name="acceptsCash"
                defaultChecked={shop?.acceptsCash ?? true}
                className="peer sr-only"
              />
              <div className="w-11 h-6 rounded-full peer-checked:bg-[#0E7C66] bg-[#3A4A75] md:bg-[#CBD5E1] transition-colors"></div>
              <div className="absolute left-[4px] top-[4px] w-4 h-4 rounded-full bg-white transition-all peer-checked:left-[22px]"></div>
            </label>
          </div>

          <div className="flex items-center justify-between md:rounded-xl md:border md:border-[#E2E8F0] md:bg-[#F8FAFC] md:p-4">
            <div className="min-w-0 pr-3">
              <span className="text-[15px] font-bold text-white md:text-[#0F1E3D] block">Boutique visible</span>
              {isSuspended && (
                <span className="text-[11px] font-bold text-[#FF8BA7] md:text-[#C8265A] block mt-0.5">
                  Suspendue par l&apos;administration — réactivation impossible
                </span>
              )}
            </div>
            {isSuspended ? (
              <span className="px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-[#C8265A] text-white border border-white/20 shrink-0">
                Suspendue
              </span>
            ) : (
              <label className="relative inline-block w-11 h-6 shrink-0">
                <input
                  type="checkbox"
                  name="isPublished"
                  defaultChecked={shop?.isPublished ?? false}
                  className="peer sr-only"
                />
                <div className="w-11 h-6 rounded-full peer-checked:bg-[#0E7C66] bg-[#3A4A75] md:bg-[#CBD5E1] transition-colors"></div>
                <div className="absolute left-[4px] top-[4px] w-4 h-4 rounded-full bg-white transition-all peer-checked:left-[22px]"></div>
              </label>
            )}
          </div>
        </div>

        {/* MESSAGES */}
        {state?.error && (
          <div className="p-4 rounded-xl border-[2px] md:border text-sm font-bold mt-4 md:mt-0 md:col-span-2" style={{ backgroundColor: "rgba(200,38,90,0.1)", borderColor: "#C8265A", color: "#C8265A" }}>
            {state.error}
          </div>
        )}
        {state?.success && (
          <div className="p-4 rounded-xl border-[2px] md:border text-sm font-bold mt-4 md:mt-0 md:col-span-2" style={{ backgroundColor: "rgba(14,124,102,0.1)", borderColor: "#0E7C66", color: "#0E7C66" }}>
             {shop ? "Modifications enregistrées !" : "Ta boutique a été créée !"}
          </div>
        )}

        {/*  BOUTON SAUVEGARDER  */}
        <div className="pt-8 md:col-span-2 md:pt-0 md:flex md:justify-end">
          <button
            type="submit"
            disabled={isPending || isUploadingImage}
            className="w-full py-4 rounded-full font-bold text-[15px] border-[2.5px] border-ink bg-[#FFC83D] text-[#0F1E3D] shadow-[4px_4px_0_#0F1E3D] flex items-center justify-center gap-2 active:scale-95 transition-all disabled:opacity-60 md:w-auto md:px-8 md:py-3.5 md:rounded-xl md:border md:border-ink/10 md:shadow-sm md:hover:bg-[#ffd25d]"
          >
            {isUploadingImage ? (
              <>
                <JaaymaLoader variant="mini-ink" size={32} />
                <span>Téléversement de la photo...</span>
              </>
            ) : isPending ? (
              <>
                <JaaymaLoader variant="mini-ink" size={32} />
                <span>Enregistrement en cours...</span>
              </>
            ) : (
              shop ? "Enregistrer les modifications" : "Créer ma boutique"
            )}
          </button>
        </div>
      </form>
      {shop && !shop.deletedAt && (
        <ShopDeletionCard shopName={shop.name} deletedAt={null} />
      )}
    </div>
  );
}
