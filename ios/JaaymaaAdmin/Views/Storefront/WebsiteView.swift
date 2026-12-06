import SwiftUI
import UIKit
import WebKit

struct WebsiteView: View {
    let url: URL
    let requestID: UUID

    @State private var retryID = UUID()
    @State private var isLoading = true
    @State private var hasLoadError = false

    var body: some View {
        ZStack {
            WebsiteWebView(
                url: url,
                requestID: requestID,
                onLoadFinished: { isLoading = false },
                onLoadFailed: {
                    isLoading = false
                    hasLoadError = true
                }
            )
            .id(retryID)

            if isLoading {
                VStack(spacing: 12) {
                    ProgressView()
                        .tint(JaaymaStyle.green)
                        .scaleEffect(1.15)
                    Text("Chargement de Jaaymaa…")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(JaaymaStyle.muted)
                }
                .padding(22)
                .background(.white.opacity(0.94), in: RoundedRectangle(cornerRadius: 20, style: .continuous))
            }

            if hasLoadError {
                VStack(spacing: 13) {
                    Image(systemName: "wifi.exclamationmark")
                        .font(.system(size: 30, weight: .semibold))
                        .foregroundStyle(JaaymaStyle.green)
                    Text("Impossible de charger Jaaymaa")
                        .font(.headline)
                        .foregroundStyle(JaaymaStyle.ink)
                    Text("Vérifie la connexion internet puis réessaie.")
                        .font(.subheadline)
                        .foregroundStyle(JaaymaStyle.muted)
                        .multilineTextAlignment(.center)
                    Button {
                        hasLoadError = false
                        isLoading = true
                        retryID = UUID()
                    } label: {
                        Label("Réessayer", systemImage: "arrow.clockwise")
                            .font(.subheadline.weight(.bold))
                            .frame(maxWidth: .infinity, minHeight: 46)
                            .foregroundStyle(.white)
                            .background(JaaymaStyle.green, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                    }
                    .buttonStyle(.plain)
                }
                .padding(22)
                .frame(maxWidth: 360)
                .background(.white, in: RoundedRectangle(cornerRadius: 22, style: .continuous))
                .shadow(color: JaaymaStyle.ink.opacity(0.08), radius: 18, y: 8)
                .padding(20)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(JaaymaStyle.paper.ignoresSafeArea())
        .onChange(of: requestID) { _, _ in
            isLoading = true
            hasLoadError = false
        }
    }
}

private struct WebsiteWebView: UIViewRepresentable {
    let url: URL
    let requestID: UUID
    let onLoadFinished: () -> Void
    let onLoadFailed: () -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(
            onLoadFinished: onLoadFinished,
            onLoadFailed: onLoadFailed
        )
    }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .default()

        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator
        webView.allowsBackForwardNavigationGestures = true
        webView.isOpaque = false
        webView.backgroundColor = UIColor(JaaymaStyle.paper)
        webView.scrollView.backgroundColor = UIColor(JaaymaStyle.paper)
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        context.coordinator.load(url, requestID: requestID, in: webView)
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {
        context.coordinator.onLoadFinished = onLoadFinished
        context.coordinator.onLoadFailed = onLoadFailed
        context.coordinator.load(url, requestID: requestID, in: webView)
    }

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate {
        var onLoadFinished: () -> Void
        var onLoadFailed: () -> Void
        private var lastRequestID: UUID?

        init(onLoadFinished: @escaping () -> Void, onLoadFailed: @escaping () -> Void) {
            self.onLoadFinished = onLoadFinished
            self.onLoadFailed = onLoadFailed
        }

        func load(_ url: URL, requestID: UUID, in webView: WKWebView) {
            guard lastRequestID != requestID else { return }
            lastRequestID = requestID
            webView.load(URLRequest(url: url, cachePolicy: .useProtocolCachePolicy, timeoutInterval: 30))
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            onLoadFinished()
            guard webView.url?.path.hasPrefix("/espace") == true else { return }
            Task { @MainActor in
                await NativePushManager.shared.syncSavedToken()
            }
        }

        func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
            handleLoadFailure(error)
        }

        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            handleLoadFailure(error)
        }

        func webView(
            _ webView: WKWebView,
            createWebViewWith configuration: WKWebViewConfiguration,
            for navigationAction: WKNavigationAction,
            windowFeatures: WKWindowFeatures
        ) -> WKWebView? {
            guard navigationAction.targetFrame == nil else { return nil }
            webView.load(navigationAction.request)
            return nil
        }

        func webView(
            _ webView: WKWebView,
            decidePolicyFor navigationAction: WKNavigationAction,
            decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
        ) {
            guard let url = navigationAction.request.url,
                  let scheme = url.scheme?.lowercased(),
                  !["http", "https", "about", "blob"].contains(scheme) else {
                decisionHandler(.allow)
                return
            }

            UIApplication.shared.open(url)
            decisionHandler(.cancel)
        }

        private func handleLoadFailure(_ error: Error) {
            guard (error as NSError).code != NSURLErrorCancelled else { return }
            onLoadFailed()
        }
    }
}
