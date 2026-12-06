import SwiftUI

struct AdminShellView: View {
    let onReturnToApp: () -> Void

    @EnvironmentObject private var session: AdminSessionStore
    @Environment(\.horizontalSizeClass) private var sizeClass
    @State private var sidebarSelection: AdminSection? = .overview
    @State private var tabSelection: AdminTab = .overview

    init(onReturnToApp: @escaping () -> Void = {}) {
        self.onReturnToApp = onReturnToApp
    }

    var body: some View {
        Group {
            if sizeClass == .regular {
                NavigationSplitView {
                    List(selection: $sidebarSelection) {
                        Section("Plateforme") {
                            ForEach(AdminSection.allCases) { section in
                                Label(section.title, systemImage: section.symbol)
                                    .tag(section)
                                    .padding(.vertical, 3)
                                    .listRowBackground(
                                        sidebarSelection == section
                                            ? JaaymaStyle.nightPanel.opacity(0.92)
                                            : Color.clear
                                    )
                                    .listRowSeparatorTint(JaaymaStyle.paper.opacity(0.1))
                            }
                        }
                    }
                    .listStyle(.sidebar)
                    .scrollContentBackground(.hidden)
                    .background(JaaymaStyle.night)
                    .navigationTitle("Jaaymaa Admin")
                    .toolbar {
                        ToolbarItem(placement: .topBarLeading) {
                            returnToAppButton
                        }
                        ToolbarItem(placement: .topBarTrailing) {
                            signOutButton
                        }
                    }
                } detail: {
                    NavigationStack {
                        AdminSectionView(section: sidebarSelection ?? .overview)
                    }
                    .toolbar {
                        ToolbarItem(placement: .topBarLeading) {
                            returnToAppButton
                        }
                    }
                }
                .tint(JaaymaStyle.sun)
            } else {
                TabView(selection: $tabSelection) {
                    Tab(AdminTab.overview.title, systemImage: AdminTab.overview.symbol, value: AdminTab.overview) {
                        NavigationStack { AdminSectionView(section: .overview) }
                            .toolbar { ToolbarItem(placement: .topBarLeading) { returnToAppButton } }
                    }
                    Tab(AdminTab.shops.title, systemImage: AdminTab.shops.symbol, value: AdminTab.shops) {
                        NavigationStack { AdminSectionView(section: .shops) }
                            .toolbar { ToolbarItem(placement: .topBarLeading) { returnToAppButton } }
                    }
                    Tab(AdminTab.accounts.title, systemImage: AdminTab.accounts.symbol, value: AdminTab.accounts) {
                        NavigationStack { AdminSectionView(section: .accounts) }
                            .toolbar { ToolbarItem(placement: .topBarLeading) { returnToAppButton } }
                    }
                    Tab(AdminTab.subscriptions.title, systemImage: AdminTab.subscriptions.symbol, value: AdminTab.subscriptions) {
                        NavigationStack { AdminSectionView(section: .subscriptions) }
                            .toolbar { ToolbarItem(placement: .topBarLeading) { returnToAppButton } }
                    }
                    Tab(AdminTab.more.title, systemImage: AdminTab.more.symbol, value: AdminTab.more) {
                        NavigationStack { AdminMoreView() }
                            .toolbar { ToolbarItem(placement: .topBarLeading) { returnToAppButton } }
                    }
                }
                .tint(JaaymaStyle.sun)
                .sensoryFeedback(.selection, trigger: tabSelection)
            }
        }
        .toolbarBackgroundVisibility(.visible, for: .tabBar)
    }

    private var signOutButton: some View {
        Button {
            Task { await session.signOut() }
        } label: {
            Image(systemName: "rectangle.portrait.and.arrow.right")
        }
        .accessibilityLabel("Se déconnecter")
    }

    private var returnToAppButton: some View {
        Button(action: onReturnToApp) {
            Label("Boutique", systemImage: "arrow.uturn.backward")
        }
        .accessibilityLabel("Retourner à Jaaymaa")
    }
}

