import SwiftUI

@main
struct JaaymaaAdminApp: App {
    @UIApplicationDelegateAdaptor(JaaymaaAppDelegate.self) private var appDelegate
    @StateObject private var session = AdminSessionStore()

    var body: some Scene {
        WindowGroup {
            AdminRootView()
                .environmentObject(session)
        }
    }
}
