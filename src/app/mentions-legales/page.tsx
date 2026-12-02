import type { Metadata } from "next";
import Link from "next/link";
import LegalPageLayout, {
  LegalCallout,
  LegalInfoGrid,
  LegalSection,
} from "@/components/LegalPageLayout";
import { LEGAL_CONFIG, LEGAL_PUBLISHER_FIELDS, hasPendingPublisherFields } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Mentions légales",
  description: "Informations légales relatives à l'éditeur, l'hébergement et le fonctionnement de Jaaymaa.",
};

const HOSTING_FIELDS = [
  { label: "Hébergeur", value: "Cloudflare, Inc.", pending: false },
  { label: "Adresse", value: "101 Townsend St., San Francisco, CA 94107, États-Unis", pending: false },
  { label: "Site web", value: "https://www.cloudflare.com", pending: false },
];

export default function MentionsLegalesPage() {
  const showDevReminder = process.env.NODE_ENV === "development" && hasPendingPublisherFields();

  return (
    <LegalPageLayout
      activePage="mentions"
      title="Mentions légales"
      intro="Informations relatives à l'éditeur de Jaaymaa, à son hébergement et aux règles d'utilisation des boutiques."
    >
      {showDevReminder && (
        <div className="pb-6">
          <LegalCallout>
            <strong>Note locale (dev uniquement) :</strong> renseignez les informations éditeur dans{" "}
            <code className="rounded bg-[#0F1E3D]/10 px-1.5 py-0.5 font-mono text-xs">src/lib/legal.ts</code> ou via{" "}
            <code className="rounded bg-[#0F1E3D]/10 px-1.5 py-0.5 font-mono text-xs">NEXT_PUBLIC_LEGAL_*</code> avant publication.
          </LegalCallout>
        </div>
      )}

      <LegalSection id="editeur" number="01" title="Éditeur du site">
        <LegalInfoGrid items={LEGAL_PUBLISHER_FIELDS} />
        <p className="text-sm text-[#5B6785]">
          Toute demande officielle ou réclamation peut être adressée aux coordonnées de contact ci-dessus.
        </p>
      </LegalSection>

      <LegalSection id="hebergement" number="02" title="Hébergement">
        <LegalInfoGrid items={HOSTING_FIELDS} />
      </LegalSection>

      <LegalSection id="service" number="03" title="Fonctionnement du service & ventes">
        <p>
          <strong>{LEGAL_CONFIG.serviceName}</strong> permet aux commerçants et créateurs de créer une boutique en ligne, publier un
          catalogue et recevoir des commandes.
        </p>
        <p>
          Chaque boutique présente les produits, prix et conditions définis par son vendeur. Lors d&apos;une commande, le contrat de
          vente est conclu directement entre le client et le vendeur concerné, qui reste responsable de la disponibilité des articles,
          du paiement (Wave, Orange Money ou espèces selon la boutique), de la livraison et du service après-vente.
        </p>
        <p>
          Chaque vendeur doit afficher des informations exactes sur son identité, ses coordonnées, les prix en FCFA, les frais de
          livraison et ses conditions de retour ou de réclamation.
        </p>
      </LegalSection>

      <LegalSection id="propriete" number="04" title="Propriété intellectuelle & contenus">
        <p>
          La marque {LEGAL_CONFIG.serviceName}, son logo, le domaine <strong>{LEGAL_CONFIG.domain}</strong> et les éléments de
          l&apos;interface sont protégés par les règles de propriété intellectuelle applicables. Toute reproduction non autorisée est
          interdite.
        </p>
        <p>
          Les vendeurs restent responsables des textes, marques, photographies et vidéos publiés dans leur boutique et doivent disposer
          des droits nécessaires.
        </p>
      </LegalSection>

      <LegalSection id="disponibilite" number="05" title="Disponibilité, liens & signalement">
        <p>
          {LEGAL_CONFIG.serviceName} s&apos;efforce de maintenir le service accessible, sous réserve d&apos;opérations de maintenance ou
          d&apos;incidents techniques. Les boutiques peuvent contenir des liens vers des services tiers (WhatsApp, moyens de paiement,
          réseaux sociaux) qui relèvent de la responsabilité de leurs éditeurs respectifs.
        </p>
        <p>
          Tout contenu illicite ou atteinte à des droits peut être signalé aux coordonnées de l&apos;éditeur en précisant la boutique
          concernée.
        </p>
      </LegalSection>

      <LegalSection id="donnees" number="06" title="Données personnelles">
        <p>
          Le traitement des données personnelles est détaillé dans notre{" "}
          <Link href="/confidentialite" className="font-bold text-[#0E7C66] underline underline-offset-2">
            politique de confidentialité
          </Link>
          , conformément à la législation sénégalaise (Loi n° 2008-12).
        </p>
      </LegalSection>

      <LegalSection id="droit" number="07" title="Droit applicable">
        <p>
          Les présentes mentions légales sont régies par le droit sénégalais. Tout litige relève des juridictions compétentes
          déterminées par la loi.
        </p>
      </LegalSection>
    </LegalPageLayout>
  );
}
