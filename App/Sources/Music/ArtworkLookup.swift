import ApmulyCore
import Foundation
import OSLog

/// Finds a song's cover online (Apple's public iTunes Search) when the player doesn't hand one over.
/// Only the title, artist and album are sent, as with the lyrics lookup; images come only from Apple's CDN.
enum ArtworkLookup {
    private static let logger = Logger(subsystem: "io.github.rushyendra28.apmuly", category: "artwork")
    private static let maxBytes = 6_000_000

    private struct Response: Decodable {
        struct Item: Decodable {
            let artistName: String?
            let trackName: String?
            let collectionName: String?
            let artworkUrl100: String?
        }
        let results: [Item]
    }

    /// Cover bytes for the track, or nil if nothing trustworthy was found.
    static func cover(for track: TrackInfo) async -> Data? {
        for term in searchTerms(for: track) {
            guard let items = await search(term) else { continue }
            if let link = bestMatch(items, track: track), let data = await download(link) { return data }
        }
        return nil
    }

    static func searchTerms(for track: TrackInfo) -> [String] {
        let artist = track.artist.trimmingCharacters(in: .whitespaces)
        var terms = ["\(artist) \(track.title)"]
        if !track.album.isEmpty { terms.append("\(artist) \(track.album)") }
        return terms.filter { !$0.trimmingCharacters(in: .whitespaces).isEmpty }
    }

    /// The best result's artwork link, upscaled; prefers the same artist and song or album.
    private static func bestMatch(_ items: [Response.Item], track: TrackInfo) -> String? {
        let artist = normalized(track.artist)
        let title = normalized(track.title)
        let album = normalized(track.album)
        func score(_ item: Response.Item) -> Int {
            var points = 0
            let itemArtist = normalized(item.artistName ?? "")
            if !artist.isEmpty, itemArtist.contains(artist) || artist.contains(itemArtist) { points += 2 }
            if !title.isEmpty, normalized(item.trackName ?? "") == title { points += 3 }
            if !album.isEmpty, normalized(item.collectionName ?? "") == album { points += 2 }
            return points
        }
        guard let best = items.filter({ $0.artworkUrl100 != nil }).max(by: { score($0) < score($1) }), score(best) >= 2 else { return nil }
        return best.artworkUrl100?.replacingOccurrences(of: "100x100bb", with: "1000x1000bb")
    }

    private static func normalized(_ text: String) -> String {
        text.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: nil)
            .filter { $0.isLetter || $0.isNumber }
    }

    private static func search(_ term: String) async -> [Response.Item]? {
        var components = URLComponents(string: "https://itunes.apple.com/search")
        components?.queryItems = [
            URLQueryItem(name: "term", value: term), URLQueryItem(name: "media", value: "music"),
            URLQueryItem(name: "entity", value: "song"), URLQueryItem(name: "limit", value: "8"),
        ]
        guard let url = components?.url else { return nil }
        do {
            let (data, response) = try await URLSession.shared.data(from: url)
            guard (response as? HTTPURLResponse)?.statusCode == 200 else { return nil }
            return try JSONDecoder().decode(Response.self, from: data).results
        } catch {
            logger.info("Artwork search failed: \(error.localizedDescription, privacy: .public)")
            return nil
        }
    }

    private static func download(_ link: String) async -> Data? {
        guard let url = URL(string: link), url.scheme == "https", let host = url.host,
              host == "mzstatic.com" || host.hasSuffix(".mzstatic.com") else { return nil }
        do {
            let (data, response) = try await URLSession.shared.data(from: url)
            guard (response as? HTTPURLResponse)?.statusCode == 200, data.count > 64, data.count <= maxBytes else { return nil }
            return data
        } catch {
            logger.info("Artwork download failed: \(error.localizedDescription, privacy: .public)")
            return nil
        }
    }
}
