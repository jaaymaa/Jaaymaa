import SwiftUI

@main
struct JaaymaaAdminApp: App {
    @StateObject private var session = AdminSessionStore()
    @StateObject private var nativePush = NativePushManager.shared
    @UIApplicationDelegateAdaptor(JaaymaaAppDelegate.self) private var appDelegate

    var body: some Scene {
        WindowGroup {
            AdminRootView()
                .environmentObject(session)
                .environmentObject(nativePush)
        }
    }
}
