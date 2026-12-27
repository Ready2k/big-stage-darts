import SwiftUI

@main
struct BigStageDartsApp: App {
    var body: some Scene {
        WindowGroup {
            GameView()
                .ignoresSafeArea(.all, edges: .bottom)
                .background(Color("Baize").ignoresSafeArea())
                .preferredColorScheme(.dark)
        }
    }
}
