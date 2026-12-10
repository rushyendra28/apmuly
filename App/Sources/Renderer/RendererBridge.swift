import AppKit
import ApmulyCore
import Combine
import Foundation
import os
import WebKit

/// Owns the 3D renderer web view and streams playback state into it at ~30 Hz.
@MainActor
final class RendererBridge: NSObject, ObservableObject {
    private static let logger = Logger(subsystem: "io.github.rushyendra28.apmuly", category: "renderer")
    private static let modeKey = "stageMode"
    private static let themeKey = "stageTheme"
    private static let pacingKey = "livePacing"
    private static let tickInterval: TimeInterval = 1.0 / 30
    private static let handlerName = "apmuly"

    @Published private(set) var mode: StageMode
    @Published private(set) var theme: StageTheme
    /// Live singer pacing in the stage: words start on the singer's vocal onsets.
    @Published private(set) var livePacing: Bool
    /// Set when the renderer can't start; the UI falls back to the native lyrics sheet.
    @Published private(set) var failure: String?

    private let model: NowPlayingModel
    private let audio: MusicAudioTap
    private let defaults: UserDefaults
    private weak var webView: WKWebView?
    private var timer: Timer?
    private var pointerMonitor: Any?
    private var pendingPointer: (x: Double?, y: Double?, down: Bool)?
    private var isReady = false
    private var sentLyricsVersions: [String: Int] = [:]
    private var sentTrackStates: [String: String] = [:]
    private var sentPalettes: [String: ThemePalette] = [:]
    private var sentArtwork: Set<String> = []
    private let encoder = JSONEncoder()
    private let saver = SaverStateWriter()
    private var look: (appearance: String?, variants: [String: String]) = (nil, [:])
    private var lookCheckedAt: TimeInterval = 0

    init(model: NowPlayingModel, defaults: UserDefaults = .standard) {
        self.model = model
        audio = model.audioTap
        self.defaults = defaults
        mode = defaults.string(forKey: Self.modeKey).flatMap(StageMode.init(rawValue:)) ?? .visualizer
        theme = defaults.string(forKey: Self.themeKey).flatMap(StageTheme.init(rawValue:)) ?? .kinetic
        livePacing = defaults.object(forKey: Self.pacingKey) as? Bool ?? true
        super.init()
    }

    // MARK: - Web view

    func makeWebView() -> WKWebView {
        isReady = false
        let configuration = WKWebViewConfiguration()
        let root = Bundle.main.resourceURL?.appendingPathComponent("Renderer", isDirectory: true)
        if let root {
            configuration.setURLSchemeHandler(RendererSchemeHandler(root: root), forURLScheme: RendererSchemeHandler.scheme)
        }
        configuration.userContentController.add(WeakMessageHandler(self), name: Self.handlerName)

        let webView = PassiveWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = self
        webView.setValue(false, forKey: "drawsBackground")
        #if DEBUG
        if #available(macOS 13.3, *) { webView.isInspectable = true }
        #endif
        self.webView = webView
        if root == nil {
            fail("Renderer resources are missing from the app bundle")
        } else {
            webView.load(URLRequest(url: RendererSchemeHandler.entryURL))
        }
        return webView
    }

    func start() {
        guard timer == nil else { return }
        let timer = Timer(timeInterval: Self.tickInterval, repeats: true) { [weak self] _ in
            MainActor.assumeIsolated { self?.tick() }
        }
        RunLoop.main.add(timer, forMode: .common)
        self.timer = timer
        startPointerRelay()
    }

    /// The renderer's web view never takes mouse events (so the window keeps behaving normally), so the mouse is
    /// passed to the page: it moves interactive themes, and a click reaches the page's buttons.
    private func startPointerRelay() {
        guard pointerMonitor == nil else { return }
        pointerMonitor = NSEvent.addLocalMonitorForEvents(matching: [.mouseMoved, .leftMouseDragged, .leftMouseDown, .mouseExited]) { [weak self] event in
            MainActor.assumeIsolated { self?.notePointer(event) }
            return event
        }
    }

    private func notePointer(_ event: NSEvent) {
        guard let webView, event.window != nil, event.window === webView.window else { return }
        let point = webView.convert(event.locationInWindow, from: nil)
        guard event.type != .mouseExited, webView.bounds.contains(point) else {
            pendingPointer = (nil, nil, false)
            return
        }
        let y = webView.isFlipped ? point.y : webView.bounds.height - point.y
        pendingPointer = (Double(point.x), Double(y), event.type == .leftMouseDown || (pendingPointer?.down ?? false))
    }

    private func sendPointer() {
        guard let pointer = pendingPointer else { return }
        pendingPointer = (pointer.x, pointer.y, false)
        var object: [String: Any] = ["down": pointer.down]
        object["x"] = pointer.x ?? NSNull()
        object["y"] = pointer.y ?? NSNull()
        guard let data = try? JSONSerialization.data(withJSONObject: object) else { return }
        call("setPointer", argument: String(decoding: data, as: UTF8.self))
    }

    /// Effects: "all", "glass" (frosted controls only) or "off".
    func setEffects(_ preset: String) {
        call("setEffects", argument: preset)
    }

    /// Keys the page handles itself (style, dark/light, effects); the web view never has keyboard focus.
    func pageKey(_ function: String) {
        call(function, argument: "")
    }

    func stop() {
        if let pointerMonitor { NSEvent.removeMonitor(pointerMonitor) }
        pointerMonitor = nil
        timer?.invalidate()
        timer = nil
        audio.stop()
    }

    func select(_ theme: StageTheme) {
        self.theme = theme
        defaults.set(theme.rawValue, forKey: Self.themeKey)
        call("setTheme", argument: theme.rawValue)
    }

    func toggleLivePacing() {
        livePacing.toggle()
        defaults.set(livePacing, forKey: Self.pacingKey)
        sendOptions()
    }

    /// The page draws Lyrics mode itself (live singer pacing, the song's colours).
    private func sendOptions() {
        call("setOptions", argument: #"{"sheet":true,"pacing":\#(livePacing)}"#)
    }

    func select(_ mode: StageMode) {
        self.mode = mode
        defaults.set(mode.rawValue, forKey: Self.modeKey)
        call("setMode", argument: mode.rawValue)
    }

    // MARK: - Streaming

    private func tick() {
        audio.ensureRunning()
        updateSaver()
        // Skip work while the window is hidden; rendering is paused anyway and polling continues in the model.
        guard isReady, let window = webView?.window, window.occlusionState.contains(.visible) else { return }
        window.acceptsMouseMovedEvents = true
        sendPointer()

        let now = ProcessInfo.processInfo.systemUptime
        let decks = model.render(at: now)
        let present = [("current", decks.current), ("outgoing", decks.outgoing)]
            .compactMap { role, deck in deck.map { (role, $0) } }
        present.forEach { sendTrackAssets($0.1, isCurrent: $0.0 == "current") }

        let frame = RendererPayload.Frame(
            decks: present.map { role, deck in
                RendererPayload.Deck(trackID: deck.trackID, role: role, position: deck.lyricsPosition,
                                     isRunning: deck.isRunning, opacity: deck.opacity)
            },
            energy: audio.snapshot().map { RendererPayload.Energy(seq: $0.sequence, bass: $0.bass, level: $0.level, bands: $0.bands) })
        send("setFrame", frame)
    }

    private func sendTrackAssets(_ deck: DeckRender, isCurrent: Bool) {
        let id = deck.trackID
        let lyricsState: String = switch deck.lyrics {
        case .loaded(.lyrics(let doc)) where doc.timing != .unsynced: "synced"
        case .loading, nil: "loading"
        default: "none"
        }
        if let track = deck.track, sentTrackStates[id] != lyricsState {
            sentTrackStates[id] = lyricsState
            send("setTrack", record: isCurrent ? id : nil, RendererPayload.Track(trackID: id, title: track.title, artist: track.artist, lyrics: lyricsState,
                                                         source: model.source?.displayName))
        }
        let lyricsVersion = model.lyricsVersions[id] ?? 0
        if sentLyricsVersions[id] != lyricsVersion, case .loaded(.lyrics(let doc)) = deck.lyrics, doc.timing != .unsynced {
            sentLyricsVersions[id] = lyricsVersion
            let payload = RendererPayload.Lyrics(trackID: id, document: doc)
            send("setLyrics", record: isCurrent ? id : nil, payload)
        }
        if let palette = model.palettes[id], sentPalettes[id] != palette {
            sentPalettes[id] = palette
            send("setPalette", record: isCurrent ? id : nil, RendererPayload.Palette(trackID: id, lyric: palette.lyric,
                                                       highlight: palette.highlight, secondary: palette.secondary))
        }
        if !sentArtwork.contains(id), let url = model.artworkURLs[id] {
            sentArtwork.insert(id)
            send("setArtwork", record: isCurrent ? id : nil, RendererPayload.Artwork(trackID: id, url: url))
        }
    }

    private func send(_ function: String, record trackID: String? = nil, _ payload: some Encodable) {
        do {
            let json = String(decoding: try encoder.encode(payload), as: UTF8.self)
            if let trackID { saver.record(function: function, trackID: trackID, json: json) }
            call(function, argument: json)
        } catch {
            Self.logger.error("Encoding \(function, privacy: .public) failed: \(String(describing: error), privacy: .public)")
        }
    }

    /// Passes data as a JS argument (never string-interpolated into code).
    private func call(_ function: String, argument: String) {
        guard isReady, let webView else { return }
        webView.callAsyncJavaScript("window.apmuly && window.apmuly.\(function)(arg)", arguments: ["arg": argument],
                                    in: nil, in: .page) { result in
            if case .failure(let error) = result {
                Self.logger.error("\(function, privacy: .public) failed: \(error.localizedDescription, privacy: .public)")
            }
        }
    }

    // MARK: - Screen saver

    /// Keeps the Apmuly screen saver in step: the last theme, look and view, and the current song.
    /// Runs even while the window is hidden or the screen is locked (the model keeps polling).
    private func updateSaver() {
        let now = ProcessInfo.processInfo.systemUptime
        guard now - lookCheckedAt >= 2 else { return }
        lookCheckedAt = now
        if isReady { readLook() }
        let current = model.render(at: now).current
        saver.write(SaverState(theme: theme.rawValue, mode: mode.rawValue, appearance: look.appearance, variants: look.variants,
                               trackID: current?.trackID, position: current?.lyricsPosition ?? 0,
                               isRunning: current?.isRunning ?? false, writtenAt: 0), every: 0)
    }

    /// The page keeps the dark / light pick and each theme's style in its own storage; read them for the saver.
    private func readLook() {
        let themes = StageTheme.allCases.map { "'\($0.rawValue)'" }.joined(separator: ",")
        let script = "JSON.stringify({a: localStorage.getItem('apmuly.appearance'), v: Object.fromEntries([\(themes)].map(t => [t, localStorage.getItem('apmuly.variant.' + t)]))})"
        webView?.evaluateJavaScript(script) { [weak self] result, _ in
            guard let text = result as? String, let data = text.data(using: .utf8),
                  let object = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return }
            let appearance = object["a"] as? String
            let variants = (object["v"] as? [String: Any])?.compactMapValues { $0 as? String } ?? [:]
            MainActor.assumeIsolated { self?.look = (appearance, variants) }
        }
    }

    // MARK: - Messages from the page

    fileprivate func received(_ body: Any) {
        guard let message = body as? [String: Any], let type = message["type"] as? String else { return }
        switch type {
        case "ready":
            isReady = true
            failure = nil
            sentLyricsVersions = [:]
            sentTrackStates = [:]
            sentPalettes = [:]
            sentArtwork = []
            sendOptions()
            call("setTheme", argument: theme.rawValue)
            call("setMode", argument: mode.rawValue)
            Self.logger.info("Renderer ready")
        case "mode":
            // The page's song-name button changed the view; remember it.
            if let name = message["message"] as? String, let picked = StageMode(rawValue: name), picked != mode {
                select(picked)
            }
        case "error":
            let text = (message["message"] as? String) ?? "unknown"
            Self.logger.error("Renderer error: \(text, privacy: .public)")
            if !isReady { fail(text) }
        default:
            break
        }
    }

    private func fail(_ reason: String) {
        failure = reason
        Self.logger.fault("Renderer unavailable: \(reason, privacy: .public)")
    }
}

extension RendererBridge: WKNavigationDelegate {
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        // The renderer is self-contained: never navigate anywhere else.
        action.request.url?.scheme == RendererSchemeHandler.scheme ? .allow : .cancel
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        Self.logger.error("Renderer process terminated; reloading")
        isReady = false
        webView.load(URLRequest(url: RendererSchemeHandler.entryURL))
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: any Error) {
        fail(error.localizedDescription)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: any Error) {
        fail(error.localizedDescription)
    }
}

/// Avoids the retain cycle WKUserContentController would create with the bridge.
private final class WeakMessageHandler: NSObject, WKScriptMessageHandler {
    private weak var bridge: RendererBridge?

    init(_ bridge: RendererBridge) {
        self.bridge = bridge
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        MainActor.assumeIsolated { bridge?.received(message.body) }
    }
}

/// The renderer is display-only: it never takes keyboard focus or mouse events,
/// so SwiftUI keeps handling shortcuts.
final class PassiveWebView: WKWebView {
    override var acceptsFirstResponder: Bool { false }
    override func hitTest(_ point: NSPoint) -> NSView? { nil }
}
