import Foundation
import os

/// Writes what the screen saver needs (see `SaverFiles`). Failures are logged, never fatal: the saver is optional.
@MainActor
final class SaverStateWriter {
    private static let logger = Logger(subsystem: "io.github.rushyendra28.apmuly", category: "saver")
    private static let remembered = 3

    private var callsByTrack: [String: [String: String]] = [:]
    private var order: [String] = []
    private var writtenTrack: SaverTrack?
    private var writtenState: SaverState?
    private var lastWrite: TimeInterval = 0

    /// Remembers a renderer call for a track (only the newest few tracks are kept).
    func record(function: String, trackID: String, json: String) {
        callsByTrack[trackID, default: [:]][function] = json
        order.removeAll { $0 == trackID }
        order.append(trackID)
        while order.count > Self.remembered, let oldest = order.first {
            callsByTrack[oldest] = nil
            order.removeFirst()
        }
    }

    /// Writes at most every `interval` seconds, and only what changed.
    func write(_ state: SaverState, every interval: TimeInterval = 2) {
        let now = Date().timeIntervalSince1970
        guard now - lastWrite >= interval else { return }
        lastWrite = now
        var state = state
        state.writtenAt = now
        let track = state.trackID.flatMap { id in callsByTrack[id].map { SaverTrack(trackID: id, calls: $0) } }
        for directory in SaverFiles.writeDirectories() {
            do {
                try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o755])
                // /Users/Shared is open to every user: never write into a folder someone else made or can change.
                if directory.path.hasPrefix(SaverFiles.sharedFolder), !SaverFiles.sharedChain.allSatisfy(SaverFiles.isTrustedDirectory) {
                    Self.logger.error("Not writing saver state: \(directory.path, privacy: .public) isn't a private folder owned by this user")
                    continue
                }
                if let track, track != writtenTrack {
                    try JSONEncoder().encode(track).write(to: directory.appendingPathComponent(SaverFiles.trackName), options: .atomic)
                }
                try JSONEncoder().encode(state).write(to: directory.appendingPathComponent(SaverFiles.stateName), options: .atomic)
            } catch {
                Self.logger.error("Saver state not written to \(directory.path, privacy: .public): \(error.localizedDescription, privacy: .public)")
            }
        }
        if let track { writtenTrack = track }
        writtenState = state
    }
}
