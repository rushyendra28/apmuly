namespace Apmuly.Core.Stage;

/// <summary>How lyrics are presented.</summary>
public enum StageMode
{
    /// <summary>3D themed lyrics and pictures.</summary>
    Visualizer,
    /// <summary>A readable lyrics sheet over the theme's (dimmed) 3D scene.</summary>
    Lyrics,
    /// <summary>No lyrics: the song's cover art and name.</summary>
    None,
}

/// <summary>The 3D look of the Visualizer.</summary>
public enum StageTheme
{
    /// <summary>Chrome words flying through warp-speed streaks.</summary>
    Kinetic,
    /// <summary>Black grotesk lyrics spray onto creased paper as they're sung, with grainy album-colour paint.</summary>
    Grunge,
    /// <summary>
    /// Bold words pop onto notebook paper, painted colour or a starry night as they're sung, with hand-drawn
    /// brush doodles, die-cut stickers and torn paper labels.
    /// </summary>
    Paper,
    /// <summary>The cover printed as a risograph and/or dithered print in inks taken from its own colours.</summary>
    Press,
    /// <summary>The cover on a curved CRT in infrared, with computer-vision boxes and lyrics as a detection label.</summary>
    Signal,
    /// <summary>The cover as terrain: topographic contour lines and/or a wireframe mesh.</summary>
    Relief,
    /// <summary>The cover and lyrics as an interactive ASCII field in the cover's colours.</summary>
    Glyph,
}

public static class StageOptionNames
{
    public static string WireName(this StageMode mode) => mode switch
    {
        StageMode.Lyrics => "lyrics",
        StageMode.None => "none",
        _ => "visualizer",
    };

    public static string WireName(this StageTheme theme) => theme switch
    {
        StageTheme.Grunge => "grunge",
        StageTheme.Paper => "paper",
        StageTheme.Press => "press",
        StageTheme.Signal => "signal",
        StageTheme.Relief => "relief",
        StageTheme.Glyph => "glyph",
        _ => "kinetic",
    };

    /// <summary>Visualizer, then Lyrics, then No lyrics, then around again.</summary>
    public static StageMode Toggled(this StageMode mode) => mode switch
    {
        StageMode.Visualizer => StageMode.Lyrics,
        StageMode.Lyrics => StageMode.None,
        _ => StageMode.Visualizer,
    };

    public static StageTheme Next(this StageTheme theme)
    {
        var all = Enum.GetValues<StageTheme>();
        return all[(Array.IndexOf(all, theme) + 1) % all.Length];
    }

    public static StageMode? ParseMode(string? name) => name switch
    {
        "visualizer" => StageMode.Visualizer,
        "lyrics" => StageMode.Lyrics,
        "none" => StageMode.None,
        _ => null,
    };

    public static StageTheme? ParseTheme(string? name) => name switch
    {
        "kinetic" => StageTheme.Kinetic,
        "grunge" => StageTheme.Grunge,
        "paper" => StageTheme.Paper,
        "press" => StageTheme.Press,
        "signal" => StageTheme.Signal,
        "relief" => StageTheme.Relief,
        "glyph" => StageTheme.Glyph,
        _ => null,
    };
}
