import SwiftUI

struct AdminMoreView: View {
    @EnvironmentObject private var session: AdminSessionStore
    @StateObject private var pushManager = AdminNativePushManager.shared
    private let sections: [AdminSection] = [.analytics, .products, .payments, .notifications, .logs, .settings]

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                AdminBrandHeader(account: session.phone ?? "Compte administrateur") {
                    Task { await session.signOut() }
                }

                AdminPageHeading(
                    eyebrow: "OUTILS DE PILOTAGE",
                    title: "Plus",
                    subtitle: "Les autres espaces de gestion de Jaaymaa."
                )

                SectionCard(
                    title: "Gestion avancée",
                    subtitle: "Rubriques d’administration",
                    symbol: "square.grid.2x2.fill",
                    accent: JaaymaStyle.sun
                ) {
                    ForEach(sections) { section in
                        JaaymaRowDivider(leadingInset: 0)

                        NavigationLink {
                            AdminSectionView(section: section)
                        } label: {
                            HStack(spacing: 14) {
                                Image(systemName: section.symbol)
                                    .font(.system(size: 16, weight: .bold))
                                    .foregroundStyle(JaaymaStyle.ink)
                                    .frame(width: 42, height: 42)
                                    .background(sectionAccent(section).opacity(0.3), in: RoundedRectangle(cornerRadius: 12))

                                VStack(alignment: .leading, spacing: 3) {
                                    Text(section.title)
                                        .font(.subheadline.weight(.bold))
                                        .foregroundStyle(JaaymaStyle.ink)
                                    Text(sectionSubtitle(section))
                                        .font(.caption)
                                        .foregroundStyle(JaaymaStyle.muted)
                                }

                                Spacer(minLength: 0)

                                Image(systemName: "chevron.right")
                                    .font(.system(size: 11, weight: .bold))
                                    .foregroundStyle(JaaymaStyle.muted)
                                    .frame(width: 28, height: 28)
                                    .background(JaaymaStyle.ink.opacity(0.06), in: Circle())
                            }
                            .padding(.vertical, 8)
                            .contentShape(Rectangle())
                        }
                        .buttonStyle(JaaymaInteractiveButtonStyle())
                        .hoverEffect(.highlight)
                    }
                }

                SectionCard(
                    title: "Alertes d’incident",
                    subtitle: "Notifications natives pour les erreurs et avertissements",
                    symbol: "bell.badge.fill",
                    accent: JaaymaStyle.green
                ) {
                    Text(pushManager.statusMessage.isEmpty
                         ? "Les notifications seront activées après l’autorisation iOS."
                         : pushManager.statusMessage)
                        .font(.subheadline)
                        .foregroundStyle(JaaymaStyle.muted)
                        .fixedSize(horizontal: false, vertical: true)

                    if pushManager.statusMessage.contains("Autorise les notifications") {
                        Button("Ouvrir les réglages iOS") {
                            pushManager.openNotificationSettings()
                        }
                        .buttonStyle(JaaymaPrimaryButtonStyle())
                    }
                }
            }
            .padding(.horizontal, 20)
            .padding(.vertical, 18)
            .frame(maxWidth: 1100)
            .frame(maxWidth: .infinity)
        }
        .background(JaaymaStyle.paper.ignoresSafeArea())
        .environment(\.colorScheme, .light)
        .navigationTitle("")
        .navigationBarTitleDisplayMode(.inline)
        .toolbarBackground(JaaymaStyle.paper, for: .navigationBar)
        .toolbarBackgroundVisibility(.visible, for: .navigationBar)
    }

    private func sectionSubtitle(_ section: AdminSection) -> String {
        switch section {
        case .subscriptions: return "Forfaits des boutiques et abonnements Pro"
        case .analytics: return "Visites, ventes et pages consultées"
        case .products: return "Masquer ou réactiver les produits publics"
        case .payments: return "Vérifier et valider les paiements Pro"
        case .notifications: return "Envoi d’annonces push aux vendeurs"
        case .logs: return "Erreurs et incidents récents de la plateforme"
        case .settings: return "Paramètres de la plateforme et tarifs"
        default: return ""
        }
    }

    private func sectionAccent(_ section: AdminSection) -> Color {
        switch section {
        case .subscriptions: return JaaymaStyle.sun
        case .analytics: return JaaymaStyle.mist
        case .products: return JaaymaStyle.hibiscus
        case .payments: return JaaymaStyle.green
        case .notifications: return JaaymaStyle.hibiscus
        case .logs: return JaaymaStyle.hibiscus
        case .settings: return JaaymaStyle.green
        default: return JaaymaStyle.sun
        }
    }
}
