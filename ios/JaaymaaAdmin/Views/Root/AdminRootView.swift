import SwiftUI

struct AdminRootView: View {
    @EnvironmentObject private var session: AdminSessionStore
    @State private var isShowingAdmin = false
    @State private var isShowingAdminLogin = false
    @State private var pendingWebsitePath: String?

    var body: some View {
        Group {
            if isShowingAdmin && session.isSignedIn {
                AdminShellView(onReturnToApp: { isShowingAdmin = false })
            } else {
                CustomerAppShellView(
                    isAdminSignedIn: session.isSignedIn,
                    adminPhone: session.phone,
                    onAdminLogin: { isShowingAdminLogin = true },
                    onOpenAdmin: { isShowingAdmin = true },
                    pendingWebsitePath: pendingWebsitePath,
                    onConsumeWebsitePath: { pendingWebsitePath = nil }
                )
            }
        }
        .preferredColorScheme(isShowingAdmin ? .dark : .light)
        .animation(.snappy(duration: 0.25), value: isShowingAdmin)
        .sheet(isPresented: $isShowingAdminLogin) {
            AdminLoginView {
                isShowingAdminLogin = false
                isShowingAdmin = true
            }
            .preferredColorScheme(.dark)
            .presentationDetents([.large])
            .presentationDragIndicator(.visible)
        }
        .onChange(of: session.isSignedIn) { _, isSignedIn in
            if !isSignedIn {
                isShowingAdmin = false
            }
        }
        .onAppear(perform: consumePendingPushRoute)
        .onReceive(NotificationCenter.default.publisher(for: .jaaymaaOpenSellerRoute)) { _ in
            consumePendingPushRoute()
        }
    }

    private func consumePendingPushRoute() {
        guard let path = NativePushRouteStore.shared.takePendingPath(),
              path.hasPrefix("/espace/commandes/"),
              !path.contains(".."),
              !path.contains("://") else {
            return
        }
        isShowingAdmin = false
        pendingWebsitePath = path
    }
}

