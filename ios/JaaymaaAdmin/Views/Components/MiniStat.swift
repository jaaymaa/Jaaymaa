import SwiftUI

struct MiniStat: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    let title: String
    let value: Int
    let color: Color
    var symbol: String? = nil

    var body: some View {
        DashboardMetric(title: title, value: "\(value)", symbol: symbol, accent: color)
            .animation(reduceMotion ? nil : .snappy(duration: 0.25), value: value)
    }
}
