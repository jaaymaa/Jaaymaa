import UIKit
import UserNotifications

extension Notification.Name {
    static let jaaymaaOpenSellerRoute = Notification.Name("jaaymaa.open-seller-route")
}

@MainActor
final class NativePushRouteStore {
    static let shared = NativePushRouteStore()
    private var pendingPath: String?

    private init() {}

    func open(_ path: String) {
        pendingPath = path
        NotificationCenter.default.post(name: .jaaymaaOpenSellerRoute, object: nil)
    }

    func takePendingPath() -> String? {
        defer { pendingPath = nil }
        return pendingPath
    }
}

@MainActor
final class JaaymaaAppDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
    ) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        NativePushManager.shared.registerOnLaunchIfNeeded()
        return true
    }

    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        NativePushManager.shared.didRegister(deviceToken: deviceToken)
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        NativePushManager.shared.didFailToRegister(error: error)
    }

    func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        willPresent notification: UNNotification,
        withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
    ) {
        completionHandler([.banner, .sound])
    }

    func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        didReceive response: UNNotificationResponse,
        withCompletionHandler completionHandler: @escaping () -> Void
    ) {
        if let path = response.notification.request.content.userInfo["path"] as? String {
            Task { @MainActor in
                NativePushRouteStore.shared.open(path)
            }
        }
        completionHandler()
    }
}
