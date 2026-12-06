import SwiftUI

struct SettingsContent: View {
    let value: AdminSettings
    let onChange: ([String: Any]) async throws -> Void
    let onRefresh: () async -> Void
    @State private var explorerEnabled: Bool
    @State private var maintenanceEnabled: Bool
    @State private var proPriceText: String
    @State private var proPlusPriceText: String
    @State private var message: String?
    @State private var saving = false
    @State private var checkingGateway = false
    @State private var saveSuccessCount = 0

    init(
        value: AdminSettings,
        onChange: @escaping ([String: Any]) async throws -> Void,
        onRefresh: @escaping () async -> Void
    ) {
        self.value = value
        self.onChange = onChange
        self.onRefresh = onRefresh
        _explorerEnabled = State(initialValue: value.explorerEnabled)
        _maintenanceEnabled = State(initialValue: value.maintenanceEnabled)
        _proPriceText = State(initialValue: String(value.proPriceXof))
        _proPlusPriceText = State(initialValue: String(value.proPlusPriceXof))
    }

    var body: some View {
        SectionCard(
            title: "Passerelle WhatsApp (OTP)",
            subtitle: "État du service d’envoi des codes et confirmations",
            symbol: "message.fill",
            accent: JaaymaStyle.green
        ) {
            if let gateway = value.whatsappGateway {
                JaaymaStatusBadge(
                    title: gatewayStatusTitle(gateway),
                    tint: gatewayStatusColor(gateway),
                    symbol: gateway.connected ? "checkmark.circle.fill" : "exclamationmark.circle.fill"
                )
                Text(gateway.error ?? gatewayStatusDetail(gateway))
                    .font(.caption)
                    .foregroundStyle(JaaymaStyle.muted)
                    .fixedSize(horizontal: false, vertical: true)
            } else {
                Text("L’état de la passerelle n’est pas disponible pour cette version du serveur.")
                    .font(.caption)
                    .foregroundStyle(JaaymaStyle.muted)
                    .fixedSize(horizontal: false, vertical: true)
            }

            Button {
                Task {
                    checkingGateway = true
                    await onRefresh()
                    checkingGateway = false
                }
            } label: {
                HStack(spacing: 8) {
                    if checkingGateway {
                        ProgressView().tint(JaaymaStyle.ink)
                    } else {
                        Image(systemName: "arrow.clockwise")
                    }
                    Text(checkingGateway ? "Vérification…" : "Vérifier l’état")
                }
                .font(.subheadline.weight(.bold))
                .frame(maxWidth: .infinity, minHeight: 42)
                .foregroundStyle(JaaymaStyle.ink)
                .background(JaaymaStyle.sun.opacity(0.55), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            }
            .buttonStyle(.plain)
            .disabled(checkingGateway)
        }

        SectionCard(
            title: "État de la plateforme",
            subtitle: "Les modifications sont appliquées au site",
            symbol: "slider.horizontal.3",
            accent: JaaymaStyle.green
        ) {
            Toggle("Explorer visible", isOn: $explorerEnabled)
                .tint(JaaymaStyle.green)
                .disabled(saving)
                .onChange(of: explorerEnabled) { _, enabled in
                    save(["explorerEnabled": enabled])
                }

            Toggle("Mode maintenance", isOn: $maintenanceEnabled)
                .tint(JaaymaStyle.hibiscus)
                .disabled(saving)
                .onChange(of: maintenanceEnabled) { _, enabled in
                    save(["maintenanceEnabled": enabled])
                }

            Divider()

            HStack(spacing: 8) {
                JaaymaStatusBadge(
                    title: value.databaseConnected ? "Base connectée" : "Base indisponible",
                    tint: value.databaseConnected ? JaaymaStyle.green : JaaymaStyle.hibiscus,
                    symbol: value.databaseConnected ? "checkmark.circle.fill" : "exclamationmark.circle.fill"
                )
                JaaymaStatusBadge(title: "\(value.adminCount) admins", tint: JaaymaStyle.ink, symbol: "person.badge.key.fill")
            }

            JaaymaStatusBadge(title: "Push · \(value.pushSubscriptions) appareils", tint: JaaymaStyle.ink, symbol: "bell.badge.fill")

            if let message {
                JaaymaStatusBadge(
                    title: message,
                    tint: message == "Réglage enregistré." ? JaaymaStyle.green : JaaymaStyle.hibiscus,
                    symbol: message == "Réglage enregistré." ? "checkmark.circle.fill" : "exclamationmark.circle.fill"
                )
            }
        }
        .sensoryFeedback(.success, trigger: saveSuccessCount)

        SectionCard(
            title: "Tarifs d’abonnement",
            subtitle: "Montants en FCFA",
            symbol: "creditcard.fill",
            accent: JaaymaStyle.sun
        ) {
            TextField("Tarif Pro", text: $proPriceText)
                .keyboardType(.numberPad)
                .padding(13)
                .background(Color.white.opacity(0.72), in: RoundedRectangle(cornerRadius: 15, style: .continuous))
                .tint(JaaymaStyle.hibiscus)
            TextField("Tarif Pro+", text: $proPlusPriceText)
                .keyboardType(.numberPad)
                .padding(13)
                .background(Color.white.opacity(0.72), in: RoundedRectangle(cornerRadius: 15, style: .continuous))
                .tint(JaaymaStyle.hibiscus)

            Button {
                guard let pro = Int(proPriceText), let proPlus = Int(proPlusPriceText) else {
                    message = "Saisis des montants entiers en FCFA."
                    return
                }
                save(["proPriceXof": pro, "proPlusPriceXof": proPlus])
            } label: {
                HStack(spacing: 9) {
                    if saving { JaaymaLoader(variant: .miniInk, size: 26) }
                    Text(saving ? "Enregistrement…" : "Enregistrer les tarifs")
                }
                .frame(maxWidth: .infinity)
            }
            .buttonStyle(JaaymaPrimaryButtonStyle())
            .disabled(saving)

            HStack {
                Text("Pro")
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(JaaymaStyle.muted)
                Spacer()
                Text(formatFcfa(value.proPriceXof))
                    .font(.subheadline.weight(.bold).monospacedDigit())
                    .foregroundStyle(JaaymaStyle.ink)
            }
            HStack {
                Text("Pro+")
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(JaaymaStyle.muted)
                Spacer()
                Text(formatFcfa(value.proPlusPriceXof))
                    .font(.subheadline.weight(.bold).monospacedDigit())
                    .foregroundStyle(JaaymaStyle.ink)
            }
        }
    }

    private func save(_ values: [String: Any]) {
        saving = true
        message = nil
        Task {
            defer { saving = false }
            do {
                try await onChange(values)
                message = "Réglage enregistré."
                saveSuccessCount += 1
            } catch {
                message = error.localizedDescription
            }
        }
    }

    private func gatewayStatusTitle(_ gateway: AdminWhatsAppGateway) -> String {
        guard gateway.configured else { return "Non configurée" }
        guard gateway.reachable else { return "Passerelle injoignable" }
        if gateway.connected { return "WhatsApp connecté" }
        return gateway.hasQr == true ? "QR prêt à scanner" : "Session déconnectée"
    }

    private func gatewayStatusColor(_ gateway: AdminWhatsAppGateway) -> Color {
        guard gateway.configured, gateway.reachable else { return JaaymaStyle.hibiscus }
        return gateway.connected ? JaaymaStyle.green : JaaymaStyle.sun
    }

    private func gatewayStatusDetail(_ gateway: AdminWhatsAppGateway) -> String {
        guard gateway.configured else { return "Configure la passerelle WhatsApp dans les variables secrètes du Worker." }
        guard gateway.reachable else { return "Le service WhatsApp ne répond pas. Réessaie dans quelques secondes." }
        if gateway.connected { return "Les codes OTP et confirmations peuvent être envoyés." }
        return gateway.hasQr == true ? "Le QR de connexion est prêt dans l’administration web." : "Aucune session WhatsApp n’est connectée."
    }
}

