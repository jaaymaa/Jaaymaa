import SwiftUI

struct AdminLogsContent: View {
    let value: AdminLogs
    let onPurge: (String) async throws -> Int
    @State private var purgeMode: String?
    @State private var isConfirmingPurge = false
    @State private var isPurging = false
    @State private var purgeMessage: String?

    private let columns = [GridItem(.adaptive(minimum: 145, maximum: 240), spacing: 10)]

    var body: some View {
        VStack(alignment: .leading, spacing: 17) {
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

                HStack(spacing: 9) {
                    Button {
                        purgeMode = "old"
                        isConfirmingPurge = true
                    } label: {
                        Label(isPurging ? "Purge…" : "Purger > 30 jours", systemImage: "trash")
                            .font(.caption.weight(.bold))
                            .frame(maxWidth: .infinity, minHeight: 40)
                    }
                    .buttonStyle(.bordered)
                    .tint(JaaymaStyle.ink)
                    .disabled(isPurging || value.total == 0)

                    Button(role: .destructive) {
                        purgeMode = "all"
                        isConfirmingPurge = true
                    } label: {
                        Label("Tout vider", systemImage: "trash.fill")
                            .font(.caption.weight(.bold))
                            .frame(maxWidth: .infinity, minHeight: 40)
                    }
                    .buttonStyle(.bordered)
                    .tint(JaaymaStyle.hibiscus)
                    .disabled(isPurging || value.total == 0)
                }

                if let purgeMessage {
                    Text(purgeMessage)
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(purgeMessage.hasPrefix("Erreur") ? JaaymaStyle.hibiscus : JaaymaStyle.green)
                        .fixedSize(horizontal: false, vertical: true)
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
        .confirmationDialog(
            purgeMode == "all" ? "Vider tous les logs ?" : "Purger les logs de plus de 30 jours ?",
            isPresented: $isConfirmingPurge,
            titleVisibility: .visible
        ) {
            if let purgeMode {
                Button(purgeMode == "all" ? "Tout supprimer définitivement" : "Purger les anciens logs", role: .destructive) {
                    Task { await purge(purgeMode) }
                }
            }
            Button("Annuler", role: .cancel) { purgeMode = nil }
        } message: {
            Text(purgeMode == "all"
                 ? "Tous les événements du journal seront supprimés. Un événement d’audit indiquera ensuite que la purge a eu lieu."
                 : "Les événements datant de plus de 30 jours seront supprimés du journal.")
        }
    }

    private func purge(_ mode: String) async {
        isConfirmingPurge = false
        isPurging = true
        purgeMessage = nil
        defer { isPurging = false; purgeMode = nil }
        do {
            let deleted = try await onPurge(mode)
            purgeMessage = deleted == 0
                ? "Aucun événement à supprimer."
                : "\(deleted) événement(s) supprimé(s)."
        } catch {
            purgeMessage = "Erreur : \(error.localizedDescription)"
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
