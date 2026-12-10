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

extension SaverFiles {
    /// A real folder (not a symlink) owned by this user that nobody else can write to.
    static func isTrustedDirectory(_ path: String) -> Bool {
        var info = stat()
        return lstat(path, &info) == 0
            && (info.st_mode & S_IFMT) == S_IFDIR
            && info.st_uid == getuid()
            && info.st_mode & (S_IWGRP | S_IWOTH) == 0
    }

    /// The shared folder's own path components below /Users/Shared (each must be trusted).
    static var sharedChain: [String] { [URL(fileURLWithPath: sharedFolder).deletingLastPathComponent().path, sharedFolder] }

    /// Reads a hand-over file only if it is really ours: opened without following links, a regular file
    /// owned by this user, not writable by anyone else, with one link, and of sane size. The checks run on
    /// the open descriptor, so the file can't be swapped between the check and the read.
    static func readTrusted(_ url: URL, maxBytes: Int = 8_000_000) -> Data? {
        let shared = url.path.hasPrefix(sharedFolder + "/")
        if shared, !sharedChain.allSatisfy(isTrustedDirectory) { return nil }
        let descriptor = open(url.path, O_RDONLY | O_NOFOLLOW)
        guard descriptor >= 0 else { return nil }
        var info = stat()
        guard fstat(descriptor, &info) == 0,
              (info.st_mode & S_IFMT) == S_IFREG,
              info.st_uid == getuid(),
              info.st_mode & (S_IWGRP | S_IWOTH) == 0,
              info.st_nlink == 1,
              info.st_size > 0, info.st_size <= maxBytes
        else { close(descriptor); return nil }
        let handle = FileHandle(fileDescriptor: descriptor, closeOnDealloc: true)
        return try? handle.readToEnd()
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
