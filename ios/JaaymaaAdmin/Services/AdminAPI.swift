import Foundation

struct AdminAPI {
    static let shared = AdminAPI()
    private let baseURL = JaaymaaEndpoints.baseURL

    func login(phone: String, password: String) async throws -> LoginResponse {
        var request = URLRequest(url: baseURL.appending(path: "/api/admin/ios/auth"))
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONSerialization.data(withJSONObject: ["phone": phone, "password": password])
        return try await send(request)
    }

    func logout(token: String) async throws {
        var request = URLRequest(url: baseURL.appending(path: "/api/admin/ios/auth"))
        request.httpMethod = "DELETE"
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        let _: EmptyResponse = try await send(request)
    }

    func get<T: Decodable>(
        _ section: AdminSection,
        token: String,
        page: Int = 1,
        query: String = "",
        filters: [String: String] = [:]
    ) async throws -> T {
        var components = URLComponents(url: baseURL.appending(path: "/api/admin/ios/\(section.endpoint)"), resolvingAgainstBaseURL: false)!
        components.queryItems = [URLQueryItem(name: "page", value: String(page))]
        if !query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            components.queryItems?.append(URLQueryItem(name: "q", value: query))
        }
        for (name, value) in filters where !value.isEmpty {
            components.queryItems?.append(URLQueryItem(name: name, value: value))
        }
        var request = URLRequest(url: components.url!)
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        return try await send(request)
    }

    func updateSettings(token: String, values: [String: Any]) async throws {
        try await patch("settings", token: token, values: values)
    }

    func patch(_ section: String, token: String, values: [String: Any]) async throws {
        var request = URLRequest(url: baseURL.appending(path: "/api/admin/ios/\(section)"))
        request.httpMethod = "PATCH"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        request.httpBody = try JSONSerialization.data(withJSONObject: values)
        let _: EmptyResponse = try await send(request)
    }

    func patchResult<T: Decodable>(
        _ section: String,
        token: String,
        values: [String: Any]
    ) async throws -> T {
        var request = URLRequest(url: baseURL.appending(path: "/api/admin/ios/\(section)"))
        request.httpMethod = "PATCH"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        request.httpBody = try JSONSerialization.data(withJSONObject: values)
        return try await send(request)
    }

    func getRealtimeAnalytics(token: String) async throws -> AdminAnalyticsRealtime {
        try await get(.analytics, token: token, filters: ["realtime": "true"])
    }

    func sendNotification(token: String, values: [String: Any]) async throws {
        var request = URLRequest(url: baseURL.appending(path: "/api/admin/ios/notifications"))
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        request.httpBody = try JSONSerialization.data(withJSONObject: values)
        let _: EmptyResponse = try await send(request)
    }

    func sendWhatsAppTest(token: String) async throws -> Bool {
        let result: AdminTestResult = try await patchResult(
            "settings",
            token: token,
            values: ["action": "send_whatsapp_test"]
        )
        return result.success
    }

    func load(
        _ section: AdminSection,
        token: String,
        page: Int,
        query: String,
        filters: [String: String] = [:]
    ) async throws -> AdminSectionData {
        switch section {
        case .overview:
            return .overview(try await get(section, token: token, page: page, query: query, filters: filters))
        case .shops:
            return .shops(try await get(section, token: token, page: page, query: query, filters: filters))
        case .subscriptions:
            return .subscriptions(try await get(section, token: token, page: page, query: query, filters: filters))
        case .accounts:
            return .accounts(try await get(section, token: token, page: page, query: query, filters: filters))
        case .products:
            return .products(try await get(section, token: token, page: page, query: query, filters: filters))
        case .payments:
            return .payments(try await get(section, token: token, page: page, query: query, filters: filters))
        case .logs:
            return .logs(try await get(section, token: token, page: page, query: query, filters: filters))
        case .analytics:
            return .analytics(try await get(section, token: token, page: page, query: query, filters: filters))
        case .notifications:
            return .notifications(try await get(section, token: token, page: page, query: query, filters: filters))
        case .settings:
            return .settings(try await get(section, token: token, page: page, query: query, filters: filters))
        }
    }

    func send<T: Decodable>(_ request: URLRequest) async throws -> T {
        var request = request
        request.timeoutInterval = 25
        let (data, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw AdminAPIError.invalidResponse }
        guard (200..<300).contains(http.statusCode) else {
            let message = try? JSONDecoder().decode(APIErrorPayload.self, from: data).error
            if http.statusCode == 401 { throw AdminAPIError.unauthorized }
            if http.statusCode == 403 { throw AdminAPIError.accessRevoked }
            throw AdminAPIError.message(message ?? "Impossible de joindre Jaaymaa pour le moment.")
        }
        if T.self == EmptyResponse.self, data.isEmpty {
            return EmptyResponse() as! T
        }
        do {
            return try JSONDecoder().decode(T.self, from: data)
        } catch {
            throw AdminAPIError.invalidResponse
        }
    }
}

