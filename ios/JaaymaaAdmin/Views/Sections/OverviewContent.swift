import SwiftUI

struct OverviewContent: View {
    let value: AdminOverview

    private let columns = [GridItem(.flexible(), spacing: 16), GridItem(.flexible(), spacing: 16)]

    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            heading
            revenueHero
            commercePanel
            platformPanel
            subscriptionsPanel
            recentShopsPanel
            quickActions

            Text("Les ventes encaissées totalisent les commandes marquées comme payées.")
                .font(.system(size: 10, weight: .medium))
                .foregroundStyle(JaaymaStyle.muted.opacity(0.8))
                .frame(maxWidth: .infinity)
                .padding(.top, 2)
        }
        .animation(.snappy(duration: 0.25), value: value.metrics.totalShops)
        .animation(.snappy(duration: 0.25), value: value.metrics.revenue)
    }

    private var heading: some View {
        VStack(alignment: .leading, spacing: 5) {
            Text("INDICATEURS CLÉS")
                .font(.system(size: 10, weight: .bold, design: .rounded))
                .tracking(1.25)
                .foregroundStyle(JaaymaStyle.green)
            Text("Vue d’ensemble")
                .font(.system(size: 29, weight: .bold, design: .rounded))
                .tracking(-0.6)
                .foregroundStyle(JaaymaStyle.ink)
            Text("Les indicateurs clés de Jaaymaa, réunis au même endroit.")
                .font(.subheadline)
                .foregroundStyle(JaaymaStyle.muted)
        }
        .padding(.top, 4)
    }

    private var revenueHero: some View {
        ZStack(alignment: .topTrailing) {
            Circle()
                .fill(JaaymaStyle.sun.opacity(0.09))
                .frame(width: 190, height: 190)
                .offset(x: 75, y: -100)

            Circle()
                .stroke(.white.opacity(0.07), lineWidth: 1)
                .frame(width: 238, height: 238)
                .offset(x: 94, y: -122)

            VStack(alignment: .leading, spacing: 0) {
                HStack(spacing: 8) {
                    Image(systemName: "creditcard.fill")
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundStyle(JaaymaStyle.sun)
                    Text("REVENUS SAAS")
                        .font(.system(size: 10, weight: .bold, design: .rounded))
                        .tracking(1.1)
                        .foregroundStyle(.white.opacity(0.72))
                    Spacer()
                    HStack(spacing: 6) {
                        Circle().fill(Color(red: 0.35, green: 0.82, blue: 0.64)).frame(width: 6, height: 6)
                        Text("Plateforme")
                            .font(.system(size: 10, weight: .semibold))
                            .foregroundStyle(.white.opacity(0.78))
                    }
                    .padding(.horizontal, 10)
                    .padding(.vertical, 7)
                    .background(.white.opacity(0.1), in: Capsule())
                }

                Text(formatFcfa(value.metrics.saasRevenueTotal))
                    .font(.system(size: 34, weight: .bold, design: .rounded).monospacedDigit())
                    .tracking(-0.8)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                    .minimumScaleFactor(0.68)
                    .padding(.top, 19)

                Text("Revenus cumulés des abonnements")
                    .font(.caption.weight(.medium))
                    .foregroundStyle(.white.opacity(0.62))
                    .padding(.top, 3)

                Rectangle()
                    .fill(.white.opacity(0.13))
                    .frame(height: 1)
                    .padding(.vertical, 17)

                HStack(alignment: .center, spacing: 0) {
                    heroDetail(title: "CE MOIS", value: formatFcfa(value.metrics.saasRevenueMonth))
                    Rectangle()
                        .fill(.white.opacity(0.15))
                        .frame(width: 1, height: 34)
                        .padding(.horizontal, 18)
                    heroDetail(title: "ABONNEMENTS PAYÉS", value: "\(value.metrics.saasPaidCount)")
                    Spacer(minLength: 0)
                }
            }
            .padding(21)
        }
        .background {
            LinearGradient(
                colors: [JaaymaStyle.nightPanel, JaaymaStyle.night],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
        }
        .clipShape(RoundedRectangle(cornerRadius: 27, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 27, style: .continuous).stroke(.white.opacity(0.09), lineWidth: 1))
        .shadow(color: JaaymaStyle.ink.opacity(0.14), radius: 20, x: 0, y: 10)
    }

    private var commercePanel: some View {
        AdminDashboardPanel(title: "Commerce des boutiques", subtitle: "Commandes et ventes encaissées", symbol: "bag.fill") {
            VStack(alignment: .leading, spacing: 13) {
                HStack(alignment: .top, spacing: 10) {
                    VStack(alignment: .leading, spacing: 4) {
                        Text("VOLUME DES VENTES")
                            .font(.system(size: 9, weight: .bold, design: .rounded))
                            .tracking(0.9)
                            .foregroundStyle(JaaymaStyle.muted)
                        Text(formatFcfa(value.metrics.revenue))
                            .font(.system(size: 24, weight: .bold, design: .rounded).monospacedDigit())
                            .tracking(-0.4)
                            .foregroundStyle(JaaymaStyle.ink)
                            .lineLimit(1)
                            .minimumScaleFactor(0.66)
                    }
                    Spacer(minLength: 0)
                    Image(systemName: "arrow.up.right")
                        .font(.system(size: 12, weight: .bold))
                        .foregroundStyle(JaaymaStyle.ink)
                        .frame(width: 34, height: 34)
                        .background(JaaymaStyle.sun.opacity(0.38), in: Circle())
                }

                HStack(spacing: 8) {
                    Label("\(formatFcfa(value.metrics.revenueToday)) aujourd’hui", systemImage: "sun.max.fill")
                        .foregroundStyle(JaaymaStyle.ink)
                    Spacer(minLength: 0)
                    Text("\(value.metrics.paidOrders) payées")
                        .foregroundStyle(JaaymaStyle.green)
                }
                .font(.system(size: 10, weight: .semibold))
                .padding(.horizontal, 11)
                .padding(.vertical, 9)
                .background(JaaymaStyle.paper, in: RoundedRectangle(cornerRadius: 13, style: .continuous))

                HStack(spacing: 0) {
                    compactMetric("Commandes", value: value.metrics.totalOrders, symbol: "bag")
                    Rectangle().fill(JaaymaStyle.ink.opacity(0.08)).frame(width: 1, height: 34).padding(.horizontal, 13)
                    compactMetric("Nouvelles", value: value.metrics.newOrders, symbol: "sparkle")
                    Rectangle().fill(JaaymaStyle.ink.opacity(0.08)).frame(width: 1, height: 34).padding(.horizontal, 13)
                    compactMetric("Aujourd’hui", value: value.metrics.todayOrders, symbol: "clock")
                }
                .padding(.top, 3)
            }
        }
    }

    private var platformPanel: some View {
        AdminDashboardPanel(title: "Écosystème Jaaymaa", subtitle: "Taille et activité du réseau", symbol: "square.grid.2x2.fill") {
            LazyVGrid(columns: columns, alignment: .leading, spacing: 18) {
                DashboardMetric(
                    title: "Boutiques",
                    value: "\(value.metrics.totalShops)",
                    detail: "\(value.metrics.activeShops) en ligne",
                    symbol: "storefront.fill",
                    accent: JaaymaStyle.green
                )
                DashboardMetric(
                    title: "Comptes vendeurs",
                    value: "\(value.metrics.sellers)",
                    detail: "Vendeurs inscrits",
                    symbol: "person.2.fill",
                    accent: JaaymaStyle.hibiscus
                )
                DashboardMetric(
                    title: "Produits en ligne",
                    value: "\(value.metrics.activeProducts)",
                    detail: "Visibles dans les boutiques",
                    symbol: "shippingbox.fill",
                    accent: JaaymaStyle.green
                )
                DashboardMetric(
                    title: "Commandes",
                    value: "\(value.metrics.totalOrders)",
                    detail: "Toutes boutiques confondues",
                    symbol: "bag.fill",
                    accent: JaaymaStyle.ink
                )
            }

            Rectangle().fill(JaaymaStyle.ink.opacity(0.07)).frame(height: 1)

            VStack(spacing: 12) {
                DashboardProgressRow(title: "Boutiques en ligne", value: value.metrics.activeShops, total: value.metrics.totalShops, tint: JaaymaStyle.green)
                DashboardProgressRow(title: "Brouillons", value: value.metrics.draftShops, total: value.metrics.totalShops, tint: JaaymaStyle.sun)
                DashboardProgressRow(title: "Suspendues", value: value.metrics.suspendedShops, total: value.metrics.totalShops, tint: JaaymaStyle.hibiscus)
            }
        }
    }

    private var subscriptionsPanel: some View {
        AdminDashboardPanel(title: "Abonnements", subtitle: "État des formules vendeurs", symbol: "sparkles") {
            HStack(spacing: 0) {
                compactMetric("Pro actif", value: value.metrics.proShops, symbol: "checkmark.seal.fill", tint: JaaymaStyle.green)
                Spacer(minLength: 6)
                compactMetric("Pro+ actif", value: value.metrics.proPlusShops, symbol: "star.fill", tint: Color(red: 0.7, green: 0.45, blue: 0.02))
                Spacer(minLength: 6)
                compactMetric("Expirés", value: value.metrics.expiredProShops + value.metrics.expiredProPlusShops, symbol: "clock.badge.exclamationmark", tint: JaaymaStyle.hibiscus)
            }

            NavigationLink {
                AdminSectionView(section: .payments)
            } label: {
                HStack(spacing: 11) {
                    Image(systemName: "banknote.fill")
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundStyle(value.metrics.pendingPayments > 0 ? JaaymaStyle.hibiscus : JaaymaStyle.green)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(value.metrics.pendingPayments > 0 ? "Paiements à vérifier" : "Aucun paiement en attente")
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(JaaymaStyle.ink)
                        Text("Ouvrir la gestion des paiements")
                            .font(.system(size: 10, weight: .medium))
                            .foregroundStyle(JaaymaStyle.muted)
                    }
                    Spacer()
                    Text("\(value.metrics.pendingPayments)")
                        .font(.system(size: 14, weight: .bold, design: .rounded).monospacedDigit())
                        .foregroundStyle(value.metrics.pendingPayments > 0 ? JaaymaStyle.hibiscus : JaaymaStyle.green)
                    Image(systemName: "chevron.right")
                        .font(.system(size: 10, weight: .bold))
                        .foregroundStyle(JaaymaStyle.muted)
                }
                .padding(12)
                .background(JaaymaStyle.paper, in: RoundedRectangle(cornerRadius: 15, style: .continuous))
            }
            .buttonStyle(.plain)
        }
    }

    private var recentShopsPanel: some View {
        AdminDashboardPanel(title: "Dernières boutiques", subtitle: "Les plus récentes sur la plateforme", symbol: "storefront.fill") {
            if value.recentShops.isEmpty {
                Text("Aucune boutique créée pour le moment.")
                    .font(.subheadline)
                    .foregroundStyle(JaaymaStyle.muted)
                    .padding(.vertical, 8)
            } else {
                VStack(spacing: 0) {
                    ForEach(Array(value.recentShops.prefix(6))) { shop in
                        recentShopRow(shop)
                    }
                }
            }
        }
    }

    private var quickActions: some View {
        HStack(spacing: 10) {
            quickAction("Boutiques", symbol: "storefront.fill", section: .shops, tint: JaaymaStyle.green)
            quickAction("Abonnements", symbol: "creditcard.fill", section: .subscriptions, tint: JaaymaStyle.ink)
        }
    }

    private func heroDetail(title: String, value: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title)
                .font(.system(size: 8, weight: .bold, design: .rounded))
                .tracking(0.75)
                .foregroundStyle(.white.opacity(0.58))
            Text(value)
                .font(.system(size: 15, weight: .semibold, design: .rounded).monospacedDigit())
                .foregroundStyle(.white)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
        }
    }

    private func compactMetric(_ title: String, value: Int, symbol: String, tint: Color = JaaymaStyle.ink) -> some View {
        VStack(alignment: .leading, spacing: 5) {
            Image(systemName: symbol)
                .font(.system(size: 11, weight: .semibold))
                .foregroundStyle(tint)
            Text("\(value)")
                .font(.system(size: 17, weight: .semibold, design: .rounded).monospacedDigit())
                .foregroundStyle(JaaymaStyle.ink)
                .contentTransition(.numericText())
            Text(title)
                .font(.system(size: 9, weight: .medium))
                .foregroundStyle(JaaymaStyle.muted)
                .lineLimit(1)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func recentShopRow(_ shop: AdminRecentShop) -> some View {
        HStack(spacing: 11) {
            Image(systemName: "storefront.fill")
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(JaaymaStyle.green)
                .frame(width: 36, height: 36)
                .background(JaaymaStyle.green.opacity(0.09), in: RoundedRectangle(cornerRadius: 12, style: .continuous))

            VStack(alignment: .leading, spacing: 3) {
                Text(shop.name)
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(JaaymaStyle.ink)
                    .lineLimit(1)
                Text("/\(shop.slug)")
                    .font(.system(size: 10, weight: .medium, design: .monospaced))
                    .foregroundStyle(JaaymaStyle.muted)
                    .lineLimit(1)
            }
            Spacer(minLength: 6)
            VStack(alignment: .trailing, spacing: 4) {
                Text(planLabel(shop.plan))
                    .font(.system(size: 9, weight: .semibold))
                    .foregroundStyle(shop.plan == "free" ? JaaymaStyle.muted : JaaymaStyle.green)
                Text(statusLabel(shop.status))
                    .font(.system(size: 9, weight: .medium))
                    .foregroundStyle(JaaymaStyle.muted)
            }
        }
        .padding(.vertical, 10)
    }

    private func quickAction(_ title: String, symbol: String, section: AdminSection, tint: Color) -> some View {
        NavigationLink {
            AdminSectionView(section: section)
        } label: {
            HStack(spacing: 8) {
                Image(systemName: symbol).foregroundStyle(tint)
                Text(title).foregroundStyle(JaaymaStyle.ink)
                Spacer(minLength: 0)
                Image(systemName: "arrow.up.right").font(.system(size: 10, weight: .semibold)).foregroundStyle(JaaymaStyle.muted)
            }
            .font(.caption.weight(.semibold))
            .padding(.horizontal, 13)
            .padding(.vertical, 14)
            .background(.white, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).stroke(JaaymaStyle.ink.opacity(0.065), lineWidth: 1))
        }
        .buttonStyle(.plain)
    }

    private func planLabel(_ plan: String) -> String {
        switch plan.lowercased() {
        case "pro_plus": return "Pro+"
        case "pro": return "Pro"
        default: return "Gratuit"
        }
    }
}
