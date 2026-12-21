import SwiftUI

struct SettingsContent: View {
    let value: AdminSettings
    let onChange: ([String: Any]) async throws -> Void
    let onRefresh: () async -> Void
    let onSendTest: () async throws -> Bool
    @State private var explorerEnabled: Bool
    @State private var maintenanceEnabled: Bool
    @State private var proPriceText: String
    @State private var proPlusPriceText: String
    @State private var pro6MonthDiscountText: String
    @State private var pro12MonthDiscountText: String
    @State private var proPlus6MonthDiscountText: String
    @State private var proPlus12MonthDiscountText: String
    @State private var message: String?
    @State private var saving = false
    @State private var checkingGateway = false
    @State private var saveSuccessCount = 0
    @State private var sendingTest = false

    init(
        value: AdminSettings,
        onChange: @escaping ([String: Any]) async throws -> Void,
        onRefresh: @escaping () async -> Void,
        onSendTest: @escaping () async throws -> Bool
    ) {
        self.value = value
        self.onChange = onChange
        self.onRefresh = onRefresh
        self.onSendTest = onSendTest
        _explorerEnabled = State(initialValue: value.explorerEnabled)
        _maintenanceEnabled = State(initialValue: value.maintenanceEnabled)
        _proPriceText = State(initialValue: String(value.proPriceXof))
        _proPlusPriceText = State(initialValue: String(value.proPlusPriceXof))
        _pro6MonthDiscountText = State(initialValue: String(value.pro6MonthDiscountPercent ?? 0))
        _pro12MonthDiscountText = State(initialValue: String(value.pro12MonthDiscountPercent ?? 0))
        _proPlus6MonthDiscountText = State(initialValue: String(value.proPlus6MonthDiscountPercent ?? 0))
        _proPlus12MonthDiscountText = State(initialValue: String(value.proPlus12MonthDiscountPercent ?? 0))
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

            Button {
                Task {
                    sendingTest = true
                    defer { sendingTest = false }
                    do {
                        let ok = try await onSendTest()
                        message = ok ? "Message test envoyé." : "L'envoi du message test a échoué."
                    } catch {
                        message = error.localizedDescription
                    }
                }
            } label: {
                HStack(spacing: 8) {
                    if sendingTest {
                        ProgressView().tint(JaaymaStyle.ink)
                    } else {
                        Image(systemName: "paperplane.fill")
                    }
                    Text(sendingTest ? "Envoi…" : "Envoyer un message test")
                }
                .font(.subheadline.weight(.bold))
                .frame(maxWidth: .infinity, minHeight: 42)
                .foregroundStyle(JaaymaStyle.ink)
                .background(JaaymaStyle.green.opacity(0.55), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            }
            .buttonStyle(.plain)
            .disabled(sendingTest || value.whatsappGateway?.connected != true)
        }

        SectionCard(
            title: "État de la plateforme",
            subtitle: "Les modifications sont appliquées au site",
            symbol: "slider.horizontal.3",
            accent: JaaymaStyle.green
        ) {
            Toggle("Market visible", isOn: $explorerEnabled)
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

            Text("Réductions longue durée · 0 % désactive l’offre")
                .font(.caption.weight(.semibold))
                .foregroundStyle(JaaymaStyle.muted)
            HStack(spacing: 8) {
                TextField("Pro · 6 mois %", text: $pro6MonthDiscountText)
                    .keyboardType(.numberPad)
                    .padding(13)
                    .background(Color.white.opacity(0.72), in: RoundedRectangle(cornerRadius: 15, style: .continuous))
                    .tint(JaaymaStyle.hibiscus)
                TextField("Pro · 12 mois %", text: $pro12MonthDiscountText)
                    .keyboardType(.numberPad)
                    .padding(13)
                    .background(Color.white.opacity(0.72), in: RoundedRectangle(cornerRadius: 15, style: .continuous))
                    .tint(JaaymaStyle.hibiscus)
            }
            HStack(spacing: 8) {
                TextField("Pro+ · 6 mois %", text: $proPlus6MonthDiscountText)
                    .keyboardType(.numberPad)
                    .padding(13)
                    .background(Color.white.opacity(0.72), in: RoundedRectangle(cornerRadius: 15, style: .continuous))
                    .tint(JaaymaStyle.hibiscus)
                TextField("Pro+ · 12 mois %", text: $proPlus12MonthDiscountText)
                    .keyboardType(.numberPad)
                    .padding(13)
                    .background(Color.white.opacity(0.72), in: RoundedRectangle(cornerRadius: 15, style: .continuous))
                    .tint(JaaymaStyle.hibiscus)
            }

            Button {
                guard
                    let pro = Int(proPriceText), let proPlus = Int(proPlusPriceText),
                    let pro6 = Int(pro6MonthDiscountText), let pro12 = Int(pro12MonthDiscountText),
                    let proPlus6 = Int(proPlus6MonthDiscountText), let proPlus12 = Int(proPlus12MonthDiscountText)
                else {
                    message = "Saisis des montants et pourcentages entiers."
                    return
                }
                guard [pro6, pro12, proPlus6, proPlus12].allSatisfy({ (0...90).contains($0) }) else {
                    message = "Les réductions doivent être comprises entre 0 et 90 %."
                    return
                }
                save([
                    "proPriceXof": pro,
                    "proPlusPriceXof": proPlus,
                    "pro6MonthDiscountPercent": pro6,
                    "pro12MonthDiscountPercent": pro12,
                    "proPlus6MonthDiscountPercent": proPlus6,
                    "proPlus12MonthDiscountPercent": proPlus12,
                ])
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

