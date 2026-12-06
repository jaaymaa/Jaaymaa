import SwiftUI

struct AdminLogsContent: View {
    let value: AdminLogs

    private let columns = [GridItem(.adaptive(minimum: 145, maximum: 240), spacing: 10)]

    var body: some View {
        AdminDashboardPanel(title: "Activité récente", subtitle: "Incidents enregistrés sur les dernières 24 heures", symbol: "waveform.path.ecg") {
            LazyVGrid(columns: columns, spacing: 14) {
                MiniStat(
                    title: "Erreurs · 24 h",
                    value: value.stats.errors24h,
                    color: JaaymaStyle.hibiscus,
                    symbol: "xmark.octagon.fill"
                )
                MiniStat(
                    title: "Alertes · 24 h",
                    value: value.stats.warnings24h,
                    color: JaaymaStyle.ink,
                    symbol: "exclamationmark.triangle.fill"
                )
            }
        }

        SectionCard(
            title: "Logs & incidents",
            subtitle: "\(value.total) événement(s) · les plus récents en premier",
            symbol: "exclamationmark.bubble.fill",
            accent: JaaymaStyle.hibiscus
        ) {
            if value.logs.isEmpty {
                Text("Aucun incident enregistré pour ces critères.")
                    .font(.subheadline)
                    .foregroundStyle(JaaymaStyle.muted)
                    .padding(.vertical, 8)
            } else {
                ForEach(value.logs) { entry in
                    VStack(alignment: .leading, spacing: 8) {
                        JaaymaRowDivider(leadingInset: 0)

                        HStack(spacing: 7) {
                            Text(levelLabel(entry.level))
                                .font(.system(size: 9, weight: .heavy))
                                .textCase(.uppercase)
                                .padding(.horizontal, 8)
                                .padding(.vertical, 5)
                                .foregroundStyle(levelColor(entry.level))
                                .background(levelColor(entry.level).opacity(0.12), in: Capsule())

                            Text(categoryLabel(entry.category))
                                .font(.system(size: 9, weight: .bold))
                                .textCase(.uppercase)
                                .padding(.horizontal, 8)
                                .padding(.vertical, 5)
                                .foregroundStyle(JaaymaStyle.ink)
                                .background(JaaymaStyle.ink.opacity(0.07), in: Capsule())

                            Spacer(minLength: 2)

                            Text(formatAdminDate(entry.createdAt))
                                .font(.system(size: 9, weight: .medium))
                                .foregroundStyle(JaaymaStyle.muted)
                                .lineLimit(1)
                                .minimumScaleFactor(0.8)
                        }

                        Text(entry.message)
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(JaaymaStyle.ink)
                            .fixedSize(horizontal: false, vertical: true)

                        if let phone = entry.phone, !phone.isEmpty {
                            Label(phone, systemImage: "phone.fill")
                                .font(.caption2.weight(.medium))
                                .foregroundStyle(JaaymaStyle.muted)
                        }

                        if let details = entry.detailsJson, !details.isEmpty {
                            Text(details)
                                .font(.system(size: 10, weight: .regular, design: .monospaced))
                                .foregroundStyle(JaaymaStyle.muted)
                                .lineLimit(4)
                                .textSelection(.enabled)
                                .padding(9)
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .background(JaaymaStyle.ink.opacity(0.045), in: RoundedRectangle(cornerRadius: 10))
                        }
                    }
                    .padding(.vertical, 3)
                }
            }
        }
    }

    private func levelLabel(_ level: String) -> String {
        switch level {
        case "error": return "Erreur"
        case "warn": return "Alerte"
        default: return "Info"
        }
    }

    private func levelColor(_ level: String) -> Color {
        switch level {
        case "error": return JaaymaStyle.hibiscus
        case "warn": return Color(red: 0.58, green: 0.36, blue: 0.02)
        default: return JaaymaStyle.muted
        }
    }

    private func categoryLabel(_ category: String) -> String {
        switch category {
        case "admin": return "Admin"
        case "auth": return "Auth & OTP"
        case "whatsapp": return "WhatsApp"
        case "product": return "Produits"
        case "upload": return "Upload R2"
        case "order": return "Commandes"
        case "system": return "Système"
        default: return category
        }
    }
}
