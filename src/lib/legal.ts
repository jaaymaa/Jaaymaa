export interface LegalPublisherField {
  label: string;
  value: string;
  pending: boolean;
}

function readEnvField(value: string | undefined, fallback: string): { value: string; pending: boolean } {
  const trimmed = value?.trim();
  if (trimmed) {
    return { value: trimmed, pending: false };
  }
  return { value: fallback, pending: true };
}

/**
 * Informations légales de l'éditeur affichées sur /mentions-legales et /confidentialite.
 * Renseigner ces valeurs via les variables d'environnement NEXT_PUBLIC_LEGAL_*
 * ou directement ici avant la mise en ligne définitive.
 */
export const LEGAL_CONFIG = {
  serviceName: "Jaaymaa",
  domain: "jaaymaa.com",
  siteUrl: "https://jaaymaa.com",
  lastUpdated: "1 décembre 2026",
  territory: "République du Sénégal",
  legalEntityName: readEnvField(process.env.NEXT_PUBLIC_LEGAL_ENTITY_NAME, "À renseigner (nom ou raison sociale)"),
  legalForm: readEnvField(process.env.NEXT_PUBLIC_LEGAL_FORM, "À renseigner (ex. EI, SARL, SAS)"),
  publicationDirector: readEnvField(process.env.NEXT_PUBLIC_LEGAL_DIRECTOR, "À renseigner"),
  address: readEnvField(process.env.NEXT_PUBLIC_LEGAL_ADDRESS, "À renseigner (adresse professionnelle au Sénégal)"),
  email: readEnvField(process.env.NEXT_PUBLIC_LEGAL_EMAIL, "À renseigner (e-mail professionnel)"),
  phone: readEnvField(process.env.NEXT_PUBLIC_LEGAL_PHONE, "À renseigner (numéro professionnel)"),
  rccm: readEnvField(process.env.NEXT_PUBLIC_LEGAL_RCCM, "À renseigner si assujetti"),
  ninea: readEnvField(process.env.NEXT_PUBLIC_LEGAL_NINEA, "À renseigner si assujetti"),
} as const;

export const LEGAL_PUBLISHER_FIELDS: LegalPublisherField[] = [
  { label: "Service & domaine", value: `${LEGAL_CONFIG.serviceName} (${LEGAL_CONFIG.domain})`, pending: false },
  { label: "Éditeur / Raison sociale", ...LEGAL_CONFIG.legalEntityName },
  { label: "Forme juridique", ...LEGAL_CONFIG.legalForm },
  { label: "Directeur de publication", ...LEGAL_CONFIG.publicationDirector },
  { label: "Adresse professionnelle", ...LEGAL_CONFIG.address },
  { label: "E-mail de contact", ...LEGAL_CONFIG.email },
  { label: "Téléphone", ...LEGAL_CONFIG.phone },
  { label: "RCCM / NINEA", value: `${LEGAL_CONFIG.rccm.value} · ${LEGAL_CONFIG.ninea.value}`, pending: LEGAL_CONFIG.rccm.pending && LEGAL_CONFIG.ninea.pending },
];

export function hasPendingPublisherFields(): boolean {
  return (
    LEGAL_CONFIG.legalEntityName.pending ||
    LEGAL_CONFIG.address.pending ||
    LEGAL_CONFIG.email.pending ||
    LEGAL_CONFIG.phone.pending
  );
}
