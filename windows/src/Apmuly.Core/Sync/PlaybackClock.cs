namespace Apmuly.Core.Sync;

/// <summary>How a player's reported position behaves.</summary>
public enum ClockProfile
{
    /// <summary>Fresh positions with symmetric jitter (Apple Music).</summary>
    Precise,
    /// <summary>
    /// Positions refresh in coarse steps, so a reading is usually behind the audio (Spotify):
    /// a reading that trails the clock is stale rather than a correction.
    /// </summary>
    Lagging,
}

/// <summary>
/// A local playback clock, anchored to the player's reported position and extrapolated between updates.
/// </summary>
public sealed record PlaybackClock(double AnchorPosition, double AnchorHostTime, bool IsRunning, int TrailingReadings = 0)
{
    /// <summary>Errors larger than this are treated as seeks and applied immediately.</summary>
    public const double SnapThreshold = 0.75;
    /// <summary>Fraction of a small error corrected per sample — hides jitter in the reported position.</summary>
    public const double CorrectionGain = 0.3;
    /// <summary>Samples that took longer than this to read are too imprecise to use for fine corrections.</summary>
    public const double MaxUsableLatency = 0.12;

    /// <summary>Gain when the reading is ahead of the clock: it can only be late, never early, so trust it.</summary>
    internal const double LaggingForwardGain = 0.7;
    /// <summary>Gain when the reading trails the clock slightly: probably stale, barely move.</summary>
    internal const double LaggingBackwardGain = 0.05;
    /// <summary>Behind by more than this is either stale or a backwards seek.</summary>
    internal const double LaggingStaleBand = 0.3;
    /// <summary>Consecutive trailing readings that confirm a real backwards seek.</summary>
    internal const int LaggingSeekConfirmations = 4;
    /// <summary>Behind by more than this is certainly a seek.</summary>
    internal const double LaggingSnapBack = 2.5;
    internal const double LaggingMaxLatency = 0.35;

    public double Position(double hostTime) =>
        IsRunning ? AnchorPosition + (hostTime - AnchorHostTime) : AnchorPosition;

    /// <summary>Returns a clock corrected towards a new observation.</summary>
    public PlaybackClock Correcting(double observed, double hostTime, double latency, bool running,
                                    ClockProfile profile = ClockProfile.Precise)
    {
        var snapped = new PlaybackClock(observed, hostTime, running);
        if (running != IsRunning || !running)
        {
            return snapped;
        }
        return profile == ClockProfile.Lagging
            ? CorrectingLagging(observed, hostTime, latency, snapped)
            : CorrectingPrecise(observed, hostTime, latency, snapped);
    }

    private PlaybackClock CorrectingPrecise(double observed, double hostTime, double latency, PlaybackClock snapped)
    {
        var predicted = Position(hostTime);
        var error = observed - predicted;
        // Seeks always apply; only fine corrections need a precise (fast) sample.
        if (Math.Abs(error) > SnapThreshold)
        {
            return snapped;
        }
        if (latency > MaxUsableLatency)
        {
            return this;
        }
        return new PlaybackClock(predicted + error * CorrectionGain, hostTime, true);
    }

    private PlaybackClock CorrectingLagging(double observed, double hostTime, double latency, PlaybackClock snapped)
    {
        var predicted = Position(hostTime);
        var error = observed - predicted;
        if (error > SnapThreshold || error < -LaggingSnapBack)
        {
            return snapped;
        }
        if (latency > LaggingMaxLatency)
        {
            return this;
        }
        if (error < -LaggingStaleBand)
        {
            // Behind the clock: a stale reading, unless it keeps happening (a backwards seek).
            var streak = TrailingReadings + 1;
            return streak >= LaggingSeekConfirmations ? snapped : this with { TrailingReadings = streak };
        }
        var gain = error >= 0 ? LaggingForwardGain : LaggingBackwardGain;
        return new PlaybackClock(predicted + error * gain, hostTime, true);
    }

    /// <summary>Same position at <paramref name="hostTime"/>, but with the given running state.</summary>
    public PlaybackClock WithRunning(bool running, double hostTime) => new(Position(hostTime), hostTime, running);
}
