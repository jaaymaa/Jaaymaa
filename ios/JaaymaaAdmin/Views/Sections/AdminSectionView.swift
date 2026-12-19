import SwiftUI

private struct AdminFilterOption: Identifiable {
    let title: String
    let value: String
    var id: String { value }
}

struct AdminSectionView: View {
    @EnvironmentObject private var session: AdminSessionStore
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    let section: AdminSection
    @State private var data: AdminSectionData?
    @State private var errorMessage: String?
    @State private var loading = false
    @State private var query = ""
    @State private var page = 1
    @State private var productStatus = ""
    @State private var paymentStatus = ""
    @State private var logLevel = ""
    @State private var logCategory = ""
    @State private var analyticsDays = "28"
    @State private var activeLoadID = UUID()
    @State private var searchTask: Task<Void, Never>?

    var body: some View {
        Group {
            if section.isSearchable {
                sectionScrollView
                    .searchable(text: $query, prompt: searchPrompt)
                    .onChange(of: query) { _, _ in
                        scheduleSearch()
                    }
                    .onSubmit(of: .search) {
                        submitSearch()
                    }
            } else {
                sectionScrollView
            }
        }
        .background(JaaymaStyle.paper.ignoresSafeArea())
        .environment(\.colorScheme, .light)
        .navigationTitle("")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar(section == .overview ? .hidden : .visible, for: .navigationBar)
        .toolbarBackground(JaaymaStyle.paper, for: .navigationBar)
        .toolbarBackgroundVisibility(.visible, for: .navigationBar)
        .task(id: section) {
            page = 1
            query = ""
            data = nil
            errorMessage = nil
            await load()
        }
        .refreshable {
            await load(force: true)
        }
    }

    @ViewBuilder
    private var filterControls: some View {
        switch section {
        case .products:
            filterPicker("Statut", selection: $productStatus, options: productStatusOptions)
                .onChange(of: productStatus) { _, _ in
                    guard section == .products else { return }
                    page = 1
                    Task { await load() }
                }
        case .payments:
            filterPicker("Paiements", selection: $paymentStatus, options: paymentStatusOptions)
                .onChange(of: paymentStatus) { _, _ in
                    guard section == .payments else { return }
                    page = 1
                    Task { await load() }
                }
        case .logs:
            HStack(spacing: 10) {
                filterPicker("Niveau", selection: $logLevel, options: logLevelOptions)
                    .onChange(of: logLevel) { _, _ in
                        guard section == .logs else { return }
                        page = 1
                        Task { await load() }
                    }
                filterPicker("Catégorie", selection: $logCategory, options: logCategoryOptions)
                    .onChange(of: logCategory) { _, _ in
                        guard section == .logs else { return }
                        page = 1
                        Task { await load() }
                    }
            }
        case .analytics:
            HStack(spacing: 10) {
                Image(systemName: "calendar")
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundStyle(JaaymaStyle.green)
                Text("Période")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(JaaymaStyle.muted)
                Spacer(minLength: 4)
                Picker("Période", selection: $analyticsDays) {
                    ForEach(analyticsRangeOptions) { option in
                        Text(option.title).tag(option.value)
                    }
                }
                .pickerStyle(.segmented)
                .frame(maxWidth: 250)
                .tint(JaaymaStyle.green)
                .onChange(of: analyticsDays) { _, _ in
                    guard section == .analytics else { return }
                    page = 1
                    Task { await load() }
                }
            }
            .padding(9)
            .background(.white.opacity(0.78), in: Capsule())
            .overlay(Capsule().stroke(JaaymaStyle.ink.opacity(0.07), lineWidth: 1))
            .glassEffect(.regular, in: Capsule())
        default:
            EmptyView()
        }
    }

    private func filterPicker(
        _ title: String,
        selection: Binding<String>,
        options: [AdminFilterOption]
    ) -> some View {
        Picker(title, selection: selection) {
            ForEach(options) { option in
                Text(option.title).tag(option.value)
            }
        }
        .pickerStyle(.menu)
        .tint(JaaymaStyle.green)
        .padding(.horizontal, 10)
        .padding(.vertical, 6)
        .background(Color.white.opacity(0.86), in: Capsule())
        .overlay(Capsule().stroke(JaaymaStyle.ink.opacity(0.06), lineWidth: 1))
        .glassEffect(.regular, in: Capsule())
    }

    private var productStatusOptions: [AdminFilterOption] {
        [
            AdminFilterOption(title: "Tous les statuts", value: ""),
            AdminFilterOption(title: "Suspects à vérifier", value: "SUSPECT"),
            AdminFilterOption(title: "Désactivés par l’admin", value: "BLOCKED_BY_ADMIN"),
            AdminFilterOption(title: "En ligne", value: "ACTIVE"),
            AdminFilterOption(title: "Masqués / Archivés", value: "ARCHIVED"),
            AdminFilterOption(title: "Brouillons", value: "DRAFT"),
        ]
    }

    private var paymentStatusOptions: [AdminFilterOption] {
        [
            AdminFilterOption(title: "Tous les paiements", value: ""),
            AdminFilterOption(title: "En attente", value: "pending"),
            AdminFilterOption(title: "Confirmés", value: "paid"),
            AdminFilterOption(title: "Échoués", value: "failed"),
            AdminFilterOption(title: "Expirés", value: "expired"),
        ]
    }

    private var logLevelOptions: [AdminFilterOption] {
        [
            AdminFilterOption(title: "Tous niveaux", value: ""),
            AdminFilterOption(title: "Erreurs", value: "error"),
            AdminFilterOption(title: "Alertes", value: "warn"),
            AdminFilterOption(title: "Infos", value: "info"),
        ]
    }

    private var logCategoryOptions: [AdminFilterOption] {
        [
            AdminFilterOption(title: "Toutes catégories", value: ""),
            AdminFilterOption(title: "Admin", value: "admin"),
            AdminFilterOption(title: "Auth & OTP", value: "auth"),
            AdminFilterOption(title: "WhatsApp", value: "whatsapp"),
            AdminFilterOption(title: "Produits", value: "product"),
            AdminFilterOption(title: "Upload R2", value: "upload"),
            AdminFilterOption(title: "Commandes", value: "order"),
            AdminFilterOption(title: "Système", value: "system"),
        ]
    }

    private var analyticsRangeOptions: [AdminFilterOption] {
        [
            AdminFilterOption(title: "7 j", value: "7"),
            AdminFilterOption(title: "28 j", value: "28"),
            AdminFilterOption(title: "90 j", value: "90"),
            AdminFilterOption(title: "365 j", value: "365"),
        ]
    }

    private var searchPrompt: String {
        switch section {
        case .payments: return "Boutique, vendeur ou référence"
        case .logs: return "Message, téléphone ou détail"
        case .products: return "Produit, boutique ou slug"
        default: return "Nom, gérant ou identifiant"
        }
    }

    private var requestFilters: [String: String] {
        switch section {
        case .products: return ["status": productStatus]
        case .payments: return ["status": paymentStatus]
        case .logs: return ["level": logLevel, "category": logCategory]
        case .analytics: return ["days": analyticsDays]
        default: return [:]
        }
    }

    private var sectionScrollView: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                AdminBrandHeader(
                    account: session.phone ?? "Compte administrateur",
                    isLoading: loading && data != nil,
                    onLightSurface: true
                ) {
                    Task { await session.signOut() }
                }

                if section != .overview && section != .analytics {
                    let copy = sectionCopy
                    AdminPageHeading(eyebrow: copy.eyebrow, title: copy.title, subtitle: copy.subtitle)
                }

                filterControls

                if loading && data == nil {
                    VStack(spacing: 16) {
                        JaaymaLoader(
                            variant: .main,
                            size: 132,
                            label: query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
                                ? "Chargement des données"
                                : "Recherche en cours"
                        )
                        Text(query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
                             ? "On prépare ton espace…"
                             : "On cherche les résultats correspondants…")
                            .font(.subheadline.weight(.medium))
                            .foregroundStyle(JaaymaStyle.muted)
                    }
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 44)
                } else if let data {
                    if let errorMessage {
                        loadErrorCard(errorMessage)
                    }
                    content(data)
                    if let pageInfo = data.pageInfo, pageInfo.total > 1 {
                        HStack(spacing: 12) {
                            Button {
                                page = max(1, page - 1)
                                Task { await load() }
                            } label: {
                                Image(systemName: "chevron.left")
                                    .font(.system(size: 13, weight: .bold))
                                    .foregroundStyle(pageInfo.current <= 1 ? JaaymaStyle.muted.opacity(0.35) : JaaymaStyle.green)
                                    .frame(width: 38, height: 38)
                                    .background(JaaymaStyle.ink.opacity(0.045), in: Circle())
                            }
                            .buttonStyle(JaaymaInteractiveButtonStyle())
                            .disabled(pageInfo.current <= 1)
                            .accessibilityLabel("Page précédente")

                            Spacer()

                            VStack(spacing: 2) {
                                Text("PAGE \(pageInfo.current)")
                                    .font(.system(size: 11, weight: .bold, design: .rounded).monospacedDigit())
                                    .tracking(0.8)
                                    .foregroundStyle(JaaymaStyle.ink)
                                    .contentTransition(.numericText())
                                Text("sur \(pageInfo.total)")
                                    .font(.caption2.weight(.medium))
                                    .foregroundStyle(JaaymaStyle.muted)
                            }

                            Spacer()

                            Button {
                                page = min(pageInfo.total, page + 1)
                                Task { await load() }
                            } label: {
                                Image(systemName: "chevron.right")
                                    .font(.system(size: 13, weight: .bold))
                                    .foregroundStyle(pageInfo.current >= pageInfo.total ? JaaymaStyle.muted.opacity(0.35) : JaaymaStyle.green)
                                    .frame(width: 38, height: 38)
                                    .background(JaaymaStyle.ink.opacity(0.045), in: Circle())
                            }
                            .buttonStyle(JaaymaInteractiveButtonStyle())
                            .disabled(pageInfo.current >= pageInfo.total)
                            .accessibilityLabel("Page suivante")
                        }
                        .padding(.horizontal, 9)
                        .padding(.vertical, 7)
                        .background(Color.white, in: Capsule())
                        .overlay(Capsule().stroke(JaaymaStyle.ink.opacity(0.06), lineWidth: 1))
                        .shadow(color: JaaymaStyle.ink.opacity(0.045), radius: 12, x: 0, y: 5)
                        .animation(reduceMotion ? nil : .snappy(duration: 0.22), value: pageInfo.current)
                        .sensoryFeedback(.selection, trigger: page)
                    }
                } else if let errorMessage {
                    loadErrorCard(errorMessage)
                }
            }
            .padding(.horizontal, 20)
            .padding(.vertical, 18)
            .frame(maxWidth: 1100)
            .frame(maxWidth: .infinity)
        }
    }

    @ViewBuilder
    private func content(_ data: AdminSectionData) -> some View {
        switch data {
        case .overview(let value):
            OverviewContent(value: value)
        case .shops(let value):
            ShopListContent(page: value, subscriptionsOnly: false, onUpdate: updateShop)
        case .subscriptions(let value):
            ShopListContent(page: value.shops, subscriptionsOnly: true, metrics: value.metrics, onUpdate: updateShop)
        case .accounts(let value):
            AccountListContent(page: value, onAction: updateAccount)
        case .products(let value):
            ProductModerationContent(
                page: value,
                onSelectSuspectsFilter: productStatus == "SUSPECT" ? nil : {
                    productStatus = "SUSPECT"
                    page = 1
                    Task { await load() }
                },
                onUpdate: updateProduct,
                onDelete: deleteProduct
            )
        case .payments(let value):
            SubscriptionPaymentContent(page: value, onUpdate: updatePayment)
        case .logs(let value):
            AdminLogsContent(value: value, onPurge: purgeLogs)
        case .analytics(let value):
            AnalyticsContent(value: value, token: session.token, onUnauthorized: { session.invalidate() })
        case .notifications(let value):
            NotificationContent(value: value, onSend: sendNotification)
        case .settings(let value):
            SettingsContent(value: value, onChange: updateSetting, onRefresh: { await load(force: true) }, onSendTest: sendWhatsAppTest)
        }
    }

    @ViewBuilder
    private func loadErrorCard(_ message: String) -> some View {
        AdminDashboardPanel(
            title: "Actualisation interrompue",
            subtitle: data == nil ? "Cette page n’a pas pu se charger" : "Les données déjà chargées restent visibles",
            symbol: "wifi.exclamationmark"
        ) {
            loadErrorContent(message)
        }
    }

    private func loadErrorContent(_ message: String) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(message)
                .font(.subheadline)
                .foregroundStyle(JaaymaStyle.muted)
                .fixedSize(horizontal: false, vertical: true)

            Button {
                Task { await load(force: true) }
            } label: {
                Label("Réessayer", systemImage: "arrow.clockwise")
                    .frame(maxWidth: .infinity)
            }
            .buttonStyle(JaaymaPrimaryButtonStyle())
        }
    }

    private var sectionCopy: (eyebrow: String, title: String, subtitle: String) {
        switch section {
        case .shops:
            return ("MARCHANDS", "Boutiques", "Visibilité et activité des vendeurs sur Jaaymaa.")
        case .subscriptions:
            return ("ABONNEMENTS", "Abonnements", "Forfaits actifs, renouvellements et paiements Pro.")
        case .accounts:
            return ("COMMUNAUTÉ", "Les vendeurs", "Comptes et activité des vendeurs sur la plateforme.")
        case .products:
            return ("CATALOGUE", "Produits", "Modère les produits visibles dans le Market.")
        case .payments:
            return ("FINANCES", "Paiements", "Contrôle et validation des abonnements Pro.")
        case .notifications:
            return ("COMMUNICATION", "Notifications", "Annonces envoyées aux vendeurs.")
        case .logs:
            return ("SANTÉ DE LA PLATEFORME", "Logs & incidents", "Surveille les erreurs et les incidents récents.")
        case .settings:
            return ("CONFIGURATION", "Réglages", "État des services et paramètres de Jaaymaa.")
        case .overview:
            return ("INDICATEURS CLÉS", "Vue d’ensemble", "Les indicateurs principaux de la plateforme.")
        case .analytics:
            return ("PERFORMANCE WEB", "Analytics", "Trafic, sources et parcours d’achat.")
        }
    }

    private func load(force: Bool = false) async {
        guard let token = session.token else { return }
        let key = cacheKey
        if !force, let cached = session.cachedSectionData(for: key) {
            activeLoadID = UUID()
            data = cached
            errorMessage = nil
            loading = false
            return
        }
        let loadID = UUID()
        activeLoadID = loadID
        loading = true
        errorMessage = nil
        do {
            let newData = try await AdminAPI.shared.load(
                section,
                token: token,
                page: page,
                query: query,
                filters: requestFilters
            )
            guard activeLoadID == loadID else { return }
            data = newData
            session.cacheSectionData(newData, for: key)
        } catch AdminAPIError.unauthorized {
            guard activeLoadID == loadID else { return }
            session.invalidate()
        } catch AdminAPIError.accessRevoked {
            guard activeLoadID == loadID else { return }
            session.invalidate()
        } catch {
            guard activeLoadID == loadID else { return }
            errorMessage = error.localizedDescription
        }
        if activeLoadID == loadID { loading = false }
    }

    private func scheduleSearch() {
        guard section.isSearchable else { return }
        searchTask?.cancel()
        page = 1
        activeLoadID = UUID()
        data = nil
        errorMessage = nil
        loading = true

        searchTask = Task {
            try? await Task.sleep(for: .milliseconds(300))
            guard !Task.isCancelled else { return }
            await load()
        }
    }

    private func submitSearch() {
        searchTask?.cancel()
        page = 1
        Task { await load() }
    }

    private func updateSetting(_ values: [String: Any]) async throws {
        guard let token = session.token else { throw AdminAPIError.unauthorized }
        try await AdminAPI.shared.updateSettings(token: token, values: values)
        await invalidateAndReload()
    }

    private func updateShop(_ id: String, changes: [String: Any]) async throws {
        guard let token = session.token else { throw AdminAPIError.unauthorized }
        var values = changes
        values["shopId"] = id
        let endpoint = section == .subscriptions ? "subscriptions" : "shops"
        try await AdminAPI.shared.patch(endpoint, token: token, values: values)
        await invalidateAndReload()
    }

    private func updateAccount(_ id: String, action: String) async throws -> AdminAccountActionResult {
        guard let token = session.token else { throw AdminAPIError.unauthorized }
        let result: AdminAccountActionResult = try await AdminAPI.shared.patchResult(
            "accounts",
            token: token,
            values: ["userId": id, "action": action]
        )
        await invalidateAndReload()
        return result
    }

    private func purgeLogs(_ mode: String) async throws -> Int {
        guard let token = session.token else { throw AdminAPIError.unauthorized }
        let result: AdminLogPurgeResult = try await AdminAPI.shared.patchResult(
            "logs",
            token: token,
            values: ["action": "purge", "mode": mode]
        )
        await invalidateAndReload()
        return result.deleted
    }

    private func updateProduct(_ id: String, status: String) async throws {
        guard let token = session.token else { throw AdminAPIError.unauthorized }
        try await AdminAPI.shared.patch("products", token: token, values: ["productId": id, "status": status])
        await invalidateAndReload()
    }

    private func deleteProduct(_ id: String) async throws {
        guard let token = session.token else { throw AdminAPIError.unauthorized }
        try await AdminAPI.shared.patch("products", token: token, values: ["productId": id, "action": "delete"])
        await invalidateAndReload()
    }

    private func updatePayment(_ id: String, action: String) async throws {
        guard let token = session.token else { throw AdminAPIError.unauthorized }
        try await AdminAPI.shared.patch("payments", token: token, values: [
            "paymentId": id,
            "action": action,
        ])
        await invalidateAndReload()
    }

    private func sendNotification(_ values: [String: Any]) async throws {
        guard let token = session.token else { throw AdminAPIError.unauthorized }
        try await AdminAPI.shared.sendNotification(token: token, values: values)
        await invalidateAndReload()
    }

    private func sendWhatsAppTest() async throws -> Bool {
        guard let token = session.token else { throw AdminAPIError.unauthorized }
        return try await AdminAPI.shared.sendWhatsAppTest(token: token)
    }

    private func invalidateAndReload() async {
        session.clearSectionCache()
        await load(force: true)
    }

    private var cacheKey: String {
        let filters = requestFilters
            .filter { !$0.value.isEmpty }
            .sorted { $0.key < $1.key }
            .map { "\($0.key)=\($0.value)" }
            .joined(separator: "&")
        let cleanQuery = query.trimmingCharacters(in: .whitespacesAndNewlines)
        return "\(section.rawValue)|\(page)|\(cleanQuery)|\(filters)"
    }
}

