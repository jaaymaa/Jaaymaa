import SwiftUI

struct AccountListContent: View {
    let page: AdminPage<AdminAccount>
    let onAction: (String, String) async throws -> AdminAccountActionResult

    var body: some View {
        SectionCard(
            title: "Comptes vendeurs",
            subtitle: "\(page.total) comptes au total",
            symbol: "person.2.fill",
            accent: Color(red: 246 / 255, green: 195 / 255, blue: 210 / 255)
        ) {
            if page.items.isEmpty {
                ContentUnavailableView(
                    "Aucun compte vendeur",
                    systemImage: "person.crop.circle.badge.questionmark",
                    description: Text("Les comptes apparaîtront ici dès leur inscription.")
                )
                .padding(.vertical, 8)
            }

            ForEach(page.items) { account in
                AdminAccountRow(account: account, onAction: onAction)
            }
        }
    }
}

private struct AdminAccountRow: View {
    @Environment(\.openURL) private var openURL
    let account: AdminAccount
    let onAction: (String, String) async throws -> AdminAccountActionResult

    @State private var confirmationAction: AccountManagementAction?
    @State private var isConfirming = false
    @State private var isWorking = false
    @State private var errorMessage: String?
    @State private var temporaryPassword: TemporaryPassword?

    var body: some View {
        VStack(alignment: .leading, spacing: 11) {
            JaaymaRowDivider(leadingInset: 0)

            HStack(spacing: 11) {
                Text(initials(for: account.name))
                    .font(.system(size: 15, weight: .bold, design: .rounded))
                    .foregroundStyle(JaaymaStyle.ink)
                    .frame(width: 42, height: 42)
                    .background(
                        JaaymaStyle.hibiscus.opacity(0.15),
                        in: RoundedRectangle(cornerRadius: 15, style: .continuous)
                    )

                VStack(alignment: .leading, spacing: 4) {
                    Text(account.name.isEmpty ? "Vendeur" : account.name)
                        .font(.system(size: 14, weight: .bold, design: .rounded))
                        .foregroundStyle(JaaymaStyle.ink)
                        .lineLimit(1)

                    Label(account.phone, systemImage: "phone")
                        .font(.system(size: 11, weight: .medium, design: .rounded).monospacedDigit())
                        .foregroundStyle(JaaymaStyle.muted)
                        .lineLimit(1)
                }

                Spacer(minLength: 4)

                Menu {
                    if let whatsappURL {
                        Button("Contacter sur WhatsApp", systemImage: "message.fill") {
                            openURL(whatsappURL)
                        }
                    }
                    Button("Réinitialiser le mot de passe", systemImage: "key.fill") {
                        confirmationAction = .resetPassword
                        isConfirming = true
                    }
                    if account.shopCount == 0 {
                        Button("Supprimer le compte", systemImage: "trash", role: .destructive) {
                            confirmationAction = .delete
                            isConfirming = true
                        }
                    }
                } label: {
                    Group {
                        if isWorking {
                            ProgressView().tint(JaaymaStyle.ink)
                        } else {
                            Image(systemName: "ellipsis")
                                .font(.system(size: 14, weight: .bold))
                                .foregroundStyle(JaaymaStyle.ink)
                        }
                    }
                    .frame(width: 36, height: 36)
                    .background(JaaymaStyle.paper, in: Circle())
                    .overlay(Circle().stroke(JaaymaStyle.ink.opacity(0.12), lineWidth: 1))
                }
                .disabled(isWorking)
                .accessibilityLabel("Actions pour \(account.name.isEmpty ? account.phone : account.name)")
            }

            HStack(spacing: 8) {
                JaaymaStatusBadge(
                    title: "\(account.shopCount) boutique\(account.shopCount == 1 ? "" : "s")",
                    tint: JaaymaStyle.green,
                    symbol: "storefront"
                )
                JaaymaStatusBadge(
                    title: "\(account.orderCount) commande\(account.orderCount == 1 ? "" : "s")",
                    tint: JaaymaStyle.ink,
                    symbol: "bag"
                )
            }
            .padding(.leading, 53)

            if let errorMessage {
                Text(errorMessage)
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(JaaymaStyle.hibiscus)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.leading, 53)
            }
        }
        .padding(.top, 3)
        .confirmationDialog(
            confirmationAction?.title ?? "Confirmer l’action ?",
            isPresented: $isConfirming,
            titleVisibility: .visible
        ) {
            if let confirmationAction {
                if confirmationAction == .delete {
                    Button(confirmationAction.confirmLabel, role: .destructive) {
                        Task { await perform(confirmationAction) }
                    }
                } else {
                    Button(confirmationAction.confirmLabel) {
                        Task { await perform(confirmationAction) }
                    }
                }
            }
            Button("Annuler", role: .cancel) { confirmationAction = nil }
        } message: {
            Text(confirmationAction?.message(for: account) ?? "")
        }
        .sheet(item: $temporaryPassword) { result in
            NavigationStack {
                VStack(spacing: 18) {
                    Image(systemName: "key.horizontal.fill")
                        .font(.system(size: 30, weight: .semibold))
                        .foregroundStyle(JaaymaStyle.green)
                    Text("Mot de passe temporaire")
                        .font(.title3.weight(.bold))
                        .foregroundStyle(JaaymaStyle.ink)
                    Text("À transmettre de façon sécurisée à \(account.name.isEmpty ? account.phone : account.name). Ses anciennes sessions ont été révoquées.")
                        .font(.subheadline)
                        .foregroundStyle(JaaymaStyle.muted)
                        .multilineTextAlignment(.center)
                    Text(result.value)
                        .font(.system(.title3, design: .monospaced).weight(.bold))
                        .foregroundStyle(JaaymaStyle.ink)
                        .textSelection(.enabled)
                        .padding(14)
                        .frame(maxWidth: .infinity)
                        .background(JaaymaStyle.paper, in: RoundedRectangle(cornerRadius: 14))
                    Spacer(minLength: 0)
                }
                .padding(24)
                .toolbar {
                    ToolbarItem(placement: .topBarTrailing) {
                        Button("Fermer") { temporaryPassword = nil }
                    }
                }
            }
            .presentationDetents([.medium])
        }
    }

    private func perform(_ action: AccountManagementAction) async {
        isConfirming = false
        isWorking = true
        errorMessage = nil
        confirmationAction = nil
        defer { isWorking = false }

        do {
            let result = try await onAction(account.id, action.rawValue)
            if action == .resetPassword, let password = result.tempPassword {
                temporaryPassword = TemporaryPassword(value: password)
            }
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    private func initials(for name: String) -> String {
        let letters = name.split(whereSeparator: \\.isWhitespace).prefix(2).compactMap(\\.first)
        return letters.isEmpty ? "J" : String(letters).uppercased()
    }

    private var whatsappURL: URL? {
        let digits = account.phone.filter(\.isNumber)
        guard digits.count >= 8 else { return nil }
        return URL(string: "https://wa.me/\(digits)")
    }
}

private enum AccountManagementAction: String, Equatable {
    case resetPassword = "reset_password"
    case delete

    var title: String {
        self == .resetPassword ? "Réinitialiser le mot de passe ?" : "Supprimer ce compte ?"
    }

    var confirmLabel: String {
        self == .resetPassword ? "Générer un nouveau mot de passe" : "Supprimer définitivement"
    }

    func message(for account: AdminAccount) -> String {
        let name = account.name.isEmpty ? account.phone : account.name
        if self == .resetPassword {
            return "Un nouveau mot de passe temporaire sera créé pour \(name) et ses sessions actives seront révoquées."
        }
        return "Le compte de \(name) sera supprimé définitivement. Seuls les comptes sans boutique peuvent être supprimés."
    }
}

private struct TemporaryPassword: Identifiable {
    let value: String
    var id: String { value }
}
