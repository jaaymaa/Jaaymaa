import SwiftUI

struct SubscriptionPaymentContent: View {
    let page: AdminPage<AdminSubscriptionPayment>
    let onUpdate: (String, String) async throws -> Void

    @State private var selectedPayment: AdminSubscriptionPayment?
    @State private var selectedAction: PaymentAction?
    @State private var savingPaymentID: String?
    @State private var errorMessage: String?
    @State private var completedUpdates = 0
    @State private var didFailUpdate = false

    var body: some View {
        SectionCard(
            title: "Paiements d’abonnements",
            subtitle: "\(pendingCount) paiement(s) en attente · \(page.total) au total",
            symbol: "banknote.fill",
            accent: JaaymaStyle.green
        ) {
            if page.items.isEmpty {
                Text("Aucun paiement d’abonnement enregistré.")
                    .font(.subheadline)
                    .foregroundStyle(JaaymaStyle.muted)
                    .padding(.vertical, 8)
            } else {
                ForEach(page.items) { payment in
                    paymentRow(payment)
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
            dialogTitle,
            isPresented: isConfirmingAction,
            titleVisibility: .visible
        ) {
            if selectedAction == .confirm {
                Button("Valider et activer pendant \(selectedPayment?.durationMonths ?? 1) mois") {
                    Task { await updateSelectedPayment(action: "confirm") }
                }
            } else if selectedAction == .reject {
                Button("Rejeter ce paiement", role: .destructive) {
                    Task { await updateSelectedPayment(action: "reject") }
                }
            }
            Button("Annuler", role: .cancel) { clearSelection() }
        } message: {
            if let payment = selectedPayment {
                let plan = payment.plan == "pro_plus" ? "Pro+" : "Pro"
                Text("\(payment.shop.name) · \(plan) · \(paymentTermLabel(payment)) · \(formatFcfa(payment.amount))")
            }
        }
        .sensoryFeedback(.success, trigger: completedUpdates)
        .sensoryFeedback(.error, trigger: didFailUpdate)
    }

    private var pendingCount: Int {
        page.items.filter { $0.status == "pending" }.count
    }

    private var dialogTitle: String {
        selectedAction == .confirm ? "Confirmer ce paiement ?" : "Rejeter ce paiement ?"
    }

    private var isConfirmingAction: Binding<Bool> {
        Binding(
            get: { selectedPayment != nil && selectedAction != nil },
            set: { if !$0 { clearSelection() } }
        )
    }

    @ViewBuilder
    private func paymentRow(_ payment: AdminSubscriptionPayment) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            JaaymaRowDivider(leadingInset: 0)

            HStack(alignment: .top, spacing: 10) {
                Image(systemName: payment.method == "orange_money" ? "iphone.gen3" : "wave.3.right")
                    .font(.system(size: 14, weight: .semibold))
                    .foregroundStyle(JaaymaStyle.ink)
                    .frame(width: 38, height: 38)
                    .background(JaaymaStyle.sun.opacity(0.44), in: RoundedRectangle(cornerRadius: 13, style: .continuous))

                VStack(alignment: .leading, spacing: 4) {
                    Text(payment.shop.name)
                        .font(.subheadline.weight(.bold))
                        .foregroundStyle(JaaymaStyle.ink)
                        .lineLimit(1)
                    Text(payment.seller?.name ?? "Vendeur")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(JaaymaStyle.muted)
                        .lineLimit(1)
                    Text(payment.reference ?? payment.id)
                        .font(.system(size: 10, weight: .medium, design: .monospaced))
                        .foregroundStyle(JaaymaStyle.muted)
                        .lineLimit(1)
                }

                Spacer(minLength: 4)

                VStack(alignment: .trailing, spacing: 5) {
                    Text(formatFcfa(payment.amount))
                        .font(.system(size: 12, weight: .bold, design: .rounded).monospacedDigit())
                        .foregroundStyle(JaaymaStyle.ink)
                        .lineLimit(1)
                        .minimumScaleFactor(0.75)
                    Text(payment.plan == "pro_plus" ? "Pro+" : "Pro")
                        .font(.caption2.weight(.bold))
                        .foregroundStyle(JaaymaStyle.green)
                    Text(paymentTermLabel(payment))
                        .font(.system(size: 9, weight: .semibold))
                        .foregroundStyle(JaaymaStyle.muted)
                    Text(paymentMethodLabel(payment.method))
                        .font(.system(size: 9, weight: .semibold))
                        .foregroundStyle(JaaymaStyle.muted)
                }
            }

            HStack(alignment: .center) {
                VStack(alignment: .leading, spacing: 3) {
                    Text(paymentStatusLabel(payment.status))
                        .font(.system(size: 10, weight: .bold))
                        .foregroundStyle(paymentStatusColor(payment.status))
                    Text(formatAdminDate(payment.createdAt))
                        .font(.system(size: 10, weight: .medium))
                        .foregroundStyle(JaaymaStyle.muted)
                }

                Spacer()

                if payment.status != "paid" {
                    HStack(spacing: 7) {
                        Button {
                            selectedPayment = payment
                            selectedAction = .confirm
                        } label: {
                            if savingPaymentID == payment.id {
                                JaaymaLoader(variant: .miniInk, size: 18)
                            } else {
                                Label("Valider \(payment.durationMonths ?? 1) mois", systemImage: "checkmark")
                                    .font(.system(size: 10, weight: .bold))
                            }
                        }
                        .buttonStyle(JaaymaInteractiveButtonStyle())
                        .foregroundStyle(JaaymaStyle.ink)
                        .padding(.horizontal, 9)
                        .padding(.vertical, 7)
                        .background(JaaymaStyle.sun.opacity(0.72), in: Capsule())
                        .disabled(savingPaymentID != nil)

                        if payment.status == "pending" {
                            Button {
                                selectedPayment = payment
                                selectedAction = .reject
                            } label: {
                                Image(systemName: "xmark")
                                    .font(.system(size: 10, weight: .bold))
                                    .foregroundStyle(JaaymaStyle.hibiscus)
                                    .frame(width: 30, height: 30)
                                    .background(JaaymaStyle.hibiscus.opacity(0.1), in: Circle())
                            }
                            .buttonStyle(.plain)
                            .disabled(savingPaymentID != nil)
                            .accessibilityLabel("Rejeter le paiement de \(payment.shop.name)")
                        }
                    }
                }
            }
        }
        .padding(.vertical, 3)
    }

    private func updateSelectedPayment(action: String) async {
        guard let payment = selectedPayment, savingPaymentID == nil else { return }
        savingPaymentID = payment.id
        errorMessage = nil
        didFailUpdate = false
        defer { savingPaymentID = nil }

        do {
            try await onUpdate(payment.id, action)
            completedUpdates += 1
            clearSelection()
        } catch {
            errorMessage = error.localizedDescription
            didFailUpdate = true
        }
    }

    private func clearSelection() {
        selectedPayment = nil
        selectedAction = nil
    }

    private func paymentMethodLabel(_ method: String) -> String {
        method == "orange_money" ? "Orange Money" : "Wave"
    }

    private func paymentTermLabel(_ payment: AdminSubscriptionPayment) -> String {
        let months = payment.durationMonths ?? 1
        guard let discount = payment.discountPercent, discount > 0 else { return "\(months) mois" }
        return "\(months) mois · -\(discount)%"
    }

    private func paymentStatusLabel(_ status: String) -> String {
        switch status {
        case "pending": return "En attente"
        case "paid": return "Confirmé"
        case "failed": return "Échoué"
        case "expired": return "Expiré"
        default: return status
        }
    }

    private func paymentStatusColor(_ status: String) -> Color {
        switch status {
        case "paid": return JaaymaStyle.green
        case "pending": return JaaymaStyle.ink
        default: return JaaymaStyle.hibiscus
        }
    }
}

private enum PaymentAction: Equatable {
    case confirm
    case reject
}
