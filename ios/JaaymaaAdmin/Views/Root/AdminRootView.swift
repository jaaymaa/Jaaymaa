import SwiftUI

struct AdminRootView: View {
    @EnvironmentObject private var session: AdminSessionStore
    @State private var showIncidentLogs = false

    var body: some View {
        Group {
            if session.isSignedIn {
                AdminShellView()
            } else {
                AdminLoginView()
            }
        }
        .preferredColorScheme(session.isSignedIn ? .light : .dark)
        .animation(.snappy(duration: 0.25), value: session.isSignedIn)
        .task(id: session.token) {
            await AdminNativePushManager.shared.updateAdminSession(session.token)
        }
        .onReceive(NotificationCenter.default.publisher(for: .jaaymaaOpenAdminLogs)) { _ in
            showIncidentLogs = true
        }
        .onAppear {
            if NativePushRouteStore.shared.takePendingPath() == "/admin/logs" {
                showIncidentLogs = true
            }
        }
        .sheet(isPresented: $showIncidentLogs) {
            NavigationStack {
                AdminSectionView(section: .logs)
                    .toolbar {
                        ToolbarItem(placement: .topBarTrailing) {
                            Button("Fermer") { showIncidentLogs = false }
                        }
                    }
            }
            .environmentObject(session)
        }
    }
}

