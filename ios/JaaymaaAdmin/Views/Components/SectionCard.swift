import SwiftUI

struct SectionCard<Content: View>: View {
    let title: String
    var subtitle: String?
    var symbol: String?
    let content: Content

    init(
        title: String,
        subtitle: String? = nil,
        symbol: String? = nil,
        accent: Color = JaaymaStyle.sun,
        @ViewBuilder content: () -> Content
    ) {
        self.title = title
        self.subtitle = subtitle
        self.symbol = symbol
        self.content = content()
    }

    var body: some View {
        AdminDashboardPanel(title: title, subtitle: subtitle, symbol: symbol) {
            content
        }
    }
}

struct AdminPageHeading: View {
    let eyebrow: String
    let title: String
    let subtitle: String

    var body: some View {
        VStack(alignment: .leading, spacing: 5) {
            Text(eyebrow.uppercased())
                .font(.system(size: 10, weight: .bold, design: .rounded))
                .tracking(1.25)
                .foregroundStyle(JaaymaStyle.green)
            Text(title)
                .font(.system(size: 29, weight: .bold, design: .rounded))
                .tracking(-0.6)
                .foregroundStyle(JaaymaStyle.ink)
            Text(subtitle)
                .font(.subheadline)
                .foregroundStyle(JaaymaStyle.muted)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(.top, 4)
    }
}

