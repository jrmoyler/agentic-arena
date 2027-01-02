import UIKit
import WebKit

@main
final class ArenaApp: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication,
                     configurationForConnecting session: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let config = UISceneConfiguration(name: nil, sessionRole: session.role)
        config.delegateClass = ArenaScene.self
        return config
    }
}

final class ArenaScene: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private let arena = ArenaController()

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession,
               options connectionOptions: UIScene.ConnectionOptions) {
        guard let screen = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: screen)
        window.rootViewController = arena
        self.window = window
        window.makeKeyAndVisible()
    }

    func sceneWillResignActive(_ scene: UIScene) {
        arena.pause()
    }
}

private enum SaveError: Error { case invalid }

// Game and favorites are independent keys. Serialized atomic commits prevent
// web process eviction and file-origin changes from erasing a campaign.
private final class Saves {
    private let queue = DispatchQueue(label: "arena.saves", qos: .utility)
    private var values = [String: String]()
    private func file() throws -> URL {
        let folder = try FileManager.default.url(for: .applicationSupportDirectory,
            in: .userDomainMask, appropriateFor: nil, create: true)
        return folder.appendingPathComponent("arena.json")
    }

    func restore() throws -> String {
        try queue.sync {
            let url = try file()
            if FileManager.default.fileExists(atPath: url.path) {
                values = try JSONDecoder().decode([String: String].self, from: Data(contentsOf: url))
            }
            let data = try JSONEncoder().encode(values)
            return "window.arenaSaved = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob('\(data.base64EncodedString())'), c => c.charCodeAt(0))));"
        }
    }

    func commit(_ key: String, value: String?, failure: @escaping () -> Void) {
        queue.async {
            do {
                guard key.hasPrefix("arena-"), key.count <= 128 else { throw SaveError.invalid }
                self.values[key] = value
                let data = try JSONEncoder().encode(self.values)
                try data.write(to: self.file(), options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
            } catch {
                DispatchQueue.main.async { failure() }
            }
        }
    }
}

final class ArenaController: UIViewController, WKNavigationDelegate, WKScriptMessageHandler {
    private let saves = Saves()
    private var game: WKWebView?
    private var loaded = false
    private let retry = UIButton(type: .system)
    private let progress = UIActivityIndicatorView(style: .large)
    private let background = UIColor(red: 0.02, green: 0.039, blue: 0.094, alpha: 1)
    private let entry = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "Game")

    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }
    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = background
        progress.color = .white
        retry.setTitle("Couldn’t open the arena. Tap to retry.", for: .normal)
        retry.tintColor = .white
        retry.addTarget(self, action: #selector(start), for: .touchUpInside)
        for control in [progress, retry] as [UIView] {
            view.addSubview(control)
            control.translatesAutoresizingMaskIntoConstraints = false
            NSLayoutConstraint.activate([
                control.centerXAnchor.constraint(equalTo: view.centerXAnchor),
                control.centerYAnchor.constraint(equalTo: view.centerYAnchor),
                control.heightAnchor.constraint(greaterThanOrEqualToConstant: 48)
            ])
        }
        start()
    }

    @objc private func start() {
        loaded = false
        retry.isHidden = true
        progress.startAnimating()
        game?.configuration.userContentController.removeScriptMessageHandler(forName: "arena")
        game?.removeFromSuperview()
        game = nil
        guard let entry, let boot = try? saves.restore() else { failed(); return }
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.userContentController.addUserScript(WKUserScript(source: boot,
            injectionTime: .atDocumentStart, forMainFrameOnly: true))
        config.userContentController.add(Bridge(self), name: "arena")
        let web = WKWebView(frame: view.bounds, configuration: config)
        game = web
        web.isHidden = true
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.navigationDelegate = self
        web.isOpaque = false
        web.backgroundColor = background
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.scrollView.bounces = false
        web.allowsLinkPreview = false
        view.insertSubview(web, at: 0)
        web.loadFileURL(entry, allowingReadAccessTo: entry.deletingLastPathComponent())
        DispatchQueue.main.asyncAfter(deadline: .now() + 15) { [weak self, weak web] in
            guard let self, let web, self.game === web, !self.loaded else { return }
            self.failed()
        }
    }

    private func failed() {
        game?.isHidden = true
        progress.stopAnimating()
        retry.isHidden = false
    }

    func pause() {
        game?.evaluateJavaScript("window.arenaNative?.pause()")
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        if webView === game { start() }
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url, url.isFileURL,
              url.standardizedFileURL == entry?.standardizedFileURL,
              action.targetFrame?.isMainFrame == true else {
            decisionHandler(.cancel)
            return
        }
        // Reload with a fresh snapshot instead of replaying the initial user script.
        if action.navigationType == .reload {
            decisionHandler(.cancel)
            DispatchQueue.main.async { [weak self] in self?.start() }
        } else {
            decisionHandler(.allow)
        }
    }

    private func warn() {
        guard presentedViewController == nil else { return }
        let alert = UIAlertController(title: "Progress couldn’t be saved",
           message: "Check available storage. Keep the game open until your next move saves.",
           preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "OK", style: .default))
        present(alert, animated: true)
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.webView === game, message.frameInfo.isMainFrame,
              (message.frameInfo.request.url ?? game?.url)?.standardizedFileURL == entry?.standardizedFileURL else { return }
        if let item = message.body as? [String: Any], let key = item["key"] as? String {
            let value = item["value"] as? String
            guard value != nil || item["remove"] as? Bool == true else { return }
            saves.commit(key, value: value) { [weak self] in self?.warn() }
            return
        }
        switch message.body as? String {
        case "ready":
            progress.stopAnimating()
            retry.isHidden = true
            loaded = true
            game?.isHidden = false
            #if targetEnvironment(simulator)
            if ProcessInfo.processInfo.arguments.contains("-ArenaSmoke") {
                try? Data("ready".utf8).write(to: URL(fileURLWithPath: NSTemporaryDirectory()).appendingPathComponent("arena-ready"))
            }
            #endif
        case "impact": UIImpactFeedbackGenerator(style: .medium).impactOccurred()
        case "select": UISelectionFeedbackGenerator().selectionChanged()
        case "win": UINotificationFeedbackGenerator().notificationOccurred(.success)
        case "loss": UINotificationFeedbackGenerator().notificationOccurred(.warning)
        case "share":
            game?.takeSnapshot(with: nil) { [weak self] image, _ in
                guard let self, let image, self.presentedViewController == nil else { return }
                let share = UIActivityViewController(activityItems: [image, "Agentic Arena"], applicationActivities: nil)
                share.popoverPresentationController?.sourceView = self.view
                share.popoverPresentationController?.sourceRect = CGRect(
                    x: self.view.bounds.midX, y: self.view.bounds.midY, width: 1, height: 1)
                self.present(share, animated: true)
            }
        default: break
        }
    }
}

// WKUserContentController retains its handlers.
private final class Bridge: NSObject, WKScriptMessageHandler {
    weak var owner: ArenaController?
    init(_ owner: ArenaController) { self.owner = owner }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        owner?.userContentController(controller, didReceive: message)
    }
}
