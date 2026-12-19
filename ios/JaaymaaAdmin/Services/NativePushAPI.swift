import Foundation
import WebKit

enum NativePushAPIError: LocalizedError {
    case sellerSessionMissing
    case message(String)

    var errorDescription: String? {
        switch self {
        case .sellerSessionMissing:
            return "Connecte-toi à ton espace vendeur pour activer les notifications."
        case .message(let message):
            return message
        }
    }
}

struct NativePushStatus: Decodable {
    let enabled: Bool
    let configured: Bool
}

struct NativePushRegistrationResult: Decodable {
    let success: Bool
    let configured: Bool
}

enum NativePushAPI {
    private static let endpoint = JaaymaaEndpoints.baseURL.appending(path: "/api/notifications/native")

    static func status(deviceToken: String? = nil) async throws -> NativePushStatus {
        let data = try await send(method: "GET", deviceToken: deviceToken)
        do {
            return try JSONDecoder().decode(NativePushStatus.self, from: data)
        } catch {
            throw NativePushAPIError.message("Impossible de vérifier les notifications sur cet appareil.")
        }
    }

    static func register(token: String, environment: String) async throws -> NativePushRegistrationResult {
        let body = try JSONSerialization.data(withJSONObject: [
            "token": token,
            "environment": environment,
        ])
        let data = try await send(method: "POST", body: body)
        do {
            return try JSONDecoder().decode(NativePushRegistrationResult.self, from: data)
        } catch {
            throw NativePushAPIError.message("L’iPhone n’a pas pu être enregistré pour les notifications.")
        }
    }

    static func remove(token: String) async throws {
        let body = try JSONSerialization.data(withJSONObject: ["token": token])
        _ = try await send(method: "DELETE", body: body)
    }

    private static func send(method: String, body: Data? = nil, deviceToken: String? = nil) async throws -> Data {
        var request = URLRequest(url: endpoint, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 20)
        request.httpMethod = method
        request.setValue("application/json", forHTTPHeaderField: "Accept")

        if let body {
            request.httpBody = body
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        }
        if let deviceToken {
            request.setValue(deviceToken, forHTTPHeaderField: "X-Jaaymaa-Device-Token")
        }

        request.setValue(try await sellerCookieHeader(), forHTTPHeaderField: "Cookie")
        let (data, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse else {
            throw NativePushAPIError.message("Impossible de joindre Jaaymaa pour le moment.")
        }
        guard (200..<300).contains(http.statusCode) else {
            if http.statusCode == 401 {
                throw NativePushAPIError.sellerSessionMissing
            }
            let apiError = try? JSONDecoder().decode(NativePushErrorPayload.self, from: data).error
            throw NativePushAPIError.message(apiError ?? "Les notifications ne sont pas disponibles pour le moment.")
        }
        return data
    }

    private static func sellerCookieHeader() async throws -> String {
        let cookieStore = await WKWebsiteDataStore.default().httpCookieStore
        let cookies: [HTTPCookie] = await withCheckedContinuation { continuation in
            cookieStore.getAllCookies { cookies in
                continuation.resume(returning: cookies)
            }
        }
        guard let session = cookies.first(where: {
            let domain = $0.domain.lowercased()
            let cookieHost = domain.trimmingCharacters(in: CharacterSet(charactersIn: "."))
            return $0.name == "jaay_session" && cookieHost == JaaymaaEndpoints.host
        }) else {
            throw NativePushAPIError.sellerSessionMissing
        }
        return "\(session.name)=\(session.value)"
    }
}

private struct NativePushErrorPayload: Decodable {
    let error: String
}
