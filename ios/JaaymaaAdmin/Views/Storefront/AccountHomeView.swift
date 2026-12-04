import SwiftUI

struct AccountHomeView: View {
    @EnvironmentObject private var nativePush: NativePushManager

    let isAdminSignedIn: Bool
    let adminPhone: String?
    let onAdminLogin: () -> Void
    let onOpenAdmin: () -> Void
    let onOpenSellerAccount: () -> Void
    let onCreateShop: () -> Void

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 22) {
                VStack(alignment: .leading, spacing: 7) {
                    Text("Ton compte")
                        .font(.system(size: 31, weight: .bold, design: .rounded))
                        .foregroundStyle(JaaymaStyle.ink)
                    Text("Retrouve ton espace vendeur ou les outils de gestion Jaaymaa.")
                        .font(.subheadline)
                        .foregroundStyle(JaaymaStyle.muted)
                        .fixedSize(horizontal: false, vertical: true)
                }

                sellerCard
                notificationCard
                adminCard

                Text("Une seule app pour découvrir, vendre et piloter Jaaymaa.")
                    .font(.caption)
                    .foregroundStyle(JaaymaStyle.muted)
                    .frame(maxWidth: .infinity)
                    .padding(.top, 2)
            }
            .padding(.horizontal, 20)
            .padding(.top, 22)
            .padding(.bottom, 34)
            .frame(maxWidth: 620)
            .frame(maxWidth: .infinity)
        }
        .background(JaaymaStyle.paper.ignoresSafeArea())
        .task {
            await nativePush.refreshAuthorizationStatus()
        }
    }

    private var sellerCard: some View {
        VStack(alignment: .leading, spacing: 16) {
            cardHeading(
                symbol: "storefront.fill",
                eyebrow: "ESPACE VENDEUR",
                title: "Ta boutique, toujours à portée de main",
                accent: JaaymaStyle.green
            )

            Text("Gère tes produits, tes commandes et les réglages de ta boutique depuis Jaaymaa.")
                .font(.subheadline)
                .foregroundStyle(JaaymaStyle.muted)
                .fixedSize(horizontal: false, vertical: true)

            HStack(spacing: 10) {
                actionButton("Me connecter", symbol: "person.fill", action: onOpenSellerAccount)
                actionButton("Créer ma boutique", symbol: "plus", prominent: true, action: onCreateShop)
            }
        }
        .padding(18)
        .background(.white, in: RoundedRectangle(cornerRadius: 25, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 25, style: .continuous).stroke(JaaymaStyle.ink.opacity(0.08), lineWidth: 1))
        .shadow(color: JaaymaStyle.ink.opacity(0.06), radius: 20, x: 0, y: 9)
    }

    private var adminCard: some View {
        VStack(alignment: .leading, spacing: 16) {
            cardHeading(
                symbol: "shield.lefthalf.filled",
                eyebrow: "ADMINISTRATION",
                title: isAdminSignedIn ? "Ton accès admin est prêt" : "Espace de pilotage Jaaymaa",
                accent: JaaymaStyle.hibiscus
            )

            if isAdminSignedIn {
                HStack(spacing: 9) {
                    Image(systemName: "checkmark.seal.fill")
                        .foregroundStyle(JaaymaStyle.green)
                    Text(adminPhone.map { "Connecté · \($0)" } ?? "Compte administrateur connecté")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(JaaymaStyle.ink)
                }

                actionButton("Ouvrir l’administration", symbol: "arrow.up.right", prominent: true, action: onOpenAdmin)
            } else {
                Text("Connecte-toi avec un compte autorisé pour accéder aux commandes et aux réglages de la plateforme.")
                    .font(.subheadline)
                    .foregroundStyle(JaaymaStyle.muted)
                    .fixedSize(horizontal: false, vertical: true)

                actionButton("Connexion administrateur", symbol: "lock.fill", action: onAdminLogin)
            }
        }
        .padding(18)
        .background(Color.white, in: RoundedRectangle(cornerRadius: 25, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 25, style: .continuous).stroke(JaaymaStyle.ink.opacity(0.08), lineWidth: 1))
        .shadow(color: JaaymaStyle.ink.opacity(0.06), radius: 20, x: 0, y: 9)
    }

    private var notificationCard: some View {
        VStack(alignment: .leading, spacing: 15) {
            cardHeading(
                symbol: "bell.badge.fill",
                eyebrow: "ALERTES DE COMMANDE",
                title: "Ne manque aucune nouvelle commande",
                accent: JaaymaStyle.sun
            )

            Text("Les notifications arrivent même quand Jaaymaa n’est pas ouvert.")
                .font(.subheadline)
                .foregroundStyle(JaaymaStyle.muted)
                .fixedSize(horizontal: false, vertical: true)

            Button {
                Task {
                    if nativePush.permissionDenied {
                        nativePush.openNotificationSettings()
                    } else if nativePush.isEnabled {
                        await nativePush.disableNotifications()
                    } else {
                        await nativePush.enableNotifications()
                    }
                }
            } label: {
                HStack(spacing: 9) {
                    if nativePush.isBusy {
                        ProgressView().tint(JaaymaStyle.ink)
                    } else {
                        Image(systemName: nativePush.isEnabled ? "bell.slash.fill" : "bell.badge.fill")
                    }
                    Text(buttonTitle)
                        .font(.subheadline.weight(.bold))
                }
                .frame(maxWidth: .infinity, minHeight: 48)
                .foregroundStyle(JaaymaStyle.ink)
                .background(
                    nativePush.isEnabled ? JaaymaStyle.mist : JaaymaStyle.sun,
                    in: RoundedRectangle(cornerRadius: 15, style: .continuous)
                )
            }
            .buttonStyle(.plain)
            .disabled(nativePush.isBusy)

            Text(nativePush.statusMessage)
                .font(.caption)
                .foregroundStyle(JaaymaStyle.muted)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityLiveRegion(.polite)
        }
        .padding(18)
        .background(.white, in: RoundedRectangle(cornerRadius: 25, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 25, style: .continuous).stroke(JaaymaStyle.ink.opacity(0.08), lineWidth: 1))
        .shadow(color: JaaymaStyle.ink.opacity(0.06), radius: 20, x: 0, y: 9)
    }

    private var buttonTitle: String {
        if nativePush.isBusy { return "Activation…" }
        if nativePush.permissionDenied { return "Ouvrir les réglages iOS" }
        return nativePush.isEnabled ? "Désactiver sur cet iPhone" : "Activer les notifications"
    }

    private func cardHeading(symbol: String, eyebrow: String, title: String, accent: Color) -> some View {
        HStack(alignment: .top, spacing: 13) {
            Image(systemName: symbol)
                .font(.system(size: 17, weight: .bold))
                .foregroundStyle(JaaymaStyle.ink)
                .frame(width: 44, height: 44)
                .background(accent.opacity(0.19), in: RoundedRectangle(cornerRadius: 15, style: .continuous))

            VStack(alignment: .leading, spacing: 4) {
                Text(eyebrow)
                    .font(.caption2.weight(.heavy))
                    .tracking(1.1)
                    .foregroundStyle(accent)
                Text(title)
                    .font(.system(size: 17, weight: .bold, design: .rounded))
                    .foregroundStyle(JaaymaStyle.ink)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
    }

    private func actionButton(
        _ title: String,
        symbol: String,
        prominent: Bool = false,
        action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            Label(title, systemImage: symbol)
                .font(.system(size: 13, weight: .bold))
                .multilineTextAlignment(.center)
                .frame(maxWidth: .infinity, minHeight: 46)
                .foregroundStyle(prominent ? JaaymaStyle.ink : JaaymaStyle.green)
                .padding(.horizontal, 9)
                .background(
                    prominent ? JaaymaStyle.sun : JaaymaStyle.green.opacity(0.09),
                    in: RoundedRectangle(cornerRadius: 15, style: .continuous)
                )
        }
        .buttonStyle(.plain)
    }
}
