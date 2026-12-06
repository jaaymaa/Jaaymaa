import SwiftUI

struct OverviewContent: View {
    let value: AdminOverview
    private let columns = [GridItem(.adaptive(minimum: 150, maximum: 250), spacing: 12)]

    var body: some View {
        LazyVGrid(columns: columns, spacing: 12) {
            MetricTile(
                title: "Revenus SaaS",
                value: formatFcfa(value.metrics.saasRevenueTotal),
                note: "\(formatFcfa(value.metrics.saasRevenueMonth)) ce mois · \(value.metrics.saasPaidCount) abonnement(s)",
                symbol: "creditcard.fill",
                tint: JaaymaStyle.sun
            )
            MetricTile(
                title: "GMV boutiques",
                value: formatFcfa(value.metrics.revenue),
                note: "\(formatFcfa(value.metrics.revenueToday)) aujourd’hui · \(value.metrics.paidOrders) payées",
                symbol: "dollarsign.circle.fill",
                tint: Color(red: 220 / 255, green: 229 / 255, blue: 1)
            )
            MetricTile(
                title: "Boutiques",
                value: "\(value.metrics.totalShops)",
                note: "\(value.metrics.activeShops) en ligne · \(value.metrics.suspendedShops) suspendues",
                symbol: "storefront.fill",
                tint: Color(red: 207 / 255, green: 239 / 255, blue: 230 / 255)
            )
            MetricTile(
                title: "Comptes vendeurs",
                value: "\(value.metrics.sellers)",
                note: "\(value.metrics.activeProducts) produits en ligne",
                symbol: "person.2.fill",
                tint: Color(red: 246 / 255, green: 195 / 255, blue: 210 / 255)
            )
            MetricTile(
                title: "Commandes",
                value: "\(value.metrics.totalOrders)",
                note: "\(value.metrics.newOrders) nouvelles · \(value.metrics.todayOrders) aujourd’hui",
                symbol: "bag.fill",
                tint: JaaymaStyle.sun
            )
        }

        LazyVGrid(columns: columns, spacing: 10) {
            MiniStat(title: "Pro actif", value: value.metrics.proShops, color: JaaymaStyle.green)
            MiniStat(title: "Pro+ actif", value: value.metrics.proPlusShops, color: JaaymaStyle.ink)
            MiniStat(title: "Brouillons", value: value.metrics.draftShops, color: JaaymaStyle.muted)
            MiniStat(title: "Paiements en attente", value: value.metrics.pendingPayments, color: JaaymaStyle.hibiscus)
        }

        SectionCard(
            title: "Dernières boutiques créées",
            subtitle: "Activité récente de la plateforme",
            symbol: "storefront.fill",
            accent: JaaymaStyle.sun
        ) {
            if value.recentShops.isEmpty {
                Text("Aucune boutique créée pour le moment.")
                    .font(.subheadline)
                    .foregroundStyle(JaaymaStyle.muted)
            } else {
                ForEach(value.recentShops) { shop in
                    VStack(spacing: 11) {
                        JaaymaRowDivider(leadingInset: 0)

                        HStack(spacing: 11) {
                            Image(systemName: "storefront.fill")
                                .font(.system(size: 14, weight: .semibold))
                                .foregroundStyle(JaaymaStyle.ink)
                                .frame(width: 40, height: 40)
                                .background(JaaymaStyle.sun.opacity(0.48), in: RoundedRectangle(cornerRadius: 14, style: .continuous))

                            VStack(alignment: .leading, spacing: 4) {
                                Text(shop.name)
                                    .font(.subheadline.weight(.bold))
                                    .foregroundStyle(JaaymaStyle.ink)
                                    .lineLimit(1)
                                Text("/\(shop.slug)")
                                    .font(.caption2.weight(.medium))
                                    .foregroundStyle(JaaymaStyle.muted)
                                    .lineLimit(1)
                            }

                            Spacer(minLength: 6)

                            VStack(alignment: .trailing, spacing: 5) {
                                JaaymaStatusBadge(
                                    title: planLabel(shop.plan),
                                    tint: shop.plan == "free" ? JaaymaStyle.muted : JaaymaStyle.green,
                                    symbol: "sparkles"
                                )
                                Text(statusLabel(shop.status))
                                    .font(.system(size: 10, weight: .semibold))
                                    .foregroundStyle(JaaymaStyle.muted)
                            }
                        }
                        .padding(.vertical, 3)
                    }
                }
            }
        }
    }

    private func planLabel(_ plan: String) -> String {
        switch plan.lowercased() {
        case "pro_plus": return "Pro+"
        case "pro": return "Pro"
        default: return "Gratuit"
        }
    }
}
