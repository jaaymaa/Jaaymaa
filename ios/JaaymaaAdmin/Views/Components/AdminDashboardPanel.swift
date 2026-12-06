import SwiftUI

struct AdminDashboardPanel<Content: View>: View {
    let title: String
    let subtitle: String?
    let symbol: String?
    let content: Content

    init(
        title: String,
        subtitle: String? = nil,
        symbol: String? = nil,
        @ViewBuilder content: () -> Content
    ) {
        self.title = title
        self.subtitle = subtitle
        self.symbol = symbol
        self.content = content()
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 15) {
            if !title.isEmpty {
                HStack(alignment: .top, spacing: 10) {
                    if let symbol {
                        Image(systemName: symbol)
                            .font(.system(size: 13, weight: .semibold))
                            .foregroundStyle(JaaymaStyle.green)
                            .frame(width: 30, height: 30)
                            .background(JaaymaStyle.green.opacity(0.09), in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                    }
                    VStack(alignment: .leading, spacing: 3) {
                        Text(title)
                            .font(.system(size: 16, weight: .semibold, design: .rounded))
                            .foregroundStyle(JaaymaStyle.ink)
                            .accessibilityAddTraits(.isHeader)
                        if let subtitle {
                            Text(subtitle)
                                .font(.caption.weight(.medium))
                                .foregroundStyle(JaaymaStyle.muted)
                        }
                    }
                    Spacer(minLength: 0)
                }
            }

            content
        }
        .padding(17)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(.white, in: RoundedRectangle(cornerRadius: 23, style: .continuous))
        .overlay {
            RoundedRectangle(cornerRadius: 23, style: .continuous)
                .stroke(JaaymaStyle.ink.opacity(0.065), lineWidth: 1)
        }
        .shadow(color: JaaymaStyle.ink.opacity(0.035), radius: 16, x: 0, y: 7)
    }
}

struct DashboardMetric: View {
    let title: String
    let value: String
    var detail: String? = nil
    var detailTint: Color = JaaymaStyle.muted
    var symbol: String? = nil
    var accent: Color = JaaymaStyle.green

    var body: some View {
        HStack(alignment: .top, spacing: 10) {
            if let symbol {
                Image(systemName: symbol)
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(accent)
                    .frame(width: 32, height: 32)
                    .background(accent.opacity(0.09), in: RoundedRectangle(cornerRadius: 11, style: .continuous))
            }

            VStack(alignment: .leading, spacing: 4) {
                Text(title)
                    .font(.system(size: 11, weight: .medium))
                    .foregroundStyle(JaaymaStyle.muted)
                    .lineLimit(1)
                Text(value)
                    .font(.system(size: 21, weight: .semibold, design: .rounded).monospacedDigit())
                    .foregroundStyle(JaaymaStyle.ink)
                    .lineLimit(1)
                    .minimumScaleFactor(0.72)
                    .contentTransition(.numericText())
                if let detail {
                    Text(detail)
                        .font(.system(size: 10, weight: .medium))
                        .foregroundStyle(detailTint)
                        .lineLimit(1)
                }
            }
            Spacer(minLength: 0)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

struct DashboardProgressRow: View {
    let title: String
    let value: Int
    let total: Int
    let tint: Color

    private var progress: Double {
        guard total > 0 else { return 0 }
        return min(1, max(0, Double(value) / Double(total)))
    }

    var body: some View {
        VStack(spacing: 7) {
            HStack {
                HStack(spacing: 7) {
                    Circle().fill(tint).frame(width: 7, height: 7)
                    Text(title)
                        .font(.caption.weight(.medium))
                        .foregroundStyle(JaaymaStyle.muted)
                }
                Spacer()
                Text("\(value)")
                    .font(.caption.weight(.semibold).monospacedDigit())
                    .foregroundStyle(JaaymaStyle.ink)
            }
            GeometryReader { geometry in
                Capsule()
                    .fill(JaaymaStyle.ink.opacity(0.055))
                    .overlay(alignment: .leading) {
                        Capsule()
                            .fill(tint.gradient)
                            .frame(width: geometry.size.width * CGFloat(progress))
                    }
            }
            .frame(height: 6)
        }
    }
}
