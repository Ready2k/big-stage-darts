import SwiftUI

@main
struct BigStageDartsApp: App {
    @UIApplicationDelegateAdaptor(Turner.self) private var turner

    var body: some Scene {
        WindowGroup {
            GameView()
                .ignoresSafeArea(.all, edges: [.bottom, .horizontal])
                .background(Color("Baize").ignoresSafeArea())
                .preferredColorScheme(.dark)
                .statusBarHidden(UIDevice.current.userInterfaceIdiom == .pad)
                // A finger that aims low mustn't leave the app.
                .defersSystemGestures(on: .all)
        }
    }
}

/// Turns the picture on an iPhone. Held sideways it shows the broadcast. It turns with
/// the phone, but many phones are locked upright, so the pages have buttons for it too.
final class Turner: NSObject, UIApplicationDelegate {
    private static var allowed = UIInterfaceOrientationMask.allButUpsideDown

    func application(_ application: UIApplication, supportedInterfaceOrientationsFor window: UIWindow?) -> UIInterfaceOrientationMask {
        UIDevice.current.userInterfaceIdiom == .pad ? .landscape : Self.allowed
    }

    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        NotificationCenter.default.addObserver(forName: UIScene.didActivateNotification, object: nil, queue: .main) { note in
            (note.object as? UIWindowScene).map(Self.fill)
        }
        return true
    }

    /// An iPad shows apps in windows, and gives a new version the size the old one had. The
    /// game is made for the whole screen, sideways.
    private static func fill(_ scene: UIWindowScene) {
        guard UIDevice.current.userInterfaceIdiom == .pad else { return }
        scene.sizeRestrictions?.minimumSize = scene.screen.bounds.size
        scene.requestGeometryUpdate(.iOS(interfaceOrientations: .landscape))
    }

    /// Sideways holds until `turn(sideways: false)`; a phone locked upright would turn back.
    static func turn(sideways: Bool, in view: UIView?) {
        guard UIDevice.current.userInterfaceIdiom == .phone, let window = view?.window, let scene = window.windowScene else { return }
        allowed = sideways ? .landscape : .portrait
        window.rootViewController?.setNeedsUpdateOfSupportedInterfaceOrientations()
        scene.requestGeometryUpdate(.iOS(interfaceOrientations: allowed))
        guard !sideways else { return }
        // From then on it turns with the phone again.
        DispatchQueue.main.asyncAfter(deadline: .now() + 3) {
            guard allowed == .portrait else { return }
            allowed = .allButUpsideDown
            window.rootViewController?.setNeedsUpdateOfSupportedInterfaceOrientations()
        }
    }
}
