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
import { trackAnalyticsEvent } from "@/lib/analytics";
import type { DeliveryZone } from "@/types/schema";

/* ─── Ticket shape (haut du reçu sur mobile, carte propre sur desktop) ─── */
function TicketShape({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative md:overflow-hidden md:rounded-2xl md:border md:border-[#0F1E3D] md:bg-[#FFFBF2] md:shadow-[5px_5px_0_#0F1E3D]">
      {/* Dents de scie en haut (inversées) */}
      <svg
        viewBox="0 0 344 18"
        preserveAspectRatio="none"
        className="md:hidden"
        style={{ width: "100%", height: 18, display: "block" }}
      >
        <path
          d="M0 18H344V0L334.6 9L325.1 0L315.7 9L306.3 0L296.9 9L287.4 0L278.0 9L268.6 0L259.1 9L249.7 0L240.3 9L230.9 0L221.4 9L212.0 0L202.6 9L193.1 0L183.7 9L174.3 0L164.9 9L155.4 0L146.0 9L136.6 0L127.1 9L117.7 0L108.3 9L98.9 0L89.4 9L80.0 0L70.6 9L61.1 0L51.7 9L42.3 0L32.9 9L23.4 0L14.0 9L4.6 0L0 9Z"
          fill="#FFFBF2"
          stroke="#0F1E3D"
          strokeWidth="2"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="bg-[#FFFBF2] md:bg-[#FFFBF2] md:p-2">{children}</div>
      {/* Dents de scie en bas */}
      <svg
        viewBox="0 0 344 18"
        preserveAspectRatio="none"
        className="md:hidden"
        style={{ width: "100%", height: 18, display: "block" }}
      >
        <path
          d="M0 0H344V18L334.6 9L325.1 18L315.7 9L306.3 18L296.9 9L287.4 18L278.0 9L268.6 18L259.1 9L249.7 18L240.3 9L230.9 18L221.4 9L212.0 18L202.6 9L193.1 18L183.7 9L174.3 18L164.9 9L155.4 18L146.0 9L136.6 18L127.1 9L117.7 18L108.3 9L98.9 18L89.4 9L80.0 18L70.6 9L61.1 18L51.7 9L42.3 18L32.9 9L23.4 18L14.0 9L4.6 18L0 9Z"
          fill="#FFFBF2"
          stroke="#0F1E3D"
          strokeWidth="2"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}

/* ─── Divider pointillé ─── */
function DottedDivider() {
  return (
    <div className="my-3" style={{ borderTop: "1.5px dashed rgba(91,103,133,0.4)" }} />
  );
}

const PAYMENT_METHODS = [
  { value: "wave",         label: "Wave" },
  { value: "orange_money", label: "Orange Money" },
  { value: "cash",         label: "Espèces" },
];

export default function CheckoutPage({
  shopSlug,
  shop,
}: {
  shopSlug: string;
  shop: { id: string; name: string; deliveryFee: number; deliveryZones: DeliveryZone[] };
}) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const { items, shopId, getCartTotal, removeItem, clearCart } = useCartStore();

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

  // Ne pas afficher l'écran vide si on est en train de rediriger vers la confirmation
  if (items.length === 0 && !isSubmitting && !isRedirecting) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center" style={{ backgroundColor: "#0A1530" }}>
        <p className="font-bricolage font-black text-white text-2xl mb-3">Panier vide</p>
        <Link href={`/${shopSlug}`} className="px-6 py-3 rounded-full font-bold text-sm border-[2px] border-sun" style={{ backgroundColor: "#FFC83D", color: "#0F1E3D" }}>
          Retour à la boutique
        </Link>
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
    setIsSubmitting(true);
    setError("");

    const formData = new FormData(e.currentTarget);
    const data = {
      shopId: shopId!,
      deliveryZoneId: (formData.get("deliveryZoneId") as string) || "",
      customerName: formData.get("name") as string,
      customerPhone: formData.get("phone") as string,
      customerAddress: formData.get("address") as string,
      note: formData.get("note") as string,
      paymentMethod: paymentMethod as "wave" | "orange_money" | "cash",
      items: items.map((item) => ({
        productId: item.product.id,
        quantity: item.quantity,
        options: item.optionsString || null,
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
      router.push(`/${shopSlug}/commande/${res.publicToken}`);
      clearCart();
    }
  }

  return (
    <div className="relative isolate min-h-screen overflow-hidden bg-[#0F1E3D] pb-10 md:pb-16 selection:bg-[#FFC83D] selection:text-[#0F1E3D]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 circle-grid-light opacity-10" />
      
      {/* ─── HEADER ─── */}
      <div className="relative z-10 mx-auto max-w-xl px-5 pt-6 md:max-w-6xl md:px-8 md:pt-10">
        {/* Retour */}
        <Link href={`/${shopSlug}`} className="mb-4 inline-flex items-center gap-2 text-xs sm:text-sm font-bold uppercase tracking-wider text-[#9AA6C6] transition-colors hover:text-white">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
          Retour à {shop.name}
        </Link>
      </div>

      <form onSubmit={handleSubmit} className="relative z-10 mx-auto max-w-xl px-4 sm:px-5 md:max-w-6xl md:px-8 lg:grid lg:grid-cols-[1.05fr_0.95fr] lg:items-start lg:gap-12">
        {/* Honeypot */}
        <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

        {/* ─── COLONNE GAUCHE (Ta commande + Récapitulatif Articles) ─── */}
        <div className="mb-6 lg:mb-0">
          <h1 className="mb-1 font-bricolage font-black text-white text-[clamp(2.2rem,6vw,3.25rem)] leading-tight tracking-tight">
            Ta commande
          </h1>
          <p className="mb-6 text-base text-[#9AA6C6]">Vérifie tout avant de confirmer.</p>

          <TicketShape>
            <div className="px-5 sm:px-6 py-5">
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
                        <p className="font-bricolage font-black text-ink text-sm sm:text-base">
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
                <span className="font-bricolage font-black text-ink text-2xl sm:text-3xl tracking-tight">
                  {formatFcfa(subtotal + deliveryFee)}
                </span>
              </div>
            </div>
          </TicketShape>

          <p className="mt-4 text-xs font-bold text-[#9AA6C6] flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#0E7C66]" />
            Paiement sécurisé par Wave ou Orange Money
          </p>
        </div>

        {/* ─── COLONNE DROITE (Card Formulaire de livraison & Paiement) ─── */}
        <div className="rounded-[28px] border-2 border-[#25365F] bg-[#101B3D] p-6 sm:p-8 text-white shadow-xl">
          <h2 className="font-bricolage font-black text-xl sm:text-2xl text-white mb-6">
            Coordonnées de livraison
          </h2>

          <div className="space-y-4">
            {shop.deliveryZones.length > 0 && (
              <div>
                <label htmlFor="deliveryZoneId" className="block text-xs font-bold uppercase tracking-wider text-[#9AA6C6] mb-1.5">
                  Zone de livraison *
                </label>
                <select
                  required
                  id="deliveryZoneId"
                  name="deliveryZoneId"
                  value={selectedDeliveryZoneId}
                  onChange={(event) => setSelectedDeliveryZoneId(event.target.value)}
                  className="w-full rounded-2xl border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] px-4 py-3.5 text-sm sm:text-base font-bold text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D] outline-none focus:border-[#FFC83D]"
                >
                  {shop.deliveryZones.map((zone) => (
                    <option key={zone.id} value={zone.id}>{zone.name} · {zone.fee === 0 ? "Gratuit" : formatFcfa(zone.fee)}</option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#9AA6C6] mb-1.5">
                Numéro de téléphone *
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-[#0F1E3D]">
                  +221
                </span>
                <input
                  required
                  name="phone"
                  type="tel"
                  placeholder="77 123 45 67"
                  className="w-full pl-16 pr-4 py-3.5 rounded-2xl text-base font-semibold outline-none border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D] focus:border-[#FFC83D]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#9AA6C6] mb-1.5">
                Nom complet *
              </label>
              <input
                required
                name="name"
                type="text"
                placeholder="Prénom Nom"
                className="w-full px-4 py-3.5 rounded-2xl text-base font-semibold outline-none border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D] focus:border-[#FFC83D]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#9AA6C6] mb-1.5">
                Quartier et point de repère *
              </label>
              <textarea
                required
                name="address"
                rows={2}
                placeholder="Sacré-Cœur 3, près de la pharmacie…"
                className="w-full px-4 py-3.5 rounded-2xl text-base font-semibold outline-none border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D] focus:border-[#FFC83D] resize-none"
              />
            </div>

            {/* Mode de paiement */}
            <div className="pt-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#9AA6C6] mb-2">
                Paiement
              </label>
              <div className="grid grid-cols-3 gap-2.5">
                {PAYMENT_METHODS.map((pm) => {
                  const selected = paymentMethod === pm.value;
                  return (
                    <button
                      key={pm.value}
                      type="button"
                      onClick={() => setPaymentMethod(pm.value)}
                      className={`py-3 px-2 rounded-full text-xs sm:text-sm font-black border-[2.5px] border-[#0F1E3D] transition-all text-center ${
                        selected
                          ? "bg-[#FFC83D] text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D]"
                          : "bg-[#FFFBF2] text-[#0F1E3D] shadow-[2px_2px_0_#0F1E3D] opacity-90 hover:opacity-100"
                      }`}
                    >
                      {pm.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Erreur éventuelle */}
            {error && (
              <div className="p-3.5 rounded-xl border-2 border-[#C8265A] bg-[#C8265A]/20 text-[#FF85A5] text-sm font-semibold">
                {error}
              </div>
            )}

            {/* Bouton de confirmation */}
            <div className="pt-4">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-4.5 px-6 rounded-full font-bricolage font-black text-lg sm:text-xl text-[#0F1E3D] bg-[#FFC83D] border-[2.5px] border-[#0F1E3D] shadow-[4px_4px_0_#FFC83D] hover:shadow-[2px_2px_0_#FFC83D] hover:translate-x-0.5 hover:translate-y-0.5 active:translate-x-1 active:translate-y-1 transition-all flex items-center justify-center gap-2 disabled:opacity-75"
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
              <p className="text-center text-xs text-[#9AA6C6] mt-3 font-medium">
                {shop.name} recevra ta commande sur WhatsApp.
              </p>
            </div>
          </div>
        </div>
      </form>

      <ConfirmModal
        isOpen={showClearCartModal}
        onClose={() => setShowClearCartModal(false)}
        onConfirm={() => {
          clearCart();
          setShowClearCartModal(false);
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
