import { describe, expect, it } from "vitest";
import {
  buildClefModerationPayload,
  parseClefModerationResponse,
  runLocalProductPrecheck,
} from "../product-moderation";

describe("Product moderation — local precheck", () => {
  it("allows normal listings and legit low-price phone accessories", () => {
    expect(
      runLocalProductPrecheck({
        name: "Robe Wax Bazin",
        description: "<p>Tissu bazin riche cousu main à Dakar.</p>",
        price: 25_000,
      })
    ).toEqual({ status: "OK", source: "rules" });

    expect(
      runLocalProductPrecheck({
        name: "Coque iPhone 15 Pro transparente",
        description: "Protection antichoc",
        price: 3_500,
      })
    ).toEqual({ status: "OK", source: "rules" });
  });

  it("flags prohibited keywords regardless of accents or HTML", () => {
    const scam = runLocalProductPrecheck({
      name: "Offre spéciale",
      description: "<p>Méthode de doublement d’argent rapide</p>",
      price: 10_000,
    });
    expect(scam.status).toBe("SUSPECT");

    const pharma = runLocalProductPrecheck({
      name: "Boîte Tramadol 200mg",
      description: "Livraison discrète",
      price: 5_000,
    });
    expect(pharma.status).toBe("SUSPECT");

    const adult = runLocalProductPrecheck({
      name: "Prostitution (femme noir et blanche)",
      description: "",
      price: 20_000,
    });
    expect(adult.status).toBe("SUSPECT");
  });

  it("flags 0 FCFA products and absurdly cheap flagship electronics", () => {
    const freeItem = runLocalProductPrecheck({
      name: "Sac à main",
      description: "Cuir",
      price: 0,
    });
    expect(freeItem.status).toBe("SUSPECT");

    const suspiciousIphone = runLocalProductPrecheck({
      name: "iPhone 15 Pro Max 256Go neuf",
      description: "Scellé d'origine",
      price: 5_000,
    });
    expect(suspiciousIphone.status).toBe("SUSPECT");
  });
});

describe("Product moderation — Clef 2 payload & response parsing", () => {
  it("builds a multimodal Clef 2 payload with stripped HTML and images", () => {
    const payload = buildClefModerationPayload({
      name: "iPad Pro M5",
      description: "<p>Tablette neuve&nbsp;garantie 1 an</p>",
      price: 850_000,
      category: "High-Tech",
      optionsJson: JSON.stringify([{ name: "Stockage", values: ["256 Go", "512 Go"] }]),
      imageDataUris: ["data:image/jpeg;base64,abc123"],
    });

    expect(payload.model).toBe("clef-2");
    expect(payload.images).toEqual(["data:image/jpeg;base64,abc123"]);
    expect(payload.state).toContain("Titre: iPad Pro M5");
    expect(payload.state).toContain("Description: Tablette neuve garantie 1 an");
    expect(payload.state).toContain("Options: Stockage: 256 Go, 512 Go");
    expect(payload.questions.prohibited_content.type).toBe("noul");
    expect(payload.questions.risk_category.type).toBe("choice");
    expect(payload.questions.risk_category.criteria).toHaveProperty("adult_content");
    expect("options" in payload.questions.risk_category).toBe(false);
  });

  it("flags high-confidence prohibited or scam responses from Clef 2", () => {
    const suspectChoice = parseClefModerationResponse({
      results: {
        prohibited_content: { probability: 0.88 },
        misleading_or_scam: { probability: 0.40 },
        risk_category: {
          probabilities: {
            safe: 0.05,
            scam_or_counterfeit: 0.84,
            drugs_or_pharma: 0.03,
            weapons_or_dangerous: 0.02,
            adult_content: 0.01,
            misleading_or_mismatch: 0.05,
          },
        },
      },
    });

    expect(suspectChoice.status).toBe("SUSPECT");
    if (suspectChoice.status === "SUSPECT") {
      expect(suspectChoice.reason).toContain("84%");
      expect(suspectChoice.source).toBe("ai");
    }

    const arrayFormat = parseClefModerationResponse({
      answers: [
        { id: "prohibited_content", yes: 0.12 },
        { id: "misleading_or_scam", yes: 0.81 },
        { id: "risk_category", options: { safe: 0.65, misleading_or_mismatch: 0.35 } },
      ],
    });
    expect(arrayFormat.status).toBe("SUSPECT");

    const clefAnswersFormat = parseClefModerationResponse({
      answers: {
        prohibited_content: { probability: 0.85 },
        misleading_or_scam: { probability: 0.2 },
        risk_category: { choice: "adult_content", probability: 0.91 },
      },
    });
    expect(clefAnswersFormat.status).toBe("SUSPECT");
    if (clefAnswersFormat.status === "SUSPECT") {
      expect(clefAnswersFormat.reason).toContain("91%");
    }
  });

  it("approves low-risk Clef 2 responses", () => {
    const safe = parseClefModerationResponse({
      results: {
        prohibited_content: { probability: 0.04 },
        misleading_or_scam: { probability: 0.08 },
        risk_category: {
          probabilities: {
            safe: 0.94,
            scam_or_counterfeit: 0.02,
            drugs_or_pharma: 0.01,
            weapons_or_dangerous: 0.01,
            adult_content: 0.01,
            misleading_or_mismatch: 0.01,
          },
        },
      },
    });

    expect(safe).toEqual({ status: "OK", source: "ai" });
  });

  it("fails closed when Clef 2 returns an unreadable payload", () => {
    const invalid = parseClefModerationResponse(null);
    expect(invalid.status).toBe("SUSPECT");
  });
});
