import SwiftUI
import Combine

@MainActor
final class AdminSessionStore: ObservableObject {
    @Published private(set) var token: String? = SecureTokenStore.read()
    @Published private(set) var phone: String?

    private struct CachedSection {
        let data: AdminSectionData
        let expiresAt: Date
    }

    private var sectionCache: [String: CachedSection] = [:]
    private let sectionCacheLifetime: TimeInterval = 180

    var isSignedIn: Bool { token != nil }

    func cachedSectionData(for key: String) -> AdminSectionData? {
        guard let cached = sectionCache[key] else { return nil }
        guard cached.expiresAt > Date() else {
            sectionCache.removeValue(forKey: key)
            return nil
        }
        return cached.data
    }

    func cacheSectionData(_ data: AdminSectionData, for key: String) {
        let now = Date()
        sectionCache = sectionCache.filter { $0.value.expiresAt > now }
        sectionCache[key] = CachedSection(data: data, expiresAt: now.addingTimeInterval(sectionCacheLifetime))
    }

    func clearSectionCache() {
        sectionCache.removeAll()
    }

    func signIn(phone: String, password: String) async throws {
        let response: LoginResponse = try await AdminAPI.shared.login(phone: phone, password: password)
        guard SecureTokenStore.save(response.accessToken) else {
            throw AdminAPIError.message("La session n’a pas pu être enregistrée sur cet appareil.")
        }
        clearSectionCache()
        self.token = response.accessToken
        self.phone = response.admin.phone
    }

    func signOut() async {
        if let token {
            await AdminNativePushManager.shared.unregister(sessionToken: token)
            try? await AdminAPI.shared.logout(token: token)
        }
        SecureTokenStore.clear()
        clearSectionCache()
        token = nil
        phone = nil
    }

    func invalidate() {
        SecureTokenStore.clear()
        clearSectionCache()
        token = nil
        phone = nil
    }
}

