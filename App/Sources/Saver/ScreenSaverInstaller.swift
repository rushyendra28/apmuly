import AppKit

/// Hands the bundled Apmuly screen saver to macOS, which asks to install it (System Settings → Screen Saver).
@MainActor
enum ScreenSaverInstaller {
    static func install() {
        guard let saver = Bundle.main.resourceURL?.appendingPathComponent("Apmuly.saver"),
              FileManager.default.fileExists(atPath: saver.path) else {
            let alert = NSAlert()
            alert.messageText = "The screen saver isn't in this build"
            alert.informativeText = "Rebuild Apmuly (make build) so the screen saver is included."
            alert.runModal()
            return
        }
        NSWorkspace.shared.open(saver)
    }
}
