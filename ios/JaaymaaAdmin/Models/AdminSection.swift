import Foundation

enum AdminTab: String, CaseIterable, Identifiable, Hashable {
    case overview = "overview"
    case shops = "shops"
    case accounts = "accounts"
    case subscriptions = "subscriptions"
    case more = "more"

    var id: String { rawValue }

    var title: String {
        switch self {
        case .overview: return "Aperçu"
        case .shops: return "Boutiques"
        case .accounts: return "Comptes"
        case .subscriptions: return "Abonnements"
        case .more: return "Plus"
        }
    }

    var symbol: String {
        switch self {
        case .overview: return "square.grid.2x2.fill"
        case .shops: return "storefront.fill"
        case .accounts: return "person.2.fill"
        case .subscriptions: return "creditcard.fill"
        case .more: return "ellipsis.circle"
        }
    }
}

enum AdminSection: String, CaseIterable, Identifiable, Hashable {
    case overview, shops, subscriptions, accounts, products, payments, analytics, notifications, logs, settings

    var id: String { rawValue }
    var endpoint: String { rawValue }

    var title: String {
        switch self {
        case .overview: return "Vue d’ensemble"
        case .shops: return "Boutiques"
        case .subscriptions: return "Abonnements"
        case .accounts: return "Comptes vendeurs"
        case .products: return "Modération Explorer"
        case .payments: return "Paiements d’abonnements"
        case .analytics: return "Analytics"
        case .notifications: return "Notifications"
        case .logs: return "Logs & incidents"
        case .settings: return "Réglages"
        }
    }

    var symbol: String {
        switch self {
        case .overview: return "square.grid.2x2.fill"
        case .shops: return "storefront.fill"
        case .subscriptions: return "creditcard.fill"
        case .accounts: return "person.2.fill"
        case .products: return "shippingbox.fill"
        case .payments: return "banknote.fill"
        case .analytics: return "chart.bar.fill"
        case .notifications: return "bell.fill"
        case .logs: return "exclamationmark.bubble.fill"
        case .settings: return "slider.horizontal.3"
        }
    }

    var isSearchable: Bool {
        [.shops, .subscriptions, .accounts, .products, .payments, .logs].contains(self)
    }
}

