import { JaaymaLoader } from "@/components/JaaymaLoader";

export default function ProductDetailLoading() {
  return (
    <main
      className="flex min-h-screen flex-col items-center justify-center bg-[#FFFBF2] p-6"
      aria-busy="true"
      aria-label="Chargement du produit"
    >
      <JaaymaLoader variant="main" size={144} />
    </main>
  );
}
