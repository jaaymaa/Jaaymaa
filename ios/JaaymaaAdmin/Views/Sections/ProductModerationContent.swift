import SwiftUI

struct ProductModerationContent: View {
    let page: AdminPage<AdminProduct>
    var onSelectSuspectsFilter: (() -> Void)? = nil
    let onUpdate: (String, String) async throws -> Void
    let onDelete: (String) async throws -> Void

    @State private var pendingAction: PendingProductAction?
    @State private var updatingProductID: String?
    @State private var errorMessage: String?
    @State private var completedUpdates = 0
    @State private var didFailUpdate = false

    private enum PendingProductAction {
        case toggle(AdminProduct)
        case delete(AdminProduct)

        var product: AdminProduct {
            switch self {
            case .toggle(let product), .delete(let product):
                return product
            }
        }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            if let suspectCount = page.suspectCount, suspectCount > 0 {
                suspectBanner(count: suspectCount)
            }

            SectionCard(
                title: "Modération Market",
                subtitle: "\(page.total) produit\(page.total > 1 ? "s" : "") · valide les suspects ou masque un article",
                symbol: "shippingbox.fill",
                accent: JaaymaStyle.hibiscus
            ) {
                if page.items.isEmpty {
                    Text("Aucun produit ne correspond à ta recherche.")
                        .font(.subheadline)
                        .foregroundStyle(JaaymaStyle.muted)
                        .padding(.vertical, 8)
                } else {
                    ForEach(page.items) { product in
                        VStack(alignment: .leading, spacing: 10) {
                            JaaymaRowDivider(leadingInset: 0)

                            HStack(alignment: .top, spacing: 11) {
                                productImage(product)

                                VStack(alignment: .leading, spacing: 4) {
                                    Text(product.name)
                                        .font(.subheadline.weight(.bold))
                                        .foregroundStyle(JaaymaStyle.ink)
                                        .lineLimit(2)

                                    Text(product.shop.name)
                                        .font(.caption.weight(.semibold))
                                        .foregroundStyle(JaaymaStyle.muted)
                                        .lineLimit(1)

                                    Text("\(formatFcfa(product.price)) · \(product.stock) en stock")
                                        .font(.caption2)
                                        .foregroundStyle(JaaymaStyle.muted)
                                        .lineLimit(1)

                                    statusBadge(for: product)
                                }

                                Spacer(minLength: 0)
                            }

                            if let reason = product.moderationReason, !reason.isEmpty {
                                Text("Motif : \(reason)")
                                    .font(.caption.weight(.semibold))
                                    .foregroundStyle(JaaymaStyle.hibiscus)
                                    .fixedSize(horizontal: false, vertical: true)
                            }

                            actionRow(for: product)
                        }
                        .padding(.vertical, 2)
                    }
                }

                if let errorMessage {
                    Text(errorMessage)
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(JaaymaStyle.hibiscus)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
        }
        .confirmationDialog(
            dialogTitle,
            isPresented: isConfirmingProduct,
            titleVisibility: .visible
        ) {
            switch pendingAction {
            case .toggle(let product):
                if isReactivating(product) {
                    Button(product.isSuspect ? "Publier dans la boutique et le Market" : "Réactiver ce produit") {
                        Task { await update(product, to: "ACTIVE") }
                    }
                } else {
                    Button("Désactiver ce produit", role: .destructive) {
                        Task { await update(product, to: "ARCHIVED") }
                    }
                }
            case .delete(let product):
                Button("Supprimer définitivement", role: .destructive) {
                    Task { await remove(product) }
                }
            case nil:
                EmptyView()
            }
            Button("Annuler", role: .cancel) { pendingAction = nil }
        } message: {
            switch pendingAction {
            case .toggle(let product):
                if product.isSuspect {
                    Text("« \(product.name) » sera approuvé et immédiatement publié dans la boutique et le Market.")
                } else if isReactivating(product) {
                    Text("« \(product.name) » redeviendra visible dans la boutique et le Market.")
                } else {
                    Text("« \(product.name) » sera retiré du Market et verrouillé : le vendeur ne pourra plus le réactiver.")
                }
            case .delete(let product):
                Text("« \(product.name) » sera supprimé définitivement (ou archivé de façon irréversible s’il est lié à des commandes).")
            case nil:
                EmptyView()
            }
        }
        .sensoryFeedback(.success, trigger: completedUpdates)
        .sensoryFeedback(.error, trigger: didFailUpdate)
    }

    @ViewBuilder
    private func suspectBanner(count: Int) -> some View {
        HStack(spacing: 10) {
            Image(systemName: "exclamationmark.triangle.fill")
                .font(.system(size: 14, weight: .bold))
                .foregroundStyle(JaaymaStyle.hibiscus)

            Text("\(count) produit\(count > 1 ? "s suspects attendent" : " suspect attend") ta vérification.")
                .font(.caption.weight(.bold))
                .foregroundStyle(JaaymaStyle.ink)
                .fixedSize(horizontal: false, vertical: true)

            Spacer(minLength: 4)

            if let onSelectSuspectsFilter {
                Button("Voir") {
                    onSelectSuspectsFilter()
                }
                .font(.caption.weight(.bold))
                .foregroundStyle(JaaymaStyle.ink)
                .padding(.horizontal, 11)
                .padding(.vertical, 6)
                .background(JaaymaStyle.sun, in: Capsule())
                .buttonStyle(JaaymaInteractiveButtonStyle())
            }
        }
        .padding(12)
        .background(JaaymaStyle.hibiscus.opacity(0.08), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .stroke(JaaymaStyle.hibiscus.opacity(0.24), lineWidth: 1)
        )
    }

    @ViewBuilder
    private func statusBadge(for product: AdminProduct) -> some View {
        if product.isSuspect {
            Text("Suspect à vérifier")
                .font(.system(size: 10, weight: .bold))
                .foregroundStyle(Color(red: 0.58, green: 0.34, blue: 0))
                .padding(.horizontal, 8)
                .padding(.vertical, 3)
                .background(JaaymaStyle.sun.opacity(0.32), in: Capsule())
        } else if product.isBlockedByAdmin {
            Text("Désactivé admin")
                .font(.system(size: 10, weight: .bold))
                .foregroundStyle(JaaymaStyle.hibiscus)
                .padding(.horizontal, 8)
                .padding(.vertical, 3)
                .background(JaaymaStyle.hibiscus.opacity(0.1), in: Capsule())
        } else {
            Text(statusLabel(product.status))
                .font(.system(size: 10, weight: .bold))
                .foregroundStyle(product.status == "ACTIVE" ? JaaymaStyle.green : JaaymaStyle.hibiscus)
        }
    }

    @ViewBuilder
    private func actionRow(for product: AdminProduct) -> some View {
        let reactivating = isReactivating(product)
        let toggleTitle = product.isSuspect ? "Publier" : (reactivating ? "Réactiver" : "Désactiver")
        let toggleIcon = product.isSuspect ? "checkmark.circle.fill" : (reactivating ? "eye.fill" : "eye.slash.fill")
        let toggleColor = reactivating ? JaaymaStyle.green : JaaymaStyle.ink

        HStack(spacing: 8) {
            Spacer(minLength: 0)

            Button {
                pendingAction = .toggle(product)
            } label: {
                Group {
                    if updatingProductID == product.id {
                        JaaymaLoader(variant: .miniInk, size: 20)
                    } else {
                        Label(toggleTitle, systemImage: toggleIcon)
                    }
                }
                .font(.system(size: 11, weight: .bold))
                .foregroundStyle(toggleColor)
                .padding(.horizontal, 11)
                .padding(.vertical, 7)
                .background(
                    (reactivating ? JaaymaStyle.green : JaaymaStyle.ink).opacity(0.09),
                    in: RoundedRectangle(cornerRadius: 10, style: .continuous)
                )
            }
            .buttonStyle(JaaymaInteractiveButtonStyle())
            .disabled(updatingProductID != nil)

            Button {
                pendingAction = .delete(product)
            } label: {
                Label("Supprimer", systemImage: "trash")
                    .font(.system(size: 11, weight: .bold))
                    .foregroundStyle(JaaymaStyle.hibiscus)
                    .padding(.horizontal, 11)
                    .padding(.vertical, 7)
                    .background(
                        JaaymaStyle.hibiscus.opacity(0.09),
                        in: RoundedRectangle(cornerRadius: 10, style: .continuous)
                    )
            }
            .buttonStyle(JaaymaInteractiveButtonStyle())
            .disabled(updatingProductID != nil)
        }
    }

    private func isReactivating(_ product: AdminProduct) -> Bool {
        product.status == "ARCHIVED" || product.isSuspect || product.isBlockedByAdmin
    }

    private var dialogTitle: String {
        switch pendingAction {
        case .toggle(let product):
            if product.isSuspect { return "Publier ce produit ?" }
            return isReactivating(product) ? "Réactiver ce produit ?" : "Désactiver ce produit ?"
        case .delete:
            return "Supprimer ce produit ?"
        case nil:
            return "Modifier ce produit ?"
        }
    }

    private var isConfirmingProduct: Binding<Bool> {
        Binding(
            get: { pendingAction != nil },
            set: { if !$0 { pendingAction = nil } }
        )
    }

    @ViewBuilder
    private func productImage(_ product: AdminProduct) -> some View {
        AsyncImage(url: product.imageUrl.flatMap { URL(string: $0) }) { phase in
            if let image = phase.image {
                image.resizable().scaledToFill()
            } else {
                Image(systemName: "shippingbox.fill")
                    .font(.system(size: 17, weight: .semibold))
                    .foregroundStyle(JaaymaStyle.muted)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(JaaymaStyle.mist.opacity(0.6))
            }
        }
        .frame(width: 54, height: 54)
        .clipShape(RoundedRectangle(cornerRadius: 15, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 15, style: .continuous).stroke(JaaymaStyle.ink.opacity(0.08), lineWidth: 1))
    }

    private func update(_ product: AdminProduct, to status: String) async {
        guard updatingProductID == nil else { return }
        updatingProductID = product.id
        errorMessage = nil
        didFailUpdate = false
        defer { updatingProductID = nil }

        do {
            try await onUpdate(product.id, status)
            pendingAction = nil
            completedUpdates += 1
        } catch {
            errorMessage = error.localizedDescription
            didFailUpdate = true
        }
    }

    private func remove(_ product: AdminProduct) async {
        guard updatingProductID == nil else { return }
        updatingProductID = product.id
        errorMessage = nil
        didFailUpdate = false
        defer { updatingProductID = nil }

        do {
            try await onDelete(product.id)
            pendingAction = nil
            completedUpdates += 1
        } catch {
            errorMessage = error.localizedDescription
            didFailUpdate = true
        }
    }
}
