import Charts
import SwiftUI

private struct AnalyticsRankedRow: Identifiable {
    let id: String
    let title: String
    let detail: String
    let value: Int
    let valueLabel: String
}

struct AnalyticsContent: View {
    let value: AdminAnalytics
    let token: String?
    let onUnauthorized: () -> Void
    @State private var realtime: AdminAnalyticsRealtime?
    @State private var isRefreshingRealtime = false

    private let twoColumns = [GridItem(.flexible(), spacing: 14), GridItem(.flexible(), spacing: 14)]

    var body: some View {
        Group {
            if value.status == "ready", let current = value.current {
            VStack(alignment: .leading, spacing: 17) {
                heading
                trafficSummary(current)
                realtimePanel

                if let trend = value.trend, !trend.isEmpty {
                    AnalyticsTrendPanel(points: trend)
                }

                commerceSummary(current)
                engagementSummary(current)

                if let channels = value.channels, !channels.isEmpty {
                    AnalyticsRankedPanel(
                        title: "D’où viennent les visites",
                        subtitle: "Canaux qui génèrent des sessions",
                        symbol: "arrow.triangle.branch",
                        rows: channels.map {
                            AnalyticsRankedRow(
                                id: $0.name,
                                title: channelLabel($0.name),
                                detail: "\($0.users) visiteurs",
                                value: $0.sessions,
                                valueLabel: "sessions"
                            )
                        }
                    )
                }

                if let pages = value.topPages, !pages.isEmpty {
                    AnalyticsRankedPanel(
                        title: "Pages les plus consultées",
                        subtitle: "Les contenus qui retiennent l’attention",
                        symbol: "doc.text.magnifyingglass",
                        rows: pages.map {
                            AnalyticsRankedRow(
                                id: $0.path,
                                title: $0.title.isEmpty ? $0.path : $0.title,
                                detail: $0.path,
                                value: $0.views,
                                valueLabel: "vues"
                            )
                        }
                    )
                }

                purchaseJourney()

                if let products = value.products, !products.isEmpty {
                    AnalyticsRankedPanel(
                        title: "Produits les plus consultés",
                        subtitle: "Vues, ajouts au panier et achats",
                        symbol: "shippingbox.fill",
                        rows: products.map {
                            AnalyticsRankedRow(
                                id: $0.name,
                                title: $0.name,
                                detail: "\($0.addedToCart) paniers · \($0.purchases) achats · \(formatFcfa(Int($0.revenue)))",
                                value: $0.views,
                                valueLabel: "vues"
                            )
                        }
                    )
                }

                moreBreakdowns
            }
            .animation(.snappy(duration: 0.25), value: current.activeUsers)
            } else {
                AdminDashboardPanel(
                    title: value.status == "setup_required" ? "Analytics à configurer" : "Analytics indisponible",
                    subtitle: "Google Analytics",
                    symbol: "chart.xyaxis.line"
                ) {
                    Text(value.message ?? "Vérifie la configuration de Google Analytics dans les réglages de la plateforme.")
                        .font(.subheadline)
                        .foregroundStyle(JaaymaStyle.muted)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
        }
        .task(id: token) {
            guard token != nil, value.status == "ready" else { return }
            await refreshRealtime()
            while !Task.isCancelled {
                try? await Task.sleep(for: .seconds(30))
                guard !Task.isCancelled else { break }
                await refreshRealtime()
            }
        }
    }

    private var realtimePanel: some View {
        AdminDashboardPanel(title: "En temps réel", subtitle: "Audience des 30 dernières minutes", symbol: "dot.radiowaves.left.and.right") {
            HStack(spacing: 8) {
                Circle()
                    .fill(realtime?.status == "ready" ? JaaymaStyle.green : JaaymaStyle.muted)
                    .frame(width: 8, height: 8)
                Text(realtime?.status == "ready" ? "Actualisation automatique · 30 s" : "Données de fréquentation en direct")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(JaaymaStyle.muted)
                Spacer(minLength: 3)
                Button {
                    Task { await refreshRealtime() }
                } label: {
                    if isRefreshingRealtime {
                        ProgressView().tint(JaaymaStyle.green)
                    } else {
                        Image(systemName: "arrow.clockwise")
                            .font(.system(size: 13, weight: .bold))
                            .foregroundStyle(JaaymaStyle.green)
                    }
                }
                .frame(width: 34, height: 34)
                .background(JaaymaStyle.green.opacity(0.1), in: Circle())
                .disabled(isRefreshingRealtime)
                .accessibilityLabel("Actualiser les données en temps réel")
            }

            if let realtime, realtime.status == "ready" {
                LazyVGrid(columns: twoColumns, alignment: .leading, spacing: 13) {
                    DashboardMetric(
                        title: "Visiteurs actifs",
                        value: "\(realtime.activeUsers ?? 0)",
                        detail: "30 dernières minutes",
                        detailTint: JaaymaStyle.green,
                        symbol: "person.fill",
                        accent: JaaymaStyle.green
                    )
                    DashboardMetric(
                        title: "Pages vues",
                        value: "\(realtime.views ?? 0)",
                        detail: "30 dernières minutes",
                        detailTint: JaaymaStyle.ink,
                        symbol: "eye.fill",
                        accent: JaaymaStyle.sun
                    )
                }

                if let pages = realtime.pages, !pages.isEmpty {
                    VStack(alignment: .leading, spacing: 9) {
                        Text("Pages consultées maintenant")
                            .font(.caption.weight(.bold))
                            .foregroundStyle(JaaymaStyle.ink)
                        ForEach(pages.prefix(5)) { page in
                            HStack(spacing: 8) {
                                Text(page.title.isEmpty ? "Page sans titre" : page.title)
                                    .font(.caption.weight(.semibold))
                                    .foregroundStyle(JaaymaStyle.ink)
                                    .lineLimit(1)
                                Spacer(minLength: 4)
                                Text("\(page.views) vues · \(page.users) actifs")
                                    .font(.system(size: 9, weight: .medium).monospacedDigit())
                                    .foregroundStyle(JaaymaStyle.muted)
                                    .lineLimit(1)
                            }
                        }
                    }
                    .padding(.top, 3)
                }

                if let generatedAt = realtime.generatedAt {
                    Text("Actualisé à \(formatAdminDate(generatedAt))")
                        .font(.system(size: 9, weight: .medium))
                        .foregroundStyle(JaaymaStyle.muted)
                }
            } else {
                Text(realtime?.message ?? (isRefreshingRealtime ? "Chargement des données en temps réel…" : "Les données en temps réel sont indisponibles."))
                    .font(.caption)
                    .foregroundStyle(JaaymaStyle.muted)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
    }

    private func refreshRealtime() async {
        guard let token, !isRefreshingRealtime else { return }
        isRefreshingRealtime = true
        defer { isRefreshingRealtime = false }
        do {
            realtime = try await AdminAPI.shared.getRealtimeAnalytics(token: token)
        } catch AdminAPIError.unauthorized {
            onUnauthorized()
        } catch AdminAPIError.accessRevoked {
            onUnauthorized()
        } catch {
            realtime = AdminAnalyticsRealtime(
                status: "connection_error",
                generatedAt: nil,
                activeUsers: nil,
                views: nil,
                pages: nil,
                message: error.localizedDescription
            )
        }
    }

    private var heading: some View {
        AdminPageHeading(
            eyebrow: "PERFORMANCE WEB",
            title: "Analytics",
            subtitle: "Le trafic, les sources et le parcours d’achat."
        )
    }

    private func trafficSummary(_ current: AnalyticsMetrics) -> some View {
        AdminDashboardPanel(title: "Audience", subtitle: "\(value.rangeDays ?? 28) derniers jours · comparaison avec la période précédente", symbol: "person.2.fill") {
            LazyVGrid(columns: twoColumns, alignment: .leading, spacing: 17) {
                DashboardMetric(
                    title: "Visiteurs uniques",
                    value: "\(current.activeUsers)",
                    detail: changeLabel(current.activeUsers, previous: value.previous?.activeUsers),
                    detailTint: changeTint(current.activeUsers, previous: value.previous?.activeUsers),
                    symbol: "person.fill",
                    accent: JaaymaStyle.green
                )
                DashboardMetric(
                    title: "Sessions",
                    value: "\(current.sessions)",
                    detail: changeLabel(current.sessions, previous: value.previous?.sessions),
                    detailTint: changeTint(current.sessions, previous: value.previous?.sessions),
                    symbol: "waveform.path",
                    accent: JaaymaStyle.ink
                )
                DashboardMetric(
                    title: "Nouveaux visiteurs",
                    value: "\(current.newUsers)",
                    detail: changeLabel(current.newUsers, previous: value.previous?.newUsers),
                    detailTint: changeTint(current.newUsers, previous: value.previous?.newUsers),
                    symbol: "person.badge.plus",
                    accent: JaaymaStyle.hibiscus
                )
                DashboardMetric(
                    title: "Pages vues",
                    value: "\(current.pageViews)",
                    detail: changeLabel(current.pageViews, previous: value.previous?.pageViews),
                    detailTint: changeTint(current.pageViews, previous: value.previous?.pageViews),
                    symbol: "eye.fill",
                    accent: JaaymaStyle.green
                )
            }
        }
    }

    private func commerceSummary(_ current: AnalyticsMetrics) -> some View {
        AdminDashboardPanel(title: "Achats mesurés", subtitle: "Événements e-commerce reçus par GA4", symbol: "cart.fill") {
            HStack(alignment: .center, spacing: 12) {
                VStack(alignment: .leading, spacing: 3) {
                    Text("ACHATS")
                        .font(.system(size: 9, weight: .bold, design: .rounded))
                        .tracking(0.9)
                        .foregroundStyle(JaaymaStyle.muted)
                    Text("\(current.purchases)")
                        .font(.system(size: 31, weight: .bold, design: .rounded).monospacedDigit())
                        .foregroundStyle(JaaymaStyle.ink)
                        .contentTransition(.numericText())
                    Text(changeLabel(current.purchases, previous: value.previous?.purchases))
                        .font(.caption2.weight(.medium))
                        .foregroundStyle(JaaymaStyle.muted)
                }
                Spacer(minLength: 4)
                Rectangle().fill(JaaymaStyle.ink.opacity(0.08)).frame(width: 1, height: 56)
                Spacer(minLength: 4)
                VStack(alignment: .trailing, spacing: 4) {
                    Text("CHIFFRE D’AFFAIRES")
                        .font(.system(size: 9, weight: .bold, design: .rounded))
                        .tracking(0.7)
                        .foregroundStyle(JaaymaStyle.muted)
                    Text(formatFcfa(Int(current.revenue)))
                        .font(.system(size: 19, weight: .bold, design: .rounded).monospacedDigit())
                        .foregroundStyle(JaaymaStyle.green)
                        .lineLimit(1)
                        .minimumScaleFactor(0.7)
                    Text("Mesure Analytics")
                        .font(.system(size: 10, weight: .medium))
                        .foregroundStyle(JaaymaStyle.muted)
                }
            }
            .padding(14)
            .background(JaaymaStyle.paper, in: RoundedRectangle(cornerRadius: 17, style: .continuous))
        }
    }

    private func engagementSummary(_ current: AnalyticsMetrics) -> some View {
        let percent = engagementPercent(current.engagementRate)
        return AdminDashboardPanel(title: "Qualité des visites", subtitle: "Engagement et durée des sessions", symbol: "waveform.path.ecg") {
            HStack(spacing: 17) {
                ZStack {
                    Circle().stroke(JaaymaStyle.ink.opacity(0.07), lineWidth: 8)
                    Circle()
                        .trim(from: 0, to: min(1, max(0, percent / 100)))
                        .stroke(
                            AngularGradient(colors: [JaaymaStyle.green, JaaymaStyle.sun], center: .center, startAngle: .degrees(0), endAngle: .degrees(270)),
                            style: StrokeStyle(lineWidth: 8, lineCap: .round)
                        )
                        .rotationEffect(.degrees(-90))
                    VStack(spacing: 0) {
                        Text("\(percent.formatted(.number.precision(.fractionLength(0))))%")
                            .font(.system(size: 16, weight: .bold, design: .rounded).monospacedDigit())
                            .foregroundStyle(JaaymaStyle.ink)
                        Text("engagés")
                            .font(.system(size: 8, weight: .medium))
                            .foregroundStyle(JaaymaStyle.muted)
                    }
                }
                .frame(width: 68, height: 68)

                VStack(alignment: .leading, spacing: 9) {
                    HStack {
                        Label("Sessions engagées", systemImage: "checkmark.circle.fill")
                            .foregroundStyle(JaaymaStyle.muted)
                        Spacer(minLength: 5)
                        Text("\(current.engagedSessions)")
                            .foregroundStyle(JaaymaStyle.ink)
                    }
                    HStack {
                        Label("Événements suivis", systemImage: "sparkles")
                            .foregroundStyle(JaaymaStyle.muted)
                        Spacer(minLength: 5)
                        Text("\(current.eventCount)")
                            .foregroundStyle(JaaymaStyle.ink)
                    }
                    HStack {
                        Label("Durée moyenne", systemImage: "clock")
                            .foregroundStyle(JaaymaStyle.muted)
                        Spacer(minLength: 5)
                        Text(durationLabel(current.averageSessionDuration))
                            .foregroundStyle(JaaymaStyle.ink)
                    }
                }
                .font(.system(size: 10, weight: .semibold))
            }
        }
    }

    private func purchaseJourney() -> some View {
        let products = value.products ?? []
        let views = products.reduce(0) { $0 + $1.views }
        let carts = products.reduce(0) { $0 + $1.addedToCart }
        let itemPurchases = products.reduce(0) { $0 + $1.purchases }
        let maxValue = max(max(max(views, carts), itemPurchases), 1)

        return AdminDashboardPanel(title: "Parcours d’achat", subtitle: "Interactions sur les 8 produits les plus consultés", symbol: "arrow.down.right.and.arrow.up.left") {
            VStack(spacing: 15) {
                FunnelMetric(title: "Vues de ces produits", value: views, total: maxValue, tint: JaaymaStyle.green)
                FunnelMetric(title: "Ajouts au panier", value: carts, total: maxValue, tint: JaaymaStyle.sun)
                FunnelMetric(title: "Articles achetés", value: itemPurchases, total: maxValue, tint: JaaymaStyle.hibiscus)
            }
        }
    }

    private var moreBreakdowns: some View {
        DisclosureGroup {
            VStack(spacing: 14) {
                if let countries = value.countries, !countries.isEmpty {
                    AnalyticsRankedPanel(
                        title: "Pays des visiteurs",
                        subtitle: "Répartition géographique",
                        symbol: "globe.africa.fill",
                        rows: countries.map {
                            AnalyticsRankedRow(id: $0.name, title: $0.name, detail: "\($0.sessions) sessions", value: $0.users, valueLabel: "visiteurs")
                        }
                    )
                }
                if let devices = value.devices, !devices.isEmpty {
                    AnalyticsDevicePanel(devices: devices)
                }
                if let landingPages = value.landingPages, !landingPages.isEmpty {
                    AnalyticsRankedPanel(
                        title: "Pages d’entrée",
                        subtitle: "Première page des visites",
                        symbol: "rectangle.portrait.and.arrow.right",
                        rows: landingPages.map {
                            AnalyticsRankedRow(id: $0.path, title: $0.path, detail: "\($0.users) visiteurs", value: $0.sessions, valueLabel: "sessions")
                        }
                    )
                }
                if let events = value.events, !events.isEmpty {
                    AnalyticsRankedPanel(
                        title: "Événements suivis",
                        subtitle: "Actions mesurées par Google Analytics",
                        symbol: "sparkles",
                        rows: events.map {
                            AnalyticsRankedRow(id: $0.name, title: $0.name, detail: "\($0.users) visiteurs", value: $0.count, valueLabel: "événements")
                        }
                    )
                }
            }
            .padding(.top, 13)
        } label: {
            HStack(spacing: 10) {
                Image(systemName: "slider.horizontal.3")
                    .foregroundStyle(JaaymaStyle.green)
                VStack(alignment: .leading, spacing: 2) {
                    Text("Explorer les autres rapports")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(JaaymaStyle.ink)
                    Text("Pays, appareils, pages d’entrée et événements")
                        .font(.caption2)
                        .foregroundStyle(JaaymaStyle.muted)
                }
                Spacer(minLength: 4)
            }
        }
        .tint(JaaymaStyle.green)
        .padding(16)
        .background(.white, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).stroke(JaaymaStyle.ink.opacity(0.065), lineWidth: 1))
    }

    private func changeLabel(_ current: Int, previous: Int?) -> String {
        guard let previous else { return "Sur la période" }
        guard previous > 0 else { return current > 0 ? "Nouveau sur la période" : "Stable" }
        let change = (Double(current - previous) / Double(previous)) * 100
        let sign = change > 0 ? "+" : ""
        return "\(sign)\(change.formatted(.number.precision(.fractionLength(0))))% vs période précédente"
    }

    private func changeTint(_ current: Int, previous: Int?) -> Color {
        guard let previous else { return JaaymaStyle.muted }
        return current >= previous ? JaaymaStyle.green : JaaymaStyle.hibiscus
    }

    private func engagementPercent(_ rate: Double) -> Double {
        min(100, max(0, rate <= 1 ? rate * 100 : rate))
    }

    private func durationLabel(_ seconds: Double) -> String {
        let totalSeconds = max(0, Int(seconds.rounded()))
        let minutes = totalSeconds / 60
        let remainder = totalSeconds % 60
        return minutes > 0 ? "\(minutes) min \(remainder) s" : "\(remainder) s"
    }

    private func channelLabel(_ channel: String) -> String {
        switch channel.lowercased() {
        case "organic search": return "Recherche naturelle"
        case "direct": return "Accès direct"
        case "organic social": return "Réseaux sociaux"
        case "referral": return "Sites référents"
        case "email": return "E-mail"
        case "paid search": return "Publicité · recherche"
        case "unassigned": return "Non attribué"
        default: return channel.capitalized
        }
    }
}

private struct AnalyticsTrendPanel: View {
    let points: [AnalyticsTrendPoint]

    private var maximum: Int {
        max(max(points.map(\.sessions).max() ?? 0, points.map(\.activeUsers).max() ?? 0), 1)
    }

    var body: some View {
        AdminDashboardPanel(title: "Trafic au fil du temps", subtitle: "Sessions et visiteurs par jour", symbol: "chart.xyaxis.line") {
            HStack(spacing: 14) {
                legendDot("Sessions", color: JaaymaStyle.green)
                legendDot("Visiteurs", color: Color(red: 0.72, green: 0.48, blue: 0.06))
                Spacer()
                if let last = points.last {
                    Text("\(last.sessions) sessions · dernier jour")
                        .font(.system(size: 9, weight: .semibold))
                        .foregroundStyle(JaaymaStyle.muted)
                        .lineLimit(1)
                }
            }

            Chart {
                ForEach(points) { point in
                    AreaMark(
                        x: .value("Jour", point.date),
                        yStart: .value("Base", 0),
                        yEnd: .value("Sessions", point.sessions)
                    )
                    .foregroundStyle(LinearGradient(
                        colors: [JaaymaStyle.green.opacity(0.18), JaaymaStyle.green.opacity(0.015)],
                        startPoint: .top,
                        endPoint: .bottom
                    ))
                    .interpolationMethod(.catmullRom)

                    LineMark(
                        x: .value("Jour", point.date),
                        y: .value("Sessions", point.sessions),
                        series: .value("Série", "Sessions")
                    )
                    .foregroundStyle(JaaymaStyle.green)
                    .lineStyle(StrokeStyle(lineWidth: 2.8, lineCap: .round))
                    .interpolationMethod(.catmullRom)

                    LineMark(
                        x: .value("Jour", point.date),
                        y: .value("Visiteurs", point.activeUsers),
                        series: .value("Série", "Visiteurs")
                    )
                    .foregroundStyle(Color(red: 0.72, green: 0.48, blue: 0.06))
                    .lineStyle(StrokeStyle(lineWidth: 2, lineCap: .round, dash: [5, 3]))
                    .interpolationMethod(.catmullRom)
                }
            }
            .chartYScale(domain: 0...Double(maximum))
            .chartXAxis(.hidden)
            .chartYAxis {
                AxisMarks(position: .leading, values: .automatic(desiredCount: 4)) { _ in
                    AxisGridLine(stroke: StrokeStyle(lineWidth: 0.7, dash: [3, 3]))
                        .foregroundStyle(JaaymaStyle.ink.opacity(0.1))
                    AxisValueLabel()
                        .foregroundStyle(JaaymaStyle.muted)
                }
            }
            .frame(height: 192)
            .accessibilityLabel("Graphique des sessions et visiteurs sur \(points.count) jours")

            if let first = points.first, let last = points.last {
                HStack {
                    Text(shortDate(first.date))
                    Spacer()
                    Text("\(points.count) jours")
                    Spacer()
                    Text(shortDate(last.date))
                }
                .font(.system(size: 9, weight: .medium, design: .rounded).monospacedDigit())
                .foregroundStyle(JaaymaStyle.muted)
            }
        }
    }

    private func legendDot(_ title: String, color: Color) -> some View {
        HStack(spacing: 6) {
            Circle().fill(color).frame(width: 7, height: 7)
            Text(title).font(.system(size: 9, weight: .semibold)).foregroundStyle(JaaymaStyle.muted)
        }
    }

    private func shortDate(_ value: String) -> String {
        value.count >= 10 ? String(value.suffix(5)).replacingOccurrences(of: "-", with: "/") : value
    }
}

private struct AnalyticsRankedPanel: View {
    let title: String
    let subtitle: String
    let symbol: String
    let rows: [AnalyticsRankedRow]

    private var maximum: Double { Double(max(rows.map(\.value).max() ?? 1, 1)) }

    var body: some View {
        AdminDashboardPanel(title: title, subtitle: subtitle, symbol: symbol) {
            if rows.isEmpty {
                Text("Les données apparaîtront après les premières visites.")
                    .font(.subheadline)
                    .foregroundStyle(JaaymaStyle.muted)
            } else {
                VStack(spacing: 13) {
                    ForEach(0..<min(rows.count, 6), id: \.self) { index in
                        let row = rows[index]
                        VStack(alignment: .leading, spacing: 7) {
                            HStack(alignment: .top, spacing: 9) {
                                Text(String(format: "%02d", index + 1))
                                    .font(.system(size: 9, weight: .bold, design: .rounded).monospacedDigit())
                                    .foregroundStyle(index == 0 ? JaaymaStyle.green : JaaymaStyle.muted)
                                    .frame(width: 23, height: 22)
                                    .background(index == 0 ? JaaymaStyle.green.opacity(0.09) : JaaymaStyle.ink.opacity(0.045), in: Circle())

                                VStack(alignment: .leading, spacing: 3) {
                                    Text(row.title)
                                        .font(.system(size: 12, weight: .semibold))
                                        .foregroundStyle(JaaymaStyle.ink)
                                        .lineLimit(1)
                                    Text(row.detail)
                                        .font(.system(size: 9, weight: .medium))
                                        .foregroundStyle(JaaymaStyle.muted)
                                        .lineLimit(1)
                                }
                                Spacer(minLength: 4)
                                VStack(alignment: .trailing, spacing: 2) {
                                    Text("\(row.value)")
                                        .font(.system(size: 13, weight: .semibold, design: .rounded).monospacedDigit())
                                        .foregroundStyle(JaaymaStyle.ink)
                                    Text(row.valueLabel)
                                        .font(.system(size: 8, weight: .medium))
                                        .foregroundStyle(JaaymaStyle.muted)
                                }
                            }

                            GeometryReader { geometry in
                                Capsule()
                                    .fill(JaaymaStyle.ink.opacity(0.055))
                                    .overlay(alignment: .leading) {
                                        Capsule()
                                            .fill(index == 0 ? JaaymaStyle.green.gradient : JaaymaStyle.sun.gradient)
                                            .frame(width: geometry.size.width * CGFloat(min(1, Double(row.value) / maximum)))
                                    }
                            }
                            .frame(height: 4)
                            .padding(.leading, 31)
                        }
                    }
                }
            }
        }
    }
}

private struct FunnelMetric: View {
    let title: String
    let value: Int
    let total: Int
    let tint: Color

    private var progress: Double {
        guard total > 0 else { return 0 }
        return min(1, Double(value) / Double(total))
    }

    var body: some View {
        HStack(spacing: 11) {
            Text(title)
                .font(.caption.weight(.medium))
                .foregroundStyle(JaaymaStyle.muted)
                .frame(width: 138, alignment: .leading)
            GeometryReader { geometry in
                Capsule()
                    .fill(JaaymaStyle.ink.opacity(0.055))
                    .overlay(alignment: .leading) {
                        Capsule().fill(tint.gradient).frame(width: geometry.size.width * CGFloat(progress))
                    }
            }
            .frame(height: 7)
            Text("\(value)")
                .font(.caption.weight(.semibold).monospacedDigit())
                .foregroundStyle(JaaymaStyle.ink)
                .frame(minWidth: 32, alignment: .trailing)
        }
    }
}

private struct AnalyticsDevicePanel: View {
    let devices: [AnalyticsBreakdown]

    var body: some View {
        AdminDashboardPanel(title: "Appareils", subtitle: "Répartition des visiteurs", symbol: "iphone.gen3") {
            Chart(Array(devices.prefix(5))) { device in
                SectorMark(
                    angle: .value("Visiteurs", max(device.users, 1)),
                    innerRadius: .ratio(0.62),
                    angularInset: 2
                )
                .foregroundStyle(by: .value("Appareil", device.name.capitalized))
                .cornerRadius(4)
            }
            .chartLegend(position: .bottom, alignment: .leading, spacing: 12)
            .chartForegroundStyleScale(
                domain: Array(devices.prefix(5).map { $0.name.capitalized }),
                range: [JaaymaStyle.green, JaaymaStyle.sun, JaaymaStyle.hibiscus, JaaymaStyle.ink, JaaymaStyle.muted]
            )
            .frame(height: 190)
        }
    }
}
