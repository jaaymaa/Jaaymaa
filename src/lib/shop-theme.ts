export const SHOP_THEMES = [
  { name: "Hibiscus", value: "#C8265A" },
  { name: "Vert", value: "#0E7C66" },
  { name: "Soleil", value: "#FFC83D" },
  { name: "Indigo", value: "#3B4A7A" },
  { name: "Terracotta", value: "#B4531E" },
] as const;

export const DEFAULT_SHOP_THEME = SHOP_THEMES[0].value;
export const SHOP_THEME_COLORS = SHOP_THEMES.map(({ value }) => value);

export function isValidShopThemeColor(color: unknown): color is string {
  return typeof color === "string" && /^#[\da-f]{6}$/i.test(color);
}

export function hexToRgba(color: string, opacity: number): string {
  const safeColor = isValidShopThemeColor(color) ? color : DEFAULT_SHOP_THEME;
  const red = parseInt(safeColor.slice(1, 3), 16);
  const green = parseInt(safeColor.slice(3, 5), 16);
  const blue = parseInt(safeColor.slice(5, 7), 16);
  return `rgba(${red}, ${green}, ${blue}, ${opacity})`;
}

export function getShopThemeForeground(color: string) {
  if (!isValidShopThemeColor(color)) return "#FFFFFF";

  const rgb = [0, 2, 4].map((offset) => Number.parseInt(color.slice(offset + 1, offset + 3), 16));
  const luminanceOf = (channels: number[]) => {
    const [red, green, blue] = channels.map((channel) => {
      const normalized = channel / 255;
      return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
    });
    return red * 0.2126 + green * 0.7152 + blue * 0.0722;
  };
  const luminance = luminanceOf(rgb);
  const inkLuminance = luminanceOf([15, 30, 61]);
  const contrast = (foregroundLuminance: number) =>
    (Math.max(luminance, foregroundLuminance) + 0.05) / (Math.min(luminance, foregroundLuminance) + 0.05);

  return contrast(inkLuminance) >= contrast(1) ? "#0F1E3D" : "#FFFFFF";
}
