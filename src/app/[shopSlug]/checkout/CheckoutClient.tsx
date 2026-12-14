"use client";

import { useCartStore } from "@/lib/cart-store";
import { formatFcfa } from "@/lib/money";
import { JaaymaLoader } from "@/components/JaaymaLoader";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { createOrder } from "../../actions/checkout";
import { Trash2 } from "lucide-react";
import ConfirmModal from "@/components/ConfirmModal";
import TicketCard from "@/components/TicketCard";
import { trackAnalyticsEvent } from "@/lib/analytics";
import type { DeliveryZone } from "@/types/schema";

/* ─── Divider pointillé ─── */
function DottedDivider() {
  return (
    <div className="my-3" style={{ borderTop: "1.5px dashed rgba(91,103,133,0.5)" }} />
  );
}

const PAYMENT_METHODS = [
  { value: "wave",         label: "Wave" },
  { value: "orange_money", label: "Orange Money" },
  { value: "cash",         label: "Espèces" },
];

function DeliveryZonePicker({
  zones,
  selectedZoneId,
  onChange,
  compact = false,
}: {
  zones: DeliveryZone[];
  selectedZoneId: string;
  onChange: (zoneId: string) => void;
  compact?: boolean;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 block text-xs font-semibold text-[#5B6785]">Zone de livraison *</legend>
      <div className={`grid grid-cols-1 gap-2 ${compact ? "" : "sm:grid-cols-2"}`}>
        {zones.map((zone) => {
          const selected = selectedZoneId === zone.id;
          return (
            <label
              key={zone.id}
              className={`flex min-w-0 cursor-pointer items-start justify-between gap-2 rounded-xl border-[1.5px] px-3 py-2.5 text-xs focus-within:ring-2 focus-within:ring-[#FFC83D] focus-within:ring-offset-1 ${
                selected
                  ? "border-[#0F1E3D] bg-[#FFC83D]/20 shadow-[2px_2px_0_#0F1E3D]"
                  : "border-[#0F1E3D]/35 bg-white"
              }`}
            >
              <span className="flex min-w-0 items-start gap-2">
                <input
                  type="radio"
                  name="deliveryZoneId"
                  value={zone.id}
                  checked={selected}
                  onChange={() => onChange(zone.id)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#0F1E3D]"
                />
                <span className="min-w-0 break-words font-semibold leading-snug text-[#0F1E3D]">{zone.name}</span>
              </span>
              <span className="shrink-0 pt-0.5 text-right font-black text-[#0F1E3D]">
                {zone.fee === 0 ? "Gratuit" : formatFcfa(zone.fee)}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export default function CheckoutPage({
  shopSlug,
  shopRouteBase,
  shop,
}: {
  shopSlug: string;
  shopRouteBase: string;
  shop: { id: string; name: string; deliveryFee: number; deliveryZones: DeliveryZone[] };
}) {
  const router = useRouter();
  const shopHomeHref = shopRouteBase || "/";
  const [mounted, setMounted] = useState(false);
  const { items, shopId, getCartTotal, removeItem, clearCart } = useCartStore();

  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [showClearCartModal, setShowClearCartModal] = useState(false);
  const [error, setError] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("wave");
  const [selectedDeliveryZoneId, setSelectedDeliveryZoneId] = useState(shop.deliveryZones[0]?.id ?? "");
  const [checkoutTracked, setCheckoutTracked] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || items.length > 0 || isSubmitting || isRedirecting) return;

    setIsRedirecting(true);
    router.replace(shopHomeHref);
  }, [isRedirecting, isSubmitting, items.length, mounted, router, shopSlug]);

  useEffect(() => {
    if (!mounted || !items.length || checkoutTracked) return;
    trackAnalyticsEvent("begin_checkout", {
      currency: "XOF",
      value: getCartTotal(),
      items: items.map(({ product, quantity }) => ({
        item_id: product.id,
        item_name: product.name,
        price: product.price,
        quantity,
      })),
    });
    setCheckoutTracked(true);
  }, [checkoutTracked, getCartTotal, items, mounted]);

  useEffect(() => {
    if (!shop.deliveryZones.some((zone) => zone.id === selectedDeliveryZoneId)) {
      setSelectedDeliveryZoneId(shop.deliveryZones[0]?.id ?? "");
    }
  }, [selectedDeliveryZoneId, shop.deliveryZones]);

  if (!mounted) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center" style={{ backgroundColor: "#0A1530" }} aria-busy="true">
        <JaaymaLoader variant="main" size={144} label="Préparation du panier" />
        <p className="font-bricolage text-sm font-black text-white">Préparation de ton panier…</p>
      </div>
    );
  }

  // Revenir à la boutique au lieu d'afficher une page "Panier vide".
  if (items.length === 0 && !isSubmitting) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center" style={{ backgroundColor: "#0A1530" }} aria-busy="true">
        <JaaymaLoader variant="main" size={96} label="Retour à la boutique" />
        <p className="font-bricolage text-sm font-black text-white">Retour à la boutique…</p>
      </div>
    );
  }

  const subtotal = getCartTotal();
  const selectedDeliveryZone = shop.deliveryZones.find((zone) => zone.id === selectedDeliveryZoneId);
  const deliveryFee = shop.deliveryZones.length > 0
    ? selectedDeliveryZone?.fee ?? 0
    : shop.deliveryFee;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!shopId || shopId !== shop.id) {
      setError("Le panier ne correspond pas à cette boutique. Retourne à la boutique et ajoute de nouveau tes articles.");
      return;
    }

    const formData = new FormData(e.currentTarget);
    const customerPhone = phone.trim() || (formData.get("phone") as string)?.trim() || (formData.get("phone_mobile") as string)?.trim() || "";
    const customerName = name.trim() || (formData.get("name") as string)?.trim() || (formData.get("name_mobile") as string)?.trim() || "";
    const customerAddress = address.trim() || (formData.get("address") as string)?.trim() || (formData.get("address_mobile") as string)?.trim() || "";

    if (!customerPhone) {
      setError("Veuillez renseigner votre numéro de téléphone.");
      return;
    }
    if (!customerAddress) {
      setError("Veuillez renseigner votre quartier et point de repère pour la livraison.");
      return;
    }

    setIsSubmitting(true);
    setError("");

    const data = {
      shopId: shopId!,
      deliveryZoneId: selectedDeliveryZoneId || (formData.get("deliveryZoneId") as string) || "",
      customerName: customerName || "Client",
      customerPhone: customerPhone,
      customerAddress: customerAddress,
      note: (formData.get("note") as string) || "",
      paymentMethod: paymentMethod as "wave" | "orange_money" | "cash",
      items: items.map((item) => ({
        productId: item.product.id,
        quantity: item.quantity,
        options: item.optionsString || null,
        selectedOptions: item.selectedOptions || null,
      })),
      honeypot: (formData.get("website") as string) || "",
    };

    const res = await createOrder(data);
    if (res.error) {
      setError(res.error);
      setIsSubmitting(false);
    } else if (res.success && res.publicToken) {
      trackAnalyticsEvent("purchase", {
        transaction_id: res.publicToken,
        currency: "XOF",
        value: subtotal + deliveryFee,
        items: items.map(({ product, quantity }) => ({
          item_id: product.id,
          item_name: product.name,
          price: product.price,
          quantity,
        })),
      });
      // Naviguer d'abord, puis vider le panier pour éviter le flash "Panier vide"
      setIsRedirecting(true);
      router.push(`${shopRouteBase}/commande/${res.publicToken}`);
      clearCart();
    }
  }

  return (
    <div className="relative isolate min-h-screen overflow-hidden bg-[#0F1E3D] pb-10 md:pb-16 selection:bg-[#FFC83D] selection:text-[#0F1E3D]">
      {/* ─── HEADER ─── */}
      <div className="relative z-10 mx-auto max-w-xl px-5 pt-[calc(1.5rem+env(safe-area-inset-top))] md:max-w-6xl md:px-8 md:pt-10">
        {/* Retour */}
        <Link href={shopHomeHref} className="mb-4 inline-flex items-center gap-2 text-xs sm:text-sm font-bold uppercase tracking-wider text-[#9AA6C6] transition-colors hover:text-white">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
          Retour à {shop.name}
        </Link>
      </div>

      <form onSubmit={handleSubmit} className="relative z-10 mx-auto max-w-xl px-4 sm:px-5 md:max-w-6xl md:px-8">
        {/* Honeypot */}
        <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

        {/* ═════════════════════════════════════════════════════════════════
            VUE MOBILE ULTRA-FIDÈLE (Écran 05 Maquette : Ticket Unique Reçu)
            ═════════════════════════════════════════════════════════════════ */}
        <div className="lg:hidden mx-auto max-w-[344px] min-[390px]:max-w-[380px] sm:max-w-[420px]">
          <div className="mb-4 text-left">
            <h1 className="font-bricolage font-black text-white text-[31px] min-[360px]:text-[34px] leading-[1.05] tracking-tight">
              Ta commande
            </h1>
            <p className="mt-1 text-[13.5px] font-medium text-[#9AA6C6]">
              Vérifie tout avant de confirmer.
            </p>
          </div>

          {/* Ticket Reçu Unique Écran 05 */}
          <TicketCard
            className="w-full"
            roundedTop="rounded-t-[22px]"
            teethHeight={14}
            shadowOffset={5}
            bg="#FFFBF2"
            borderColor="#0F1E3D"
          >
            <div className="px-4 min-[360px]:px-5 pt-4 pb-2">
              {/* En-tête ticket : Logo Jaayma + Nom boutique + Réf */}
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-md flex items-center justify-center bg-[#FFC83D] border border-[#0F1E3D]">
                    <span className="font-bricolage font-black text-[11px] text-[#0F1E3D]">j</span>
                  </div>
                  <span className="font-bricolage font-black text-[#0F1E3D] text-[15px] sm:text-base">
                    {shop.name}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[12.5px] font-semibold text-[#5B6785]">
                    JY-{shopSlug.slice(0, 4).toUpperCase()}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowClearCartModal(true)}
                    className="text-[11px] font-bold text-[#C8265A] underline underline-offset-2 ml-1"
                  >
                    Vider
                  </button>
                </div>
              </div>

              <DottedDivider />

              {/* Liste des articles */}
              <div className="space-y-2.5 py-1">
                {items.map((item) => {
                  const itemKey = `${item.product.id}-${item.optionsString || ""}`;
                  return (
                    <div key={itemKey} className="flex items-start justify-between gap-2.5 text-sm">
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-[#0F1E3D] text-[14px] min-[360px]:text-[15px] leading-snug">
                          {item.product.name}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5 text-[12px] text-[#5B6785]">
                          {item.optionsString && (
                            <span className="font-semibold text-[#0E7C66]">{item.optionsString}</span>
                          )}
                          <span>x{item.quantity}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-bricolage font-black text-[#0F1E3D] text-[14px] min-[360px]:text-[15px]">
                          {formatFcfa(item.product.price * item.quantity)}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeItem(item.product.id, item.optionsString)}
                          aria-label={`Retirer ${item.product.name}`}
                          className="w-5 h-5 rounded-full flex items-center justify-center text-[#C8265A] hover:bg-[#C8265A]/10 transition-colors"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <DottedDivider />

              {/* Frais de livraison */}
              <div className="py-0.5 space-y-1.5">
                <div className="flex justify-between items-center text-[13.5px] font-medium text-[#5B6785]">
                  <span>Livraison</span>
                  <span className="font-semibold">
                    {shop.deliveryZones.length > 0 && !selectedDeliveryZone
                      ? "Choisis une zone"
                      : deliveryFee === 0
                      ? "Gratuite"
                      : formatFcfa(deliveryFee)}
                  </span>
                </div>
                {shop.deliveryZones.length > 0 && (
                  <DeliveryZonePicker
                    zones={shop.deliveryZones}
                    selectedZoneId={selectedDeliveryZoneId}
                    onChange={setSelectedDeliveryZoneId}
                    compact
                  />
                )}
              </div>

              <DottedDivider />

              {/* Total commande */}
              <div className="flex items-center justify-between py-1">
                <span className="font-bricolage font-bold text-base text-[#0F1E3D]">Total</span>
                <span className="font-bricolage font-black text-[#0F1E3D] text-[26px] min-[360px]:text-[29px] tracking-tight">
                  {formatFcfa(subtotal + deliveryFee)}
                </span>
              </div>

              <DottedDivider />

              {/* Coordonnées intégrées dans le ticket (Écran 05) */}
              <div className="space-y-3 py-1">
                <div>
                  <label className="block text-[12px] font-semibold text-[#5B6785] mb-1">
                    Téléphone
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#0F1E3D]">
                      +221
                    </span>
                    <input
                      name="phone_mobile"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="77 123 45 67"
                      className="w-full pl-12 pr-3 py-2 rounded-xl text-sm font-semibold outline-none border-[1.5px] border-[#0F1E3D] bg-white text-[#0F1E3D] shadow-[2px_2px_0_#0F1E3D]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-[#5B6785] mb-1">
                    Nom complet
                  </label>
                  <input
                    name="name_mobile"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Prénom Nom"
                    className="w-full px-3 py-2 rounded-xl text-sm font-semibold outline-none border-[1.5px] border-[#0F1E3D] bg-white text-[#0F1E3D] shadow-[2px_2px_0_#0F1E3D]"
                  />
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-[#5B6785] mb-1">
                    Quartier et point de repère
                  </label>
                  <textarea
                    name="address_mobile"
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Sacré-Cœur 3, près de la pharmacie…"
                    className="w-full px-3 py-2 rounded-xl text-sm font-semibold outline-none border-[1.5px] border-[#0F1E3D] bg-white text-[#0F1E3D] shadow-[2px_2px_0_#0F1E3D] resize-none"
                  />
                </div>
              </div>

              <DottedDivider />

              {/* Mode de paiement sous forme de pilules (Écran 05) */}
              <div className="py-1">
                <label className="block text-[12px] font-semibold text-[#5B6785] mb-1.5">
                  Paiement
                </label>
                <div className="grid grid-cols-[1fr_1.3fr_1fr] gap-2">
                  {PAYMENT_METHODS.map((pm) => {
                    const selected = paymentMethod === pm.value;
                    return (
                      <button
                        key={pm.value}
                        type="button"
                        onClick={() => setPaymentMethod(pm.value)}
                        className={`min-h-9 min-w-0 whitespace-nowrap rounded-full border-[2px] border-[#0F1E3D] px-1 py-1.5 text-center text-[11px] font-bold transition-all ${
                          selected
                            ? "bg-[#FFC83D] text-[#0F1E3D] shadow-[2px_2px_0_#0F1E3D]"
                            : "bg-transparent text-[#0F1E3D] opacity-80 hover:opacity-100"
                        }`}
                      >
                        {pm.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </TicketCard>

          {/* Erreur éventuelle mobile */}
          {error && (
            <div className="mt-4 p-3 rounded-xl border-2 border-[#C8265A] bg-[#C8265A]/20 text-[#FF85A5] text-xs font-semibold text-center">
              {error}
            </div>
          )}

          {/* Bouton Confirmer la commande (Écran 05) */}
          <div className="mt-6 mb-8 text-center">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-4 rounded-full font-bricolage font-black text-base text-[#0F1E3D] bg-[#FFC83D] border-[2.5px] border-[#0F1E3D] shadow-[4px_4px_0_#0F1E3D] hover:-translate-y-0.5 active:translate-y-0 transition-all flex items-center justify-center gap-2 disabled:opacity-75"
            >
              {isSubmitting ? (
                <>
                  <JaaymaLoader variant="mini-ink" size={24} />
                  <span>Envoi de la commande…</span>
                </>
              ) : (
                "Confirmer la commande"
              )}
            </button>
            <p className="text-center text-xs text-[#9AA6C6] mt-2.5 font-medium">
              {shop.name} recevra ta commande sur WhatsApp.
            </p>
            <p className="mt-2 text-center text-xs leading-5 text-[#5B6785]">
              Tes informations servent au traitement de cette commande. <Link href="/confidentialite" className="font-bold underline underline-offset-2">Voir la politique de confidentialité</Link>.
            </p>
          </div>
        </div>

        {/* ═════════════════════════════════════════════════════════════════
            VUE DESKTOP (Split 2 colonnes : Reçu gauche + Carte Formulaire droite)
            ═════════════════════════════════════════════════════════════════ */}
        <div className="hidden lg:grid lg:grid-cols-[1.05fr_0.95fr] lg:items-start lg:gap-12">
          {/* Colonne gauche : Récapitulatif Articles */}
          <div className="mb-6 lg:mb-0">
            <h1 className="mb-1 font-bricolage font-black text-white text-[clamp(2.2rem,6vw,3.25rem)] leading-tight tracking-tight">
              Ta commande
            </h1>
            <p className="mb-6 text-base text-[#9AA6C6]">Vérifie tout avant de confirmer.</p>

            <TicketCard
              className="w-full"
              roundedTop="rounded-t-[24px]"
              teethHeight={14}
              shadowOffset={5}
              bg="#FFFBF2"
              borderColor="#0F1E3D"
            >
              <div className="px-6 py-5">
                {/* Entête ticket boutique */}
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-[#FFC83D] border border-[#0F1E3D]">
                      <span className="font-bricolage font-black text-xs text-[#0F1E3D]">j</span>
                    </div>
                    <span className="font-bricolage font-black text-ink text-base">
                      {shop.name}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowClearCartModal(true)}
                    className="text-xs font-bold underline underline-offset-2 hover:opacity-80 transition-opacity"
                    style={{ color: "#C8265A" }}
                  >
                    Vider le panier
                  </button>
                </div>

                <DottedDivider />

                {/* Articles listés */}
                <div className="space-y-3 py-1">
                  {items.map((item) => {
                    const itemKey = `${item.product.id}-${item.optionsString || ""}`;
                    return (
                      <div key={itemKey} className="flex items-start justify-between gap-3 text-sm">
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-ink leading-snug">{item.product.name}</p>
                          {item.optionsString && (
                            <p className="text-xs font-semibold text-[#0E7C66] mt-0.5">{item.optionsString}</p>
                          )}
                          <p className="text-xs text-[#5B6785] mt-0.5">x{item.quantity}</p>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          <p className="font-bricolage font-black text-ink text-base">
                            {formatFcfa(item.product.price * item.quantity)}
                          </p>
                          <button
                            type="button"
                            onClick={() => removeItem(item.product.id, item.optionsString)}
                            aria-label={`Retirer ${item.product.name} du panier`}
                            className="w-8 h-8 rounded-full flex items-center justify-center text-[#C8265A] hover:bg-[#C8265A]/10 transition-colors"
                          >
                            <Trash2 size={15} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <DottedDivider />

                {/* Livraison */}
                <div className="flex justify-between items-center py-1 text-sm font-semibold text-[#5B6785]">
                  <span>
                    {selectedDeliveryZone ? `Livraison · ${selectedDeliveryZone.name}` : "Livraison"}
                  </span>
                  <span>
                    {shop.deliveryZones.length > 0 && !selectedDeliveryZone ? "Choisis une zone" : deliveryFee === 0 ? "Gratuite" : formatFcfa(deliveryFee)}
                  </span>
                </div>

                <DottedDivider />

                {/* Total */}
                <div className="flex items-center justify-between pt-1">
                  <span className="font-bricolage font-black text-lg text-ink">Total</span>
                  <span className="font-bricolage font-black text-ink text-3xl tracking-tight">
                    {formatFcfa(subtotal + deliveryFee)}
                  </span>
                </div>
              </div>
            </TicketCard>

            <p className="mt-4 text-xs font-bold text-[#9AA6C6] flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#0E7C66]" />
              Paiement sécurisé par Wave ou Orange Money
            </p>
          </div>

          {/* Colonne droite : Card Formulaire de livraison & Paiement */}
          <TicketCard
            className="w-full"
            roundedTop="rounded-t-[24px]"
            teethHeight={14}
            shadowOffset={5}
            bg="#FFFBF2"
            borderColor="#0F1E3D"
          >
            <div className="px-6 py-5 text-[#0F1E3D]">
              <h2 className="font-bricolage font-black text-xl sm:text-2xl mb-6">
                Coordonnées de livraison
              </h2>

              <div className="space-y-4">
                {shop.deliveryZones.length > 0 && (
                  <DeliveryZonePicker
                    zones={shop.deliveryZones}
                    selectedZoneId={selectedDeliveryZoneId}
                    onChange={setSelectedDeliveryZoneId}
                  />
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#5B6785] mb-1.5">
                    Numéro de téléphone *
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-[#0F1E3D]">
                      +221
                    </span>
                    <input
                      name="phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="77 123 45 67"
                      className="w-full pl-16 pr-4 py-3.5 rounded-xl text-base font-semibold outline-none border-[1.5px] border-[#0F1E3D] bg-white text-[#0F1E3D] shadow-[2px_2px_0_#0F1E3D] focus:border-[#FFC83D]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5B6785] mb-1.5">
                    Nom complet *
                  </label>
                  <input
                    name="name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Prénom Nom"
                    className="w-full px-4 py-3.5 rounded-xl text-base font-semibold outline-none border-[1.5px] border-[#0F1E3D] bg-white text-[#0F1E3D] shadow-[2px_2px_0_#0F1E3D] focus:border-[#FFC83D]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5B6785] mb-1.5">
                    Quartier et point de repère *
                  </label>
                  <textarea
                    name="address"
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Sacré-Cœur 3, près de la pharmacie…"
                    className="w-full px-4 py-3.5 rounded-xl text-base font-semibold outline-none border-[1.5px] border-[#0F1E3D] bg-white text-[#0F1E3D] shadow-[2px_2px_0_#0F1E3D] focus:border-[#FFC83D] resize-none"
                  />
                </div>

                {/* Mode de paiement */}
                <div className="pt-2">
                  <label className="block text-xs font-semibold text-[#5B6785] mb-2">
                    Paiement
                  </label>
                  <div className="grid grid-cols-[1fr_1.3fr_1fr] gap-2.5">
                    {PAYMENT_METHODS.map((pm) => {
                      const selected = paymentMethod === pm.value;
                      return (
                        <button
                          key={pm.value}
                          type="button"
                          onClick={() => setPaymentMethod(pm.value)}
                          className={`min-h-11 min-w-0 whitespace-nowrap rounded-full border-[2px] border-[#0F1E3D] px-1.5 py-3 text-[11px] font-bold text-center transition-all sm:px-2 sm:text-sm ${
                            selected
                              ? "bg-[#FFC83D] text-[#0F1E3D] shadow-[2px_2px_0_#0F1E3D]"
                              : "bg-transparent text-[#0F1E3D] opacity-80 hover:opacity-100"
                          }`}
                        >
                          {pm.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Erreur éventuelle desktop */}
                {error && (
                  <div className="p-3.5 rounded-xl border-2 border-[#C8265A] bg-[#C8265A]/10 text-[#C8265A] text-sm font-semibold">
                    {error}
                  </div>
                )}

                {/* Bouton de confirmation desktop */}
                <div className="pt-4">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full px-6 py-4 rounded-full font-bricolage font-black text-lg text-[#0F1E3D] bg-[#FFC83D] border-[2.5px] border-[#0F1E3D] shadow-[4px_4px_0_#0F1E3D] hover:-translate-y-0.5 active:translate-y-0 transition-all flex items-center justify-center gap-2 disabled:opacity-75"
                  >
                    {isSubmitting ? (
                      <>
                        <JaaymaLoader variant="mini-ink" size={32} label="Envoi de la commande" />
                        <span>Envoi de la commande…</span>
                      </>
                    ) : (
                      "Confirmer la commande"
                    )}
                  </button>
                  <p className="text-center text-xs text-[#5B6785] mt-3 font-medium">
                    {shop.name} recevra ta commande sur WhatsApp.
                  </p>
                  <p className="mt-2 text-center text-xs leading-5 text-[#5B6785]">
                    Tes informations servent au traitement de cette commande. <Link href="/confidentialite" className="font-bold underline underline-offset-2">Voir la politique de confidentialité</Link>.
                  </p>
                </div>
              </div>
            </div>
          </TicketCard>
        </div>
      </form>

      <ConfirmModal
        isOpen={showClearCartModal}
        onClose={() => setShowClearCartModal(false)}
        onConfirm={() => {
          setIsRedirecting(true);
          setShowClearCartModal(false);
          clearCart();
          router.replace(shopHomeHref);
        }}
        title="Vider votre panier ?"
        description="Tous les articles actuellement sélectionnés seront retirés de votre commande."
        confirmLabel="Oui, vider le panier"
        cancelLabel="Garder mes articles"
        variant="danger"
        icon="trash"
      />
    </div>
  );
}
