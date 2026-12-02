import type { Metadata } from "next";
import Link from "next/link";
import LegalPageLayout, { LegalSection } from "@/components/LegalPageLayout";
import { LEGAL_CONFIG } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Politique de confidentialité",
  description: "Comment Jaaymaa utilise et protège les données personnelles des vendeurs et des clients.",
};

export default function ConfidentialitePage() {
  return (
    <LegalPageLayout
      activePage="confidentialite"
      title="Politique de confidentialité"
      intro="Explication claire des données utilisées lorsque vous naviguez sur Jaaymaa, créez une boutique ou passez commande."
    >
      <LegalSection id="responsable" number="01" title="Responsable du traitement">
        <p>
          Le responsable du traitement pour la plateforme est l&apos;éditeur de <strong>{LEGAL_CONFIG.serviceName}</strong>, dont les
          coordonnées figurent dans les{" "}
          <Link href="/mentions-legales" className="font-bold text-[#0E7C66] underline underline-offset-2">
            mentions légales
          </Link>
          . Pour les commandes reçues dans sa boutique, chaque vendeur traite également les données nécessaires à la préparation et à la
          livraison.
        </p>
      </LegalSection>

      <LegalSection id="donnees" number="02" title="Données collectées">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Compte vendeur :</strong> nom, numéro de téléphone, mot de passe protégé et informations de connexion.
          </li>
          <li>
            <strong>Boutique & catalogue :</strong> nom, description, zone, coordonnées (dont WhatsApp), moyens de paiement affichés,
            produits, prix et médias.
          </li>
          <li>
            <strong>Commande :</strong> nom, téléphone, adresse et zone de livraison, note éventuelle, articles choisis, montant, mode et
            statut de paiement.
          </li>
          <li>
            <strong>Navigation & notifications :</strong> mesures d&apos;audience publiques et données techniques nécessaires à l&apos;envoi
            des notifications navigateur si activées par le vendeur.
          </li>
        </ul>
        <p>
          Le formulaire de commande ne demande aucun numéro de carte bancaire.
        </p>
      </LegalSection>

      <LegalSection id="finalites" number="03" title="Finalités">
        <ul className="list-disc space-y-2 pl-5">
          <li>Créer et sécuriser les comptes vendeurs et leurs boutiques ;</li>
          <li>transmettre les commandes aux vendeurs et permettre leur suivi ;</li>
          <li>assurer la sécurité, la prévention des abus et le fonctionnement du service ;</li>
          <li>gérer les abonnements vendeurs et mesurer l&apos;audience des pages publiques.</li>
        </ul>
      </LegalSection>

      <LegalSection id="partage" number="04" title="Partage des données">
        <p>
          Les données d&apos;une commande sont transmises au vendeur de la boutique choisie afin qu&apos;il puisse la traiter.
          {LEGAL_CONFIG.serviceName} s&apos;appuie également sur son hébergeur (Cloudflare) et, lorsqu&apos;ils sont activés, sur des
          outils de mesure d&apos;audience (Google Analytics) ou des pixels configurés par le vendeur sur sa boutique (Meta, TikTok).
        </p>
      </LegalSection>

      <LegalSection id="cookies" number="05" title="Cookies & stockage local">
        <ul className="list-disc space-y-2 pl-5">
          <li>Un cookie technique de session sécurisé maintient la connexion vendeur (durée maximale de 30 jours).</li>
          <li>Un cookie technique limite le comptage répété des visites sur une boutique (24 heures).</li>
          <li>Le panier est conservé dans le stockage local du navigateur pour retrouver vos articles.</li>
        </ul>
        <p>Vous pouvez effacer ou bloquer les cookies depuis les réglages de votre navigateur.</p>
      </LegalSection>

      <LegalSection id="conservation" number="06" title="Durée de conservation & transferts">
        <p>
          Les données de compte sont conservées pendant la durée d&apos;utilisation du compte, et les données de commande le temps
          nécessaire au suivi, à la sécurité et aux obligations légales. Certains prestataires techniques peuvent opérer en dehors du
          Sénégal dans le respect du cadre prévu par la législation applicable et la CDP.
        </p>
      </LegalSection>

      <LegalSection id="droits" number="07" title="Vos droits">
        <p>
          Conformément à la loi sénégalaise n° 2008-12, vous pouvez demander l&apos;accès, la rectification ou la suppression de vos
          données en contactant l&apos;éditeur via les{" "}
          <Link href="/mentions-legales" className="font-bold text-[#0E7C66] underline underline-offset-2">
            mentions légales
          </Link>{" "}
          (ou directement le vendeur pour une commande). Vous pouvez également saisir la{" "}
          <a
            className="font-bold text-[#0E7C66] underline underline-offset-2"
            href="https://www.cdp.sn/plainte"
            target="_blank"
            rel="noreferrer"
          >
            Commission de Protection des Données Personnelles (CDP)
          </a>
          .
        </p>
      </LegalSection>
    </LegalPageLayout>
  );
}
