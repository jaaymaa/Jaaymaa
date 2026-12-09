import Combine
import Foundation
import UIKit
import UserNotifications

@MainActor
final class AdminNativePushManager: ObservableObject {
    static let shared = AdminNativePushManager()

    @Published private(set) var statusMessage = ""
    private var sessionToken: String?
    private var deviceToken: String?

    private init() {}

    func updateAdminSession(_ token: String?) async {
        if sessionToken == token {
            guard token != nil else { return }
            await enableIfAllowed()
            return
        }

        let previousToken = sessionToken
        sessionToken = token
        if let previousToken, let deviceToken {
            try? await AdminNativePushAPI.remove(token: deviceToken, sessionToken: previousToken)
        }

        guard token != nil else { return }
        await enableIfAllowed()
    }

    func unregister(sessionToken token: String) async {
        if let deviceToken {
            try? await AdminNativePushAPI.remove(token: deviceToken, sessionToken: token)
        }
        if sessionToken == token { sessionToken = nil }
    }

    func didRegister(deviceToken data: Data) {
        let token = data.map { String(format: "%02x", Int($0)) }.joined()
        guard !token.isEmpty else { return }
        deviceToken = token
        guard let sessionToken else { return }
        Task { await sync(token: token, sessionToken: sessionToken) }
    }

    func didFailToRegister(error: Error) {
        statusMessage = "Apple n’a pas enregistré cet iPhone pour les notifications. La compilation doit inclure la capacité Push Notifications et un profil autorisé."
        NSLog("Jaaymaa admin APNs registration failed: %@", error.localizedDescription)
    }

    func openNotificationSettings() {
        guard let url = URL(string: UIApplication.openSettingsURLString) else { return }
        UIApplication.shared.open(url)
    }

    private func enableIfAllowed() async {
        let center = UNUserNotificationCenter.current()
        let settings = await center.notificationSettings()
        var authorized = settings.authorizationStatus == .authorized || settings.authorizationStatus == .provisional

        if settings.authorizationStatus == .notDetermined {
            do {
                authorized = try await center.requestAuthorization(options: [.alert, .sound, .badge])
            } catch {
                statusMessage = "iOS n’a pas pu demander l’autorisation pour les notifications."
                return
            }
        }

        guard authorized else {
            statusMessage = "Autorise les notifications Jaaymaa dans Réglages iOS pour recevoir les incidents."
            return
        }

        guard let sessionToken else { return }
        if let deviceToken {
            await sync(token: deviceToken, sessionToken: sessionToken)
        } else {
            UIApplication.shared.registerForRemoteNotifications()
            statusMessage = "Enregistrement de cet iPhone auprès d’Apple…"
        }
    }

    private func sync(token: String, sessionToken: String) async {
        do {
            let configured = try await AdminNativePushAPI.register(
                token: token,
                environment: Self.apnsEnvironment,
                sessionToken: sessionToken
            )
            statusMessage = configured
                ? "Les alertes d’incident sont activées sur cet iPhone."
                : "Cet iPhone est enregistré. La configuration APNs du serveur reste nécessaire pour recevoir les alertes."
        } catch {
            statusMessage = error.localizedDescription
            NSLog("Jaaymaa admin APNs token registration failed: %@", error.localizedDescription)
        }
    }

    private static var apnsEnvironment: String {
        #if DEBUG
        return "sandbox"
        #else
        return "production"
        #endif
    }
}
