import Foundation

/// What the Apmuly app tells its screen saver. Compiled into both the app and the saver.
///
/// The saver runs in Apple's sandboxed screen-saver host, so it can't see the app's preferences or
/// ask Music what's playing. Instead the app writes small JSON files into the host's container, and the
/// saver replays them: the last theme, look and view, the current song with its cover, colours and lyrics,
/// and where in the song it was (so it carries on from there).
enum SaverFiles {
    static let folder = "Library/Application Support/Apmuly/Saver"
    static let sharedFolder = "/Users/Shared/Apmuly/Saver"
    static let stateName = "state.json"
    static let trackName = "track.json"

    /// Where the saver looks, in order: its own home (hosts that aren't sandboxed), then the shared folder
    /// (the sandboxed host can usually read /Users/Shared, but can't see the app's own folders).
    static func readDirectories() -> [URL] {
        [URL(fileURLWithPath: NSHomeDirectory(), isDirectory: true).appendingPathComponent(folder, isDirectory: true),
         URL(fileURLWithPath: sharedFolder, isDirectory: true)]
    }

    /// Where the app writes. macOS won't let an app write into Apple's screen-saver sandbox, so the
    /// shared folder is the hand-over point (it holds only the song, cover, colours and lyrics on screen).
    static func writeDirectories() -> [URL] {
        let home = URL(fileURLWithPath: NSHomeDirectory(), isDirectory: true)
        return [home.appendingPathComponent(folder, isDirectory: true), URL(fileURLWithPath: sharedFolder, isDirectory: true)]
    }
}

struct SaverState: Codable, Equatable {
    var theme: String
    var mode: String
    /// "dark" / "light" when the viewer picked one, otherwise each theme's own look.
    var appearance: String?
    /// The style chosen per theme (Press: riso / dither / both, …).
    var variants: [String: String]
    var emoji: Bool
    var trackID: String?
    var position: Double
    var isRunning: Bool
    /// Seconds since 1970 when this was written, so the saver can carry on from `position`.
    var writtenAt: Double
}

/// The renderer calls that describe the current song (setTrack, setPalette, setArtwork, setLyrics, setInsights),
/// each with its JSON argument, ready to replay into the page.
struct SaverTrack: Codable, Equatable {
    var trackID: String
    var calls: [String: String]
}
