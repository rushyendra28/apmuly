import ScreenSaver
import WebKit
import os

/// The Apmuly screen saver: shows the theme the app was last left on, with the song that was playing,
/// carrying on from where it was. It can't be changed here — that's done in the app.
///
/// macOS runs savers in its own sandboxed host, so the app hands over its state as small files
/// (see `SaverFiles`). The page is the same renderer the app uses, loaded in "saver" mode (no controls).
@objc(ApmulySaverView)
final class ApmulySaverView: ScreenSaverView, WKNavigationDelegate {
    private static let frameRate = 30.0
    private static let bandCount = 24
    /// If the app stopped updating (quit) a while ago, the song is treated as paused.
    private static let staleAfter: TimeInterval = 8
    /// Covers with lyrics are a few hundred KB; anything much bigger isn't ours.
    private static let maxFileBytes: off_t = 8_000_000

    private static let logger = Logger(subsystem: "io.github.rushyendra28.apmuly.saver", category: "saver")
    private var reportedSource: String?
    private var reportedMissing = false
    private var webView: WKWebView?
    private var isReady = false
    private var state: SaverState?
    private var track: SaverTrack?
    private var appliedTrack: SaverTrack?
    private var appliedLook: String?
    private var lastRead: TimeInterval = 0
    private var sequence = 0
    private var started = ProcessInfo.processInfo.systemUptime

    override init?(frame: NSRect, isPreview: Bool) {
        super.init(frame: frame, isPreview: isPreview)
        animationTimeInterval = 1 / Self.frameRate
        wantsLayer = true
        layer?.backgroundColor = NSColor.black.cgColor
    }

    required init?(coder: NSCoder) {
        super.init(coder: coder)
        animationTimeInterval = 1 / Self.frameRate
    }

    override func startAnimation() {
        super.startAnimation()
        started = ProcessInfo.processInfo.systemUptime
        loadState()
        makeWebView()
    }

    override func stopAnimation() {
        super.stopAnimation()
        webView?.removeFromSuperview()
        webView = nil
        isReady = false
        appliedTrack = nil
        appliedLook = nil
    }

    override func animateOneFrame() {
        guard isReady, webView != nil else { return }
        let now = ProcessInfo.processInfo.systemUptime
        if now - lastRead >= 1 { loadState(); lastRead = now }
        applyLook()
        applyTrack()
        sendFrame(now: now)
    }

    // MARK: - Web view

    private func makeWebView() {
        guard webView == nil else { return }
        guard let root = Bundle(for: Self.self).resourceURL?.appendingPathComponent("Renderer", isDirectory: true) else { return }
        let configuration = WKWebViewConfiguration()
        configuration.setURLSchemeHandler(RendererSchemeHandler(root: root), forURLScheme: RendererSchemeHandler.scheme)
        let view = WKWebView(frame: bounds, configuration: configuration)
        view.autoresizingMask = [.width, .height]
        view.setValue(false, forKey: "drawsBackground")
        view.navigationDelegate = self
        addSubview(view)
        webView = view

        var components = URLComponents(url: RendererSchemeHandler.entryURL, resolvingAgainstBaseURL: false)
        var items = [URLQueryItem(name: "saver", value: "1")]
        if let variant = state?.variants[state?.theme ?? ""] { items.append(URLQueryItem(name: "variant", value: variant)) }
        if let appearance = state?.appearance { items.append(URLQueryItem(name: "appearance", value: appearance)) }
        components?.queryItems = items
        view.load(URLRequest(url: components?.url ?? RendererSchemeHandler.entryURL))
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        // The page registers window.apmuly as a module loads; give it a moment, then start feeding it.
        pollUntilReady(attempts: 40)
    }

    private func pollUntilReady(attempts: Int) {
        webView?.evaluateJavaScript("typeof window.apmuly === 'object'") { [weak self] result, _ in
            MainActor.assumeIsolated {
                guard let self else { return }
                if (result as? Bool) == true {
                    self.isReady = true
                } else if attempts > 0 {
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) { self.pollUntilReady(attempts: attempts - 1) }
                }
            }
        }
    }

    // MARK: - State

    /// Reads a hand-over file only if it is really ours: a regular file (no symlink) owned by this user,
    /// not writable by anyone else, and of sane size. The shared folder is readable by every user on the Mac.
    private static func trustedData(at url: URL) -> Data? {
        var info = stat()
        guard lstat(url.path, &info) == 0,
              (info.st_mode & S_IFMT) == S_IFREG,
              info.st_uid == getuid(),
              info.st_mode & (S_IWGRP | S_IWOTH) == 0,
              info.st_size > 0, info.st_size <= maxFileBytes
        else { return nil }
        return try? Data(contentsOf: url)
    }

    private func loadState() {
        // The newest copy wins (both locations are written by the app).
        let wall = Date().timeIntervalSince1970
        var best: (state: SaverState, track: SaverTrack?)?
        for directory in SaverFiles.readDirectories() {
            guard let data = Self.trustedData(at: directory.appendingPathComponent(SaverFiles.stateName)),
                  let found = try? JSONDecoder().decode(SaverState.self, from: data),
                  found.writtenAt <= wall + 60 else { continue }
            if let current = best, current.state.writtenAt >= found.writtenAt { continue }
            let trackData = Self.trustedData(at: directory.appendingPathComponent(SaverFiles.trackName))
            best = (found, trackData.flatMap { try? JSONDecoder().decode(SaverTrack.self, from: $0) })
            if reportedSource != directory.path {
                reportedSource = directory.path
                Self.logger.info("Reading Apmuly state from \(directory.path, privacy: .public)")
            }
        }
        if let best {
            state = best.state
            if let track = best.track { self.track = track }
        } else if !reportedMissing {
            reportedMissing = true
            Self.logger.error("No trusted Apmuly state readable by the screen saver (is the app running?)")
        }
    }

    private func call(_ function: String, _ argument: String) {
        webView?.callAsyncJavaScript("window.apmuly && window.apmuly.\(function)(arg)", arguments: ["arg": argument], in: nil, in: .page) { _ in }
    }

    /// Theme, view, look and options (only when they change).
    private func applyLook() {
        guard let state else { return }
        let key = [state.theme, state.mode, state.appearance ?? "-", String(state.emoji)].joined(separator: "|")
        guard key != appliedLook else { return }
        appliedLook = key
        call("setOptions", #"{"sheet":true,"pacing":false,"emoji":\#(state.emoji)}"#)
        call("setTheme", state.theme)
        call("setMode", state.mode)
        if let appearance = state.appearance { call("setAppearance", appearance) }
    }

    /// Replays the song's setTrack / setPalette / setArtwork / setLyrics / setInsights.
    private func applyTrack() {
        guard let track, track != appliedTrack else { return }
        appliedTrack = track
        for function in ["setTrack", "setPalette", "setArtwork", "setLyrics", "setInsights"] {
            if let json = track.calls[function] { call(function, json) }
        }
    }

    private func sendFrame(now: TimeInterval) {
        let wall = Date().timeIntervalSince1970
        var decks = "[]"
        if let state, let id = state.trackID {
            let age = max(0, wall - state.writtenAt)
            let running = state.isRunning && age < Self.staleAfter
            let position = state.position + (running ? age : 0)
            decks = #"[{"trackID":\#(Self.quote(id)),"role":"current","position":\#(position),"isRunning":\#(running),"opacity":1}]"#
        }
        sequence += 1
        // No audio tap here: a slow breathing spectrum and a soft pulse keep the visuals alive.
        let t = now - started
        let beat = (t.truncatingRemainder(dividingBy: 0.5)) < 0.06
        var bands: [Double] = []
        for i in 0..<Self.bandCount {
            let index = Double(i)
            let low: Double = i < 5 ? (beat ? 0.55 : 0.3) : 0
            let shimmer = 0.08 * sin(t * (0.8 + index * 0.1) + index)
            bands.append(min(1.0, low + 0.22 + shimmer))
        }
        let list = bands.map { String(format: "%.3f", $0) }.joined(separator: ",")
        call("setFrame", #"{"decks":\#(decks),"energy":{"seq":\#(sequence),"bass":\#(beat ? 0.3 : 0.05),"level":0.2,"bands":[\#(list)]}}"#)
    }

    private static func quote(_ text: String) -> String {
        (try? JSONEncoder().encode(text)).map { String(decoding: $0, as: UTF8.self) } ?? "\"\""
    }
}
