import Foundation

enum AdminNativePushAPI {
    private static let endpoint = JaaymaaEndpoints.baseURL.appending(path: "/api/admin/ios/push")

    static func register(token: String, environment: String, sessionToken: String) async throws -> Bool {
        let body = try JSONSerialization.data(withJSONObject: [
            "token": token,
            "environment": environment,
        ])
        let data = try await send(method: "POST", body: body, sessionToken: sessionToken)
        do {
            return try JSONDecoder().decode(RegistrationResponse.self, from: data).configured
        } catch {
            throw AdminNativePushAPIError.message("L’iPhone est enregistré, mais l’état des alertes n’a pas pu être vérifié.")
        }
    }

    static func remove(token: String, sessionToken: String) async throws {
        let body = try JSONSerialization.data(withJSONObject: ["token": token])
        _ = try await send(method: "DELETE", body: body, sessionToken: sessionToken)
    }

    private static func send(method: String, body: Data, sessionToken: String) async throws -> Data {
        var request = URLRequest(url: endpoint, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 20)
        request.httpMethod = method
        request.httpBody = body
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("Bearer \(sessionToken)", forHTTPHeaderField: "Authorization")

        let (data, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse else {
            throw AdminNativePushAPIError.message("Impossible de joindre Jaaymaa pour enregistrer les notifications.")
        }
        guard (200..<300).contains(http.statusCode) else {
            let message = (try? JSONDecoder().decode(ErrorResponse.self, from: data).error)
            throw AdminNativePushAPIError.message(message ?? "L’iPhone n’a pas pu être enregistré pour les notifications.")
        }
        return data
    }
}

private struct RegistrationResponse: Decodable {
    let success: Bool
    let configured: Bool
}

private struct ErrorResponse: Decodable {
    let error: String
}

private enum AdminNativePushAPIError: LocalizedError {
    case message(String)

    var errorDescription: String? {
        if case .message(let message) = self { return message }
        return nil
    }
}
