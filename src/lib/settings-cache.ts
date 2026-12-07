/**
 * Micro-cache en mémoire pour les réglages de la plateforme Jaayma.
 * Évite les requêtes SQL D1 redondantes sur les routes à fort trafic
 * (Landing page, Explorer, Robots, Sitemap, APIs publiques).
 */

export interface CachedPublicFeatures {
  explorerEnabled: boolean;
  maintenanceEnabled: boolean;
  expiresAt: number;
}

export interface CachedSubscriptionPrices {
  proPriceXof: number;
  proPlusPriceXof: number;
  pro6MonthDiscountPercent: number;
  pro12MonthDiscountPercent: number;
  proPlus6MonthDiscountPercent: number;
  proPlus12MonthDiscountPercent: number;
  expiresAt: number;
}

export const SETTINGS_CACHE_TTL = {
  PUBLIC_FEATURES_MS: 30_000, // 30s
  SUBSCRIPTION_PRICES_MS: 60_000, // 60s
};

class PlatformSettingsCache {
  private features: CachedPublicFeatures | null = null;
  private prices: CachedSubscriptionPrices | null = null;

  getFeatures(): CachedPublicFeatures | null {
    if (this.features && Date.now() < this.features.expiresAt) {
      return this.features;
    }
    this.features = null;
    return null;
  }

  setFeatures(data: Omit<CachedPublicFeatures, "expiresAt">) {
    this.features = {
      ...data,
      expiresAt: Date.now() + SETTINGS_CACHE_TTL.PUBLIC_FEATURES_MS,
    };
  }

  invalidateFeatures() {
    this.features = null;
  }

  getPrices(): CachedSubscriptionPrices | null {
    if (this.prices && Date.now() < this.prices.expiresAt) {
      return this.prices;
    }
    this.prices = null;
    return null;
  }

  setPrices(data: Omit<CachedSubscriptionPrices, "expiresAt">) {
    this.prices = {
      ...data,
      expiresAt: Date.now() + SETTINGS_CACHE_TTL.SUBSCRIPTION_PRICES_MS,
    };
  }

  invalidatePrices() {
    this.prices = null;
  }

  clear() {
    this.features = null;
    this.prices = null;
  }
}

export const platformSettingsCache = new PlatformSettingsCache();
