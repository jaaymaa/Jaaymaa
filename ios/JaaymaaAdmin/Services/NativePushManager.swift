import Combine
import Foundation
import UIKit
import UserNotifications

@MainActor
final class NativePushManager: ObservableObject {
    static let shared = NativePushManager()

    private let enabledKey = "jaayma.native-push.enabled"
    private let configuredKey = "jaayma.native-push.configured"
    private var deviceToken: String?

    @Published private(set) var isEnabled: Bool
    @Published private(set) var isBusy = false
    @Published private(set) var permissionDenied = false
    @Published private(set) var statusMessage: String

    private init() {
        let enabled = UserDefaults.standard.bool(forKey: enabledKey)
        isEnabled = enabled
        if enabled {
            statusMessage = UserDefaults.standard.bool(forKey: configuredKey)
                ? "Les alertes de commande sont activées sur cet iPhone."
                : "Cet iPhone est enregistré. La configuration APNs du serveur reste nécessaire pour recevoir les alertes."
        } else {
            statusMessage = "Active les alertes pour être prévenu dès qu’une commande arrive."
        }
    }

    func enableNotifications() async {
        guard !isBusy else { return }
        isBusy = true
        defer { isBusy = false }

        do {
            _ = try await NativePushAPI.status()
        } catch {
            statusMessage = error.localizedDescription
            return
        }

        let center = UNUserNotificationCenter.current()
        let settings = await center.notificationSettings()
        if settings.authorizationStatus == .denied {
            permissionDenied = true
            statusMessage = "Les notifications sont refusées. Autorise-les dans Réglages iOS pour cet iPhone."
            return
        }

        if settings.authorizationStatus == .notDetermined {
            do {
                let granted = try await center.requestAuthorization(options: [.alert, .sound, .badge])
                guard granted else {
                    permissionDenied = true
                    statusMessage = "Autorise les notifications Jaaymaa dans Réglages iOS pour recevoir les commandes."
                    return
                }
            } catch {
                statusMessage = "La demande d’autorisation iOS a échoué. Réessaie depuis le compte Jaaymaa."
                return
            }
        }

        permissionDenied = false
        setEnabled(true)
        if let deviceToken {
            await sync(token: deviceToken)
        } else {
            statusMessage = "Autorisation donnée. Enregistrement de cet iPhone auprès d’Apple…"
            UIApplication.shared.registerForRemoteNotifications()
        }
    }

    func disableNotifications() async {
        guard !isBusy else { return }
        guard let deviceToken else {
            statusMessage = "Attends la fin de l’enregistrement Apple avant de désactiver cet appareil."
            return
        }

        isBusy = true
        defer { isBusy = false }
        do {
            try await NativePushAPI.remove(token: deviceToken)
            setEnabled(false)
            statusMessage = "Les alertes de commande sont désactivées sur cet iPhone."
        } catch {
            statusMessage = error.localizedDescription
        }
    }

    func registerOnLaunchIfNeeded() {
        guard isEnabled else { return }
        Task {
            let settings = await UNUserNotificationCenter.current().notificationSettings()
            guard settings.authorizationStatus == .authorized || settings.authorizationStatus == .provisional else { return }
            UIApplication.shared.registerForRemoteNotifications()
        }
    }

    func refreshAuthorizationStatus() async {
        let settings = await UNUserNotificationCenter.current().notificationSettings()
        permissionDenied = settings.authorizationStatus == .denied
        if permissionDenied {
            statusMessage = "Les notifications sont refusées. Autorise-les dans Réglages iOS pour cet iPhone."
        }
    }

    func openNotificationSettings() {
        guard let url = URL(string: UIApplication.openSettingsURLString) else { return }
        UIApplication.shared.open(url)
    }

    func didRegister(deviceToken data: Data) {
        let token = data.map { String(format: "%02x", Int($0)) }.joined()
        guard !token.isEmpty else { return }
        deviceToken = token
        guard isEnabled else { return }
        Task { await sync(token: token) }
    }

    func didFailToRegister(error: Error) {
        _ = error
        setEnabled(false)
        statusMessage = "iOS n’a pas enregistré cet iPhone pour les notifications. La compilation doit être signée avec la capacité Push Notifications."
    }

    func syncSavedToken() async {
        guard isEnabled, let deviceToken else { return }
        do {
            let status = try await NativePushAPI.status(deviceToken: deviceToken)
            if status.enabled {
                UserDefaults.standard.set(status.configured, forKey: configuredKey)
                statusMessage = status.configured
                    ? "Les alertes de commande sont activées sur cet iPhone."
                    : "Cet iPhone est enregistré. La configuration APNs du serveur reste nécessaire pour recevoir les alertes."
                return
            }
        } catch {
            statusMessage = error.localizedDescription
            return
        }
        await sync(token: deviceToken)
    }

    private func sync(token: String) async {
        do {
            let result = try await NativePushAPI.register(token: token, environment: Self.apnsEnvironment)
            UserDefaults.standard.set(result.configured, forKey: configuredKey)
            statusMessage = result.configured
                ? "Les alertes de commande sont activées sur cet iPhone."
                : "Cet iPhone est enregistré. La configuration APNs du serveur reste nécessaire pour recevoir les alertes."
        } catch {
            statusMessage = error.localizedDescription
        }
    }

    private func setEnabled(_ enabled: Bool) {
        isEnabled = enabled
        UserDefaults.standard.set(enabled, forKey: enabledKey)
        if !enabled {
            UserDefaults.standard.set(false, forKey: configuredKey)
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
