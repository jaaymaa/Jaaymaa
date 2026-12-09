import { describe, expect, it } from "vitest";
import {
  DEFAULT_PRODUCT_IMAGE_KEY,
  getProductOptionValueImageUrl,
  getProductStartingPrice,
  formatProductSelections,
  getProductVariantPrice,
  getSelectedProductImageKey,
  parseProductOptionsJson,
  resolveProductColorSwatch,
  validateAndSerializeProductOptions,
  validateProductSelections,
} from "@/lib/product-variants";

describe("product variants", () => {
  const optionsJson = JSON.stringify([
    {
      name: "Stockage",
      values: ["256 Go", "512 Go"],
      priceByValue: { "256 Go": 450000, "512 Go": 575000 },
    },
    {
      name: "Couleur",
      values: ["Gris", "Orange"],
      imageByValue: { Gris: "products/iphone-gris.webp", Orange: "products/iphone-orange.webp" },
    },
  ]);

  it("keeps variant prices and color photo links after server validation", () => {
    const result = validateAndSerializeProductOptions(optionsJson, [
      "products/iphone-gris.webp",
      "products/iphone-orange.webp",
    ]);

    expect(result.error).toBeUndefined();
    expect(parseProductOptionsJson(result.value)).toEqual(JSON.parse(optionsJson));
  });

  it("uses the selected storage price and color image", () => {
    const options = parseProductOptionsJson(optionsJson);
    const selection = { Stockage: "512 Go", Couleur: "Gris" };

    expect(getProductVariantPrice(400000, options, selection)).toBe(575000);
    expect(getProductStartingPrice(400000, options)).toBe(450000);
    expect(getSelectedProductImageKey(options, selection)).toBe("products/iphone-gris.webp");
  });

  it("can return to the main photo when a color uses the default image", () => {
    const options = parseProductOptionsJson(JSON.stringify([
      { name: "Couleur", values: ["Gris", "Orange"], imageByValue: { Gris: "products/iphone-gris.webp", Orange: DEFAULT_PRODUCT_IMAGE_KEY } },
    ]));

    expect(getSelectedProductImageKey(options, { Couleur: "Orange" })).toBe(DEFAULT_PRODUCT_IMAGE_KEY);
  });

  it("rejects missing or unavailable priced variants and formats valid selections", () => {
    const options = parseProductOptionsJson(optionsJson);

    expect(validateProductSelections(options).error).toBe("Choisis une variante avant de commander.");
    expect(validateProductSelections(options, { Stockage: "1 To" }).error).toContain("n'est plus disponible");
    expect(validateProductSelections(options, { Stockage: "256 Go", Couleur: "Orange" }).error).toBeUndefined();
    expect(formatProductSelections({ Stockage: "256 Go", Couleur: "Orange" })).toBe("Stockage: 256 Go, Couleur: Orange");
  });

  it("rejects photo links that are no longer part of the product", () => {
    const result = validateAndSerializeProductOptions(optionsJson, ["products/iphone-gris.webp"]);

    expect(result.value).toBeNull();
    expect(result.error).toContain("n'est plus disponible");
  });

  it("resolves color swatches for French and English color names", () => {
    expect(resolveProductColorSwatch("Orange cosmique")).toBe("#F97316");
    expect(resolveProductColorSwatch("Bleu intense")).toBe("#2563EB");
    expect(resolveProductColorSwatch("Argent")).toContain("linear-gradient");
    expect(resolveProductColorSwatch("Édition Dakar")).toBeNull();
  });

  it("resolves option image URLs from product images and default key", () => {
    const urls = ["/api/images/products/a.webp", "/api/images/products/b.webp"];
    const keys = ["products/a.webp", "products/b.webp"];

    expect(getProductOptionValueImageUrl(DEFAULT_PRODUCT_IMAGE_KEY, urls, keys)).toBe("/api/images/products/a.webp");
    expect(getProductOptionValueImageUrl("products/b.webp", urls, keys)).toBe("/api/images/products/b.webp");
    expect(getProductOptionValueImageUrl(null, urls, keys)).toBeNull();
  });
});
