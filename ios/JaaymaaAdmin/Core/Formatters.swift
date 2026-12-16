import Foundation

func formatFcfa(_ amount: Int) -> String {
    let formatter = NumberFormatter()
    formatter.numberStyle = .decimal
    formatter.locale = Locale(identifier: "fr_FR")
    return "\(formatter.string(from: NSNumber(value: amount)) ?? String(amount)) FCFA"
}

func statusLabel(_ value: String) -> String {
    switch value {
    case "ACTIVE": return "En ligne"
    case "DRAFT": return "Brouillon"
    case "ARCHIVED": return "Masqué"
    case "SUSPECT": return "Suspect à vérifier"
    case "BLOCKED_BY_ADMIN": return "Désactivé admin"
    case "SUSPENDED": return "Suspendue"
    case "NEW": return "Nouvelle"
    case "CONFIRMED": return "Confirmée"
    case "PREPARING": return "En préparation"
    case "OUT_FOR_DELIVERY": return "En livraison"
    case "DELIVERED": return "Livrée"
    case "CANCELLED": return "Annulée"
    default: return value
    }
}

func formatAdminDate(_ value: String) -> String {
    let fractionalParser = ISO8601DateFormatter()
    fractionalParser.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    let plainParser = ISO8601DateFormatter()
    plainParser.formatOptions = [.withInternetDateTime]
    let date = fractionalParser.date(from: value) ?? plainParser.date(from: value)
    guard let date else { return value }

    let formatter = DateFormatter()
    formatter.locale = Locale(identifier: "fr_FR")
    formatter.timeZone = TimeZone(identifier: "Africa/Dakar")
    formatter.dateStyle = .medium
    formatter.timeStyle = .short
    return formatter.string(from: date)
}

