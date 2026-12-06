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

    private let columns = [GridItem(.adaptive(minimum: 145, maximum: 250), spacing: 10)]

    var body: some View {
        if value.status == "ready", let current = value.current {
            let previous = value.previous
            let productRows = value.products ?? []
            let productViews = productRows.reduce(0) { $0 + $1.views }
            let cartAdds = productRows.reduce(0) { $0 + $1.addedToCart }

            LazyVGrid(columns: columns, spacing: 10) {
                MetricTile(
                    title: "Visiteurs",
                    value: "\(current.activeUsers)",
                    note: comparison(current.activeUsers, previous?.activeUsers, fallback: "Sur \(value.rangeDays ?? 28) jours"),
                    symbol: "person.fill",
                    tint: JaaymaStyle.sun
                )
                MetricTile(
                    title: "Nouveaux visiteurs",
                    value: "\(current.newUsers)",
                    note: comparison(current.newUsers, previous?.newUsers, fallback: "Sur la période"),
                    symbol: "person.badge.plus",
                    tint: Color(red: 246 / 255, green: 195 / 255, blue: 210 / 255)
                )
                MetricTile(
                    title: "Sessions",
                    value: "\(current.sessions)",
                    note: comparison(current.sessions, previous?.sessions, fallback: "Sur la période"),
                    symbol: "waveform.path",
                    tint: Color(red: 207 / 255, green: 239 / 255, blue: 230 / 255)
                )
                MetricTile(
                    title: "Pages vues",
                    value: "\(current.pageViews)",
                    note: comparison(current.pageViews, previous?.pageViews, fallback: "Toutes pages confondues"),
                    symbol: "eye.fill",
                    tint: Color(red: 220 / 255, green: 229 / 255, blue: 1)
                )
                MetricTile(
                    title: "Commandes GA4",
                    value: "\(current.purchases)",
                    note: formatFcfa(Int(current.revenue)),
                    symbol: "cart.fill",
                    tint: JaaymaStyle.sun
                )
            }

            SectionCard(
                title: "Engagement",
                subtitle: "Qualité des visites sur la période",
                symbol: "waveform.path.ecg",
                accent: JaaymaStyle.green
            ) {
                HStack(spacing: 10) {
                    MiniStat(title: "Sessions engagées", value: current.engagedSessions, color: JaaymaStyle.green)
                    MiniStat(title: "Événements", value: current.eventCount, color: JaaymaStyle.ink)
                }
                HStack {
                    Text("Taux d’engagement")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(JaaymaStyle.muted)
                    Spacer()
                    Text("\(current.engagementRate.formatted(.number.precision(.fractionLength(1)))) %")
                        .font(.subheadline.weight(.bold).monospacedDigit())
                        .foregroundStyle(JaaymaStyle.ink)
                }
                HStack {
                    Text("Durée moyenne d’une session")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(JaaymaStyle.muted)
                    Spacer()
                    Text(durationLabel(current.averageSessionDuration))
                        .font(.subheadline.weight(.bold).monospacedDigit())
                        .foregroundStyle(JaaymaStyle.ink)
                }
            }

            if let trend = value.trend, !trend.isEmpty {
                let maximumSessions = Double(max(trend.map(\.sessions).max() ?? 1, 1))
                SectionCard(
                    title: "Audience et sessions",
                    subtitle: "Tendance quotidienne · \(trend.count) jours",
                    symbol: "chart.xyaxis.line",
                    accent: JaaymaStyle.hibiscus
                ) {
                    ForEach(Array(trend.suffix(14))) { point in
                        VStack(alignment: .leading, spacing: 5) {
                            HStack {
                                Text(point.date)
                                    .font(.caption2.weight(.semibold))
                                    .foregroundStyle(JaaymaStyle.muted)
                                Spacer()
                                Text("\(point.activeUsers) visiteurs · \(point.sessions) sessions")
                                    .font(.caption2.weight(.bold).monospacedDigit())
                                    .foregroundStyle(JaaymaStyle.ink)
                            }
                            ProgressView(value: Double(point.sessions), total: maximumSessions)
                                .tint(JaaymaStyle.green)
                        }
                    }
                }
            }

            let topPages = (value.topPages ?? []).map {
                AnalyticsRankedRow(
                    id: $0.path,
                    title: $0.title.isEmpty ? $0.path : $0.title,
                    detail: $0.path,
                    value: $0.views,
                    valueLabel: "vues · \($0.users) visiteurs"
                )
            }
            AnalyticsRankedCard(title: "Pages les plus consultées", subtitle: "Popularité du contenu", symbol: "chart.bar.xaxis", accent: JaaymaStyle.mist, rows: topPages)

            let channelRows = (value.channels ?? []).map {
                AnalyticsRankedRow(id: $0.name, title: channelLabel($0.name), detail: "\($0.users) visiteurs", value: $0.sessions, valueLabel: "sessions")
            }
            AnalyticsRankedCard(title: "Canaux d’acquisition", subtitle: "Origine des visites", symbol: "arrow.triangle.branch", accent: JaaymaStyle.sun, rows: channelRows)

            let countryRows = (value.countries ?? []).map {
                AnalyticsRankedRow(id: $0.name, title: $0.name, detail: "\($0.sessions) sessions", value: $0.users, valueLabel: "visiteurs")
            }
            AnalyticsRankedCard(title: "Pays des visiteurs", subtitle: "Répartition géographique", symbol: "globe.africa.fill", accent: JaaymaStyle.green, rows: countryRows)

            let deviceRows = (value.devices ?? []).map {
                AnalyticsRankedRow(id: $0.name, title: $0.name.capitalized, detail: "\($0.sessions) sessions", value: $0.users, valueLabel: "visiteurs")
            }
            AnalyticsRankedCard(title: "Appareils", subtitle: "Téléphone, tablette et ordinateur", symbol: "iphone.gen3", accent: JaaymaStyle.mist, rows: deviceRows)

            let landingPageRows = (value.landingPages ?? []).map {
                AnalyticsRankedRow(id: $0.path, title: $0.path, detail: "\($0.users) visiteurs", value: $0.sessions, valueLabel: "sessions")
            }
            AnalyticsRankedCard(title: "Pages d’entrée", subtitle: "Première page des visites", symbol: "rectangle.portrait.and.arrow.right", accent: JaaymaStyle.sun, rows: landingPageRows)

            let eventRows = (value.events ?? []).map {
                AnalyticsRankedRow(id: $0.name, title: $0.name, detail: "\($0.users) visiteurs", value: $0.count, valueLabel: "événements")
            }
            AnalyticsRankedCard(title: "Événements suivis", subtitle: "Actions mesurées par Google Analytics", symbol: "sparkles", accent: JaaymaStyle.hibiscus, rows: eventRows)

            SectionCard(
                title: "Du produit à la commande",
                subtitle: "Parcours d’achat mesuré par GA4",
                symbol: "cart.fill",
                accent: JaaymaStyle.green
            ) {
                FunnelStep(title: "Fiches produit consultées", value: productViews, maximum: productViews, color: JaaymaStyle.green)
                FunnelStep(title: "Ajouts au panier", value: cartAdds, maximum: productViews, color: JaaymaStyle.hibiscus)
                FunnelStep(title: "Achats confirmés", value: current.purchases, maximum: productViews, color: JaaymaStyle.sun)
            }

            let productAnalyticsRows = productRows.map {
                AnalyticsRankedRow(
                    id: $0.name,
                    title: $0.name,
                    detail: "\($0.views) vues · \($0.addedToCart) paniers · \($0.purchases) achats · \(formatFcfa(Int($0.revenue)))",
                    value: $0.views,
                    valueLabel: "vues"
                )
            }
            AnalyticsRankedCard(title: "Produits les plus consultés", subtitle: "Vues, paniers et achats", symbol: "shippingbox.fill", accent: JaaymaStyle.sun, rows: productAnalyticsRows)
        } else {
            InfoCard(
                title: value.status == "setup_required" ? "Analytics à configurer" : "Analytics indisponible",
                detail: value.message ?? "Vérifie la configuration de Google Analytics dans les réglages de la plateforme.",
                symbol: "chart.bar.xaxis"
            )
        }
    }

    private func comparison(_ current: Int, _ previous: Int?, fallback: String) -> String {
        guard let previous else { return fallback }
        return "vs \(previous) période précédente"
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

private struct AnalyticsRankedCard: View {
    let title: String
    let subtitle: String
    let symbol: String
    let accent: Color
    let rows: [AnalyticsRankedRow]

    private var maximum: Double { Double(max(rows.map(\.value).max() ?? 1, 1)) }

    var body: some View {
        SectionCard(title: title, subtitle: subtitle, symbol: symbol, accent: accent) {
            if rows.isEmpty {
                Text("Les données apparaîtront après les premières visites.")
                    .font(.subheadline)
                    .foregroundStyle(JaaymaStyle.muted)
            } else {
                ForEach(rows) { row in
                    VStack(alignment: .leading, spacing: 5) {
                        HStack(alignment: .top, spacing: 8) {
                            VStack(alignment: .leading, spacing: 3) {
                                Text(row.title)
                                    .font(.subheadline.weight(.bold))
                                    .foregroundStyle(JaaymaStyle.ink)
                                    .lineLimit(1)
                                Text(row.detail)
                                    .font(.caption2)
                                    .foregroundStyle(JaaymaStyle.muted)
                                    .lineLimit(2)
                            }
                            Spacer(minLength: 4)
                            Text("\(row.value) \(row.valueLabel)")
                                .font(.caption.weight(.bold).monospacedDigit())
                                .foregroundStyle(JaaymaStyle.ink)
                                .multilineTextAlignment(.trailing)
                        }
                        ProgressView(value: Double(row.value), total: maximum)
                            .tint(accent)
                    }
                    .padding(.vertical, 4)
                }
            }
        }
    }
}

private struct FunnelStep: View {
    let title: String
    let value: Int
    let maximum: Int
    let color: Color

    var body: some View {
        VStack(alignment: .leading, spacing: 5) {
            HStack {
                Text(title)
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(JaaymaStyle.muted)
                Spacer()
                Text("\(value)")
                    .font(.caption.weight(.bold).monospacedDigit())
                    .foregroundStyle(JaaymaStyle.ink)
            }
            ProgressView(value: Double(value), total: Double(max(maximum, 1)))
                .tint(color)
        }
    }
}
