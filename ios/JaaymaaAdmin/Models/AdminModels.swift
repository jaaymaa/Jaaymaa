import Foundation

// MARK: - Auth Models
struct LoginResponse: Decodable {
    let accessToken: String
    let admin: AdminIdentity

    struct AdminIdentity: Decodable {
        let phone: String
        let name: String
    }
}

// MARK: - Pagination
struct AdminPage<T: Decodable>: Decodable {
    let items: [T]
    let total: Int
    let page: Int
    let pageSize: Int
    let totalPages: Int
    let suspectCount: Int?
}

// MARK: - Overview
struct AdminOverview: Decodable {
    let metrics: AdminMetrics
    let recentShops: [AdminRecentShop]
}

struct AdminMetrics: Decodable {
    let totalShops: Int
    let activeShops: Int
    let draftShops: Int
    let suspendedShops: Int
    let proShops: Int
    let proPlusShops: Int
    let expiredProShops: Int
    let expiredProPlusShops: Int
    let pendingPayments: Int
    let sellers: Int
    let activeProducts: Int
    let totalOrders: Int
    let newOrders: Int
    let paidOrders: Int
    let revenue: Int
    let todayOrders: Int
    let revenueToday: Int
    let saasRevenueTotal: Int
    let saasRevenueMonth: Int
    let saasPaidCount: Int
}

struct AdminRecentShop: Decodable, Identifiable {
    let id: String
    let name: String
    let slug: String
    let plan: String
    let status: String
    let createdAt: String
}

struct ShopSummary: Decodable {
    let name: String
    let slug: String
}

// MARK: - Shops
struct AdminShop: Decodable, Identifiable {
    let id: String
    let name: String
    let slug: String
    let logoUrl: String?
    let whatsapp: String?
    let plan: String
    let planExpiresAt: String?
    let status: String
    let createdAt: String
    let owner: AdminOwner?
    let counts: ShopCounts

    enum CodingKeys: String, CodingKey {
        case id, name, slug, logoUrl, whatsapp, plan, planExpiresAt, status, createdAt, owner
        case counts = "_count"
    }
}

struct AdminOwner: Decodable {
    let name: String?
    let phone: String?
}

struct ShopCounts: Decodable {
    let products: Int
    let orders: Int
}

// MARK: - Subscriptions
struct PlanMetrics: Decodable {
    let totalShops: Int
    let proShops: Int
    let proPlusShops: Int
    let expiredProShops: Int
    let expiredProPlusShops: Int
    let pendingPayments: Int
}

struct AdminSubscriptions: Decodable {
    let metrics: PlanMetrics
    let shops: AdminPage<AdminShop>
}

// MARK: - Product moderation
struct AdminProduct: Decodable, Identifiable {
    let id: String
    let name: String
    let price: Int
    let stock: Int
    let status: String
    let moderationStatus: String?
    let moderationReason: String?
    let moderatedAt: String?
    let createdAt: String
    let imageUrl: String?
    let shop: AdminProductShop

    var isSuspect: Bool { moderationStatus == "SUSPECT" }
    var isBlockedByAdmin: Bool { moderationStatus == "BLOCKED_BY_ADMIN" }
}

struct AdminProductShop: Decodable {
    let id: String
    let name: String
    let slug: String
    let status: String
}

// MARK: - Subscription payments
struct AdminSubscriptionPayment: Decodable, Identifiable {
    let id: String
    let reference: String?
    let amount: Int
    let currency: String
    let method: String
    let plan: String
    let durationMonths: Int?
    let discountPercent: Int?
    let status: String
    let paidAt: String?
    let createdAt: String
    let shop: AdminPaymentShop
    let seller: AdminPaymentSeller?
}

struct AdminPaymentShop: Decodable {
    let id: String
    let name: String
    let slug: String
}

struct AdminPaymentSeller: Decodable {
    let id: String
    let name: String
    let phone: String
}

// MARK: - System logs
struct AdminSystemLog: Decodable, Identifiable {
    let id: String
    let level: String
    let category: String
    let message: String
    let userId: String?
    let phone: String?
    let detailsJson: String?
    let createdAt: String
}

struct AdminLogStats: Decodable {
    let errors24h: Int
    let warnings24h: Int
}

struct AdminLogs: Decodable {
    let logs: [AdminSystemLog]
    let total: Int
    let page: Int
    let pageSize: Int
    let totalPages: Int
    let stats: AdminLogStats
}

struct AdminLogPurgeResult: Decodable {
    let deleted: Int
}

// MARK: - Accounts
struct AdminAccount: Decodable, Identifiable {
    let id: String
    let name: String
    let phone: String
    let createdAt: String
    let shopCount: Int
    let orderCount: Int
    let shops: [AccountShop]
}

struct AdminAccountActionResult: Decodable {
    let success: Bool?
    let tempPassword: String?
    let phone: String?
}

struct AccountShop: Decodable, Identifiable {
    let id: String
    let name: String
    let slug: String
    let plan: String
    let status: String
}

// MARK: - Orders
struct AdminOrder: Decodable, Identifiable {
    let id: String
    let reference: String
    let customerName: String
    let customerPhone: String
    let total: Int
    let status: String
    let paymentMethod: String
    let paymentStatus: String
    let createdAt: String
    let shop: ShopSummary
    let counts: OrderCounts

    enum CodingKeys: String, CodingKey {
        case id, reference, customerName, customerPhone, total, status, paymentMethod, paymentStatus, createdAt, shop
        case counts = "_count"
    }
}

struct OrderCounts: Decodable {
    let items: Int
}

// MARK: - Analytics
struct AdminAnalytics: Decodable {
    let status: String
    let propertyId: String?
    let rangeDays: Int?
    let message: String?
    let current: AnalyticsMetrics?
    let previous: AnalyticsMetrics?
    let topPages: [AnalyticsPage]?
    let trend: [AnalyticsTrendPoint]?
    let channels: [AnalyticsBreakdown]?
    let countries: [AnalyticsBreakdown]?
    let devices: [AnalyticsBreakdown]?
    let events: [AnalyticsEvent]?
    let landingPages: [AnalyticsLandingPage]?
    let products: [AnalyticsProduct]?
}

struct AdminAnalyticsRealtime: Decodable {
    let status: String
    let generatedAt: String?
    let activeUsers: Int?
    let views: Int?
    let pages: [AnalyticsRealtimePage]?
    let message: String?
}

struct AnalyticsRealtimePage: Decodable, Identifiable {
    let title: String
    let views: Int
    let users: Int
    var id: String { "\(title)-\(views)-\(users)" }
}

struct AnalyticsMetrics: Decodable {
    let activeUsers: Int
    let newUsers: Int
    let sessions: Int
    let pageViews: Int
    let engagedSessions: Int
    let engagementRate: Double
    let averageSessionDuration: Double
    let eventCount: Int
    let purchases: Int
    let revenue: Double
}

struct AnalyticsPage: Decodable, Identifiable {
    let path: String
    let title: String
    let views: Int
    let users: Int
    var id: String { path }
}

struct AnalyticsTrendPoint: Decodable, Identifiable {
    let date: String
    let activeUsers: Int
    let sessions: Int
    var id: String { date }
}

struct AnalyticsBreakdown: Decodable, Identifiable {
    let name: String
    let sessions: Int
    let users: Int
    var id: String { name }
}

struct AnalyticsEvent: Decodable, Identifiable {
    let name: String
    let count: Int
    let users: Int
    var id: String { name }
}

struct AnalyticsLandingPage: Decodable, Identifiable {
    let path: String
    let sessions: Int
    let users: Int
    var id: String { path }
}

struct AnalyticsProduct: Decodable, Identifiable {
    let name: String
    let views: Int
    let addedToCart: Int
    let purchases: Int
    let revenue: Double
    var id: String { name }
}

// MARK: - Notifications
struct AdminBroadcast: Decodable, Identifiable {
    let id: String
    let title: String
    let body: String
    let url: String
    let targetCount: Int
    let deliveredCount: Int
    let failedCount: Int
    let createdAt: String
}

struct AdminNotifications: Decodable {
    let history: AdminPage<AdminBroadcast>
    let subscriberCount: Int
    let pushConfigured: Bool
}

// MARK: - Settings
struct AdminSettings: Decodable {
    let databaseConnected: Bool
    let adminCount: Int
    let pushSubscriptions: Int
    let pushConfigured: Bool
    let explorerEnabled: Bool
    let maintenanceEnabled: Bool
    let proPriceXof: Int
    let proPlusPriceXof: Int
    let pro6MonthDiscountPercent: Int?
    let pro12MonthDiscountPercent: Int?
    let proPlus6MonthDiscountPercent: Int?
    let proPlus12MonthDiscountPercent: Int?
    let whatsappGateway: AdminWhatsAppGateway?
}

struct AdminWhatsAppGateway: Decodable {
    let configured: Bool
    let reachable: Bool
    let connected: Bool
    let hasQr: Bool?
    let error: String?
}

struct AdminTestResult: Decodable {
    let success: Bool
    let phone: String?
}

// MARK: - Section Data Wrapper
enum AdminSectionData {
    case overview(AdminOverview)
    case shops(AdminPage<AdminShop>)
    case subscriptions(AdminSubscriptions)
    case accounts(AdminPage<AdminAccount>)
    case products(AdminPage<AdminProduct>)
    case payments(AdminPage<AdminSubscriptionPayment>)
    case logs(AdminLogs)
    case analytics(AdminAnalytics)
    case notifications(AdminNotifications)
    case settings(AdminSettings)

    var pageInfo: (current: Int, total: Int)? {
        switch self {
        case .shops(let value): return (value.page, value.totalPages)
        case .subscriptions(let value): return (value.shops.page, value.shops.totalPages)
        case .accounts(let value): return (value.page, value.totalPages)
        case .products(let value): return (value.page, value.totalPages)
        case .payments(let value): return (value.page, value.totalPages)
        case .logs(let value): return (value.page, value.totalPages)
        default: return nil
        }
    }
}

