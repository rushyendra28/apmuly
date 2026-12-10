import Foundation

/// How a player's reported position behaves.
public enum ClockProfile: Sendable, Equatable {
    /// Positions are fresh and symmetric jitter (Apple Music).
    case precise
    /// Positions refresh in coarse steps, so a reading is usually *behind* the audio (Spotify):
    /// a reading that trails the clock is stale rather than a correction.
    case lagging
}

/// A local playback clock, anchored to the player's reported position and
/// extrapolated between (relatively expensive) polls.
public struct PlaybackClock: Sendable, Equatable {
    /// Errors larger than this are treated as seeks and applied immediately.
    public static let snapThreshold: TimeInterval = 0.75
    /// Fraction of a small error corrected per sample — hides jitter in the reported position.
    public static let correctionGain = 0.3
    /// Samples whose round-trip took longer than this are too imprecise to use.
    public static let maxUsableLatency: TimeInterval = 0.12

    // Lagging sources (Spotify).
    /// Gain when the reading is ahead of the clock: it can only be late, never early, so trust it.
    static let laggingForwardGain = 0.7
    /// Gain when the reading trails the clock slightly: probably stale, barely move.
    static let laggingBackwardGain = 0.05
    /// Behind by more than this is either stale or a backwards seek.
    static let laggingStaleBand: TimeInterval = 0.3
    /// Consecutive trailing readings that confirm a real backwards seek (stale ones recover within ~1 s).
    static let laggingSeekConfirmations = 4
    /// Behind by more than this is certainly a seek.
    static let laggingSnapBack: TimeInterval = 2.5
    static let laggingMaxLatency: TimeInterval = 0.35

    public let anchorPosition: TimeInterval
    public let anchorHostTime: TimeInterval
    public let isRunning: Bool
    /// Consecutive lagging-profile readings that trailed the clock.
    let trailingReadings: Int

    public init(position: TimeInterval, hostTime: TimeInterval, isRunning: Bool) {
        self.init(position: position, hostTime: hostTime, isRunning: isRunning, trailingReadings: 0)
    }

    init(position: TimeInterval, hostTime: TimeInterval, isRunning: Bool, trailingReadings: Int) {
        anchorPosition = position
        anchorHostTime = hostTime
        self.isRunning = isRunning
        self.trailingReadings = trailingReadings
    }

    public func position(at hostTime: TimeInterval) -> TimeInterval {
        isRunning ? anchorPosition + (hostTime - anchorHostTime) : anchorPosition
    }

    /// Returns a clock corrected towards a new observation.
    public func correcting(position observed: TimeInterval, at hostTime: TimeInterval,
                           latency: TimeInterval, isRunning running: Bool,
                           profile: ClockProfile = .precise) -> PlaybackClock {
        let snapped = PlaybackClock(position: observed, hostTime: hostTime, isRunning: running)
        guard running == isRunning, running else { return snapped }
        switch profile {
        case .precise: return correctingPrecise(observed, hostTime, latency, snapped)
        case .lagging: return correctingLagging(observed, hostTime, latency, snapped)
        }
    }

    private func correctingPrecise(_ observed: TimeInterval, _ hostTime: TimeInterval,
                                   _ latency: TimeInterval, _ snapped: PlaybackClock) -> PlaybackClock {
        let predicted = position(at: hostTime)
        let error = observed - predicted
        // Seeks always apply; only fine corrections need a precise (fast) sample.
        guard abs(error) <= Self.snapThreshold else { return snapped }
        guard latency <= Self.maxUsableLatency else { return self }
        return PlaybackClock(position: predicted + error * Self.correctionGain, hostTime: hostTime, isRunning: true)
    }

    private func correctingLagging(_ observed: TimeInterval, _ hostTime: TimeInterval,
                                   _ latency: TimeInterval, _ snapped: PlaybackClock) -> PlaybackClock {
        let predicted = position(at: hostTime)
        let error = observed - predicted
        if error > Self.snapThreshold || error < -Self.laggingSnapBack { return snapped }
        guard latency <= Self.laggingMaxLatency else { return self }

        if error < -Self.laggingStaleBand {
            // Behind the clock: a stale reading, unless it keeps happening (a backwards seek).
            let streak = trailingReadings + 1
            if streak >= Self.laggingSeekConfirmations { return snapped }
            return PlaybackClock(position: anchorPosition, hostTime: anchorHostTime, isRunning: true, trailingReadings: streak)
        }
        let gain = error >= 0 ? Self.laggingForwardGain : Self.laggingBackwardGain
        return PlaybackClock(position: predicted + error * gain, hostTime: hostTime, isRunning: true)
    }

    /// Same position at `hostTime`, but with the given running state.
    public func with(isRunning running: Bool, at hostTime: TimeInterval) -> PlaybackClock {
        PlaybackClock(position: position(at: hostTime), hostTime: hostTime, isRunning: running)
    }
}
