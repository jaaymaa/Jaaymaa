import SwiftUI

private enum CustomerTab: Hashable {
    case discover
    case createShop
    case account
}

struct CustomerAppShellView: View {
    let isAdminSignedIn: Bool
    let adminPhone: String?
    let onAdminLogin: () -> Void
    let onOpenAdmin: () -> Void
    let pendingWebsitePath: String?
    let onConsumeWebsitePath: () -> Void

    @State private var selectedTab: CustomerTab = .discover
    @State private var discoverRequestID = UUID()
    @State private var createShopURL = WebsiteAddress.registration
    @State private var createShopRequestID = UUID()

    var body: some View {
        TabView(selection: $selectedTab) {
            Tab("Découvrir", systemImage: "sparkle.magnifyingglass", value: .discover) {
                WebsiteView(url: WebsiteAddress.explore, requestID: discoverRequestID)
            }

            Tab("Créer", systemImage: "storefront", value: .createShop) {
                WebsiteView(url: createShopURL, requestID: createShopRequestID)
            }

            Tab("Compte", systemImage: "person.crop.circle", value: .account) {
                AccountHomeView(
                    isAdminSignedIn: isAdminSignedIn,
                    adminPhone: adminPhone,
                    onAdminLogin: onAdminLogin,
                    onOpenAdmin: onOpenAdmin,
                    onOpenSellerAccount: { openSellerPage(WebsiteAddress.login) },
                    onCreateShop: { openSellerPage(WebsiteAddress.registration) }
                )
            }
        }
        .tint(JaaymaStyle.green)
        .toolbarBackground(.visible, for: .tabBar)
        .background(JaaymaStyle.paper.ignoresSafeArea())
        .onChange(of: pendingWebsitePath) { _, path in
            guard let path else { return }
            selectedTab = .createShop
            createShopURL = WebsiteAddress.page(path)
            createShopRequestID = UUID()
            onConsumeWebsitePath()
        }
    }

    private func openSellerPage(_ url: URL) {
        selectedTab = .createShop
        createShopURL = url
        createShopRequestID = UUID()
    }
}

private enum WebsiteAddress {
    private static let base = URL(string: "https://jaayma.sn")!

    static let explore = base.appending(path: "/explorer")
    static let registration = base.appending(path: "/inscription")
    static let login = base.appending(path: "/connexion")

    static func page(_ path: String) -> URL {
        URL(string: path, relativeTo: base)!.absoluteURL
    }
}
