import SwiftUI

struct ProductModerationContent: View {
    let page: AdminPage<AdminProduct>
    let onUpdate: (String, String) async throws -> Void

    @State private var pendingProduct: AdminProduct?
    @State private var updatingProductID: String?
    @State private var errorMessage: String?
    @State private var completedUpdates = 0
    @State private var didFailUpdate = false

    var body: some View {
        SectionCard(
            title: "Modération Explorer",
            subtitle: "\(page.total) produits · retire ou réactive une fiche publique",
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
                    VStack(spacing: 11) {
                        JaaymaRowDivider(leadingInset: 0)

                        HStack(alignment: .top, spacing: 11) {
                            productImage(product)

                            VStack(alignment: .leading, spacing: 5) {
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
                                Text(statusLabel(product.status))
                                    .font(.system(size: 10, weight: .bold))
                                    .foregroundStyle(product.status == "ACTIVE" ? JaaymaStyle.green : JaaymaStyle.hibiscus)
                            }

                            Spacer(minLength: 3)

                            Button {
                                pendingProduct = product
                            } label: {
                                Group {
                                    if updatingProductID == product.id {
                                        JaaymaLoader(variant: .miniInk, size: 22)
                                    } else {
                                        Label(
                                            product.status == "ARCHIVED" ? "Réactiver" : "Masquer",
                                            systemImage: product.status == "ARCHIVED" ? "eye.fill" : "eye.slash.fill"
                                        )
                                    }
                                }
                                .font(.system(size: 11, weight: .bold))
                                .foregroundStyle(product.status == "ARCHIVED" ? JaaymaStyle.green : JaaymaStyle.hibiscus)
                                .padding(.horizontal, 10)
                                .padding(.vertical, 8)
                                .background(
                                    (product.status == "ARCHIVED" ? JaaymaStyle.green : JaaymaStyle.hibiscus).opacity(0.1),
                                    in: Capsule()
                                )
                            }
                            .buttonStyle(JaaymaInteractiveButtonStyle())
                            .disabled(updatingProductID != nil)
                        }
                        .padding(.vertical, 2)
                    }
                }
            }

            if let errorMessage {
                Text(errorMessage)
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(JaaymaStyle.hibiscus)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .confirmationDialog(
            "Modifier ce produit ?",
            isPresented: isConfirmingProduct,
            titleVisibility: .visible
        ) {
            if let product = pendingProduct, product.status == "ARCHIVED" {
                Button("Réactiver dans la boutique et Explorer") {
                    Task { await update(product, to: "ACTIVE") }
                }
            } else if let product = pendingProduct {
                Button("Masquer ce produit", role: .destructive) {
                    Task { await update(product, to: "ARCHIVED") }
                }
            }
            Button("Annuler", role: .cancel) { pendingProduct = nil }
        } message: {
            if let product = pendingProduct {
                Text(product.status == "ARCHIVED"
                     ? "\(product.name) redeviendra visible dans la boutique et Explorer."
                     : "\(product.name) sera retiré d’Explorer et masqué de la boutique publique.")
            }
        }
        .sensoryFeedback(.success, trigger: completedUpdates)
        .sensoryFeedback(.error, trigger: didFailUpdate)
    }

    private var isConfirmingProduct: Binding<Bool> {
        Binding(
            get: { pendingProduct != nil },
            set: { if !$0 { pendingProduct = nil } }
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
            pendingProduct = nil
            completedUpdates += 1
        } catch {
            errorMessage = error.localizedDescription
            didFailUpdate = true
        }
    }
}
