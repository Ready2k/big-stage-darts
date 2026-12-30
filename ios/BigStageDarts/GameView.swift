import SwiftUI
import UIKit
import WebKit

/// The game: web pages and Python packed into the app by ./ios.sh (the folder
/// `web`). It is given to the page under addresses of its own, game://app/..., and
/// the page can go nowhere else.
struct GameView: UIViewRepresentable {
    static let home = URL(string: "game://app/ios.html")!

    static var start: URL {
        #if DEBUG
        // GitHub's test lets the app play by itself: frontend/src/ios/tryout.js.
        if ProcessInfo.processInfo.arguments.contains("-try") { return URL(string: "?try", relativeTo: home)! }
        #endif
        return home
    }

    func makeCoordinator() -> Keeper { Keeper() }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(PackedFiles(), forURLScheme: "game")
        config.userContentController.addScriptMessageHandler(context.coordinator, contentWorld: .page, name: "files")
        config.userContentController.add(context.coordinator, name: "tap")
        config.userContentController.add(context.coordinator, name: "turn")
        // In a small window an iPad says its screen is that small, so the page can't tell by itself.
        let device = UIDevice.current.userInterfaceIdiom == .pad ? "iPad" : "iPhone"
        config.userContentController.addUserScript(WKUserScript(source: "window.DEVICE = '\(device)'", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []     // the crowd is there from the start
        let view = WKWebView(frame: .zero, configuration: config)
        view.navigationDelegate = context.coordinator
        view.isOpaque = false
        view.backgroundColor = UIColor(named: "Baize")
        view.scrollView.bounces = false
        view.scrollView.contentInsetAdjustmentBehavior = .never
        #if DEBUG
        view.isInspectable = true
        #endif
        view.load(URLRequest(url: Self.start))
        return view
    }

    func updateUIView(_ view: WKWebView, context: Context) {}
}

/// Hands the page its own files.
final class PackedFiles: NSObject, WKURLSchemeHandler {
    // Browsers refuse scripts and WebAssembly that have the wrong type.
    private static let types = [
        "html": "text/html", "js": "text/javascript", "mjs": "text/javascript", "css": "text/css",
        "json": "application/json", "wasm": "application/wasm", "svg": "image/svg+xml",
        "png": "image/png", "woff2": "font/woff2", "mp3": "audio/mpeg",
    ]
    private let folder = Bundle.main.bundleURL.appendingPathComponent("web").standardizedFileURL

    func webView(_ view: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        let file = folder.appendingPathComponent(url.path).standardizedFileURL
        guard file.path.hasPrefix(folder.path + "/"), let data = try? Data(contentsOf: file, options: .mappedIfSafe) else {
            task.didFailWithError(URLError(.fileDoesNotExist))
            return
        }
        let headers = [
            "Content-Type": Self.types[file.pathExtension] ?? "application/octet-stream",
            "Content-Length": String(data.count),
        ]
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: headers)!)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ view: WKWebView, stop task: WKURLSchemeTask) {}
}

/// Keeps the saved games in the app's own folder, which iCloud and computer
/// backups include. iOS may clear what a web page saves by itself.
final class Keeper: NSObject, WKScriptMessageHandlerWithReply, WKScriptMessageHandler, WKNavigationDelegate {
    private let folder = URL.applicationSupportDirectory.appendingPathComponent("saved").standardizedFileURL
    private let buzz = UIImpactFeedbackGenerator(style: .medium)
    private let tick = UIImpactFeedbackGenerator(style: .light)

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) async -> (Any?, String?) {
        guard let body = message.body as? [String: Any] else { return (nil, "not a request") }
        do {
            switch body["do"] as? String {
            case "load":
                return (try load(), nil)
            case "save":
                guard let name = body["name"] as? String, let text = body["text"] as? String else { return (nil, "nothing to save") }
                try save(text, as: name)
                return (true, nil)
            default:
                return (nil, "unknown request")
            }
        } catch {
            return (nil, error.localizedDescription)
        }
    }

    private func load() throws -> [String: String] {
        var files: [String: String] = [:]
        guard let names = FileManager.default.enumerator(atPath: folder.path) else { return files }
        for case let name as String in names where name.hasSuffix(".json") {
            files[name] = try String(contentsOf: folder.appendingPathComponent(name), encoding: .utf8)
        }
        return files
    }

    private func save(_ text: String, as name: String) throws {
        let file = folder.appendingPathComponent(name).standardizedFileURL
        guard file.path.hasPrefix(folder.path + "/"), file.pathExtension == "json" else { throw CocoaError(.fileWriteInvalidFileName) }
        try FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
        try text.write(to: file, atomically: true, encoding: .utf8)
    }

    /// A dart is let go cleanly or lands, or the phone is to be used the other way round.
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        if message.name == "turn" {
            Turner.turn(sideways: message.body as? String == "sideways", in: message.webView)
        } else {
            (message.body as? String == "light" ? tick : buzz).impactOccurred()
        }
    }

    func webView(_ view: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        action.request.url?.scheme == "game" ? .allow : .cancel
    }

    /// iOS ends pages of apps in the background when it needs the memory.
    func webViewWebContentProcessDidTerminate(_ view: WKWebView) {
        view.load(URLRequest(url: GameView.home))
    }
}
