// Whole lookups through fetchLyrics with the network replaced: every host answers from the table below, anything
// else is a 404. Its own file, so the stand-in fetch never reaches another test.
import test from "node:test";
import assert from "node:assert/strict";
import { fetchLyrics } from "../.test-build/lyrics.mjs";
import { callTrackLyrics } from "../.test-build/ytm.mjs";

const ttml = (text) =>
  `<tt xmlns="http://www.w3.org/ns/ttml"><body><div><p begin="1.0" end="3.0">${text}</p><p begin="4.0" end="6.0">${text} again</p></div></body></tt>`;
const SRIVALLI_ALBUM = 'Srivalli [From "Pushpa - The Rise (Part - 01)"] - Single';
const DOCS = { INA092117754: ttml("Ninu choosthu"), INA092117758: ttml("Naan paakkuraen") };
const mobileLyricsRequests = [];
const lyricRow = (lyricLine, startTimeMilliseconds, endTimeMilliseconds) => ({
  lyricLine,
  cueRange: { startTimeMilliseconds, endTimeMilliseconds },
});
const mobileLyrics = (timedLyricsData) => ({
  contents: { elementRenderer: { newElement: { type: { componentType: { model: {
    timedLyricsModel: { lyricsData: { timedLyricsData } },
  } } } } } },
});

globalThis.fetch = async (input, options) => {
  const url = new URL(String(input));
  const p = url.searchParams;
  const reply = (body, status = 200) => new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
  const asks = (s) => `${p.get("q") ?? ""} ${p.get("track") ?? ""} ${p.get("song") ?? ""} ${p.get("track_name") ?? ""}`.includes(s);
  if (url.host === "music.youtube.com" && url.pathname === "/youtubei/v1/browse") {
    const body = JSON.parse(options.body);
    mobileLyricsRequests.push({ body, headers: options.headers });
    if (body.browseId === "MPLYt_test_timed") {
      return reply(mobileLyrics([lyricRow("రెండో పంక్తి", "2500", "4100"), lyricRow(" ", 0, 100), lyricRow("మొదటి పంక్తి", 0, 2500)]));
    }
    if (body.browseId === "MPLYt_test_partial") {
      return reply(mobileLyrics([lyricRow("first line", 1200, 2400), lyricRow("second line", "invalid", 2500)]));
    }
    return reply({}, 503);
  }
  if (url.host === "lrc.red" && url.pathname === "/search.json" && asks("Srivalli")) {
    // lrc.red's search answers first, its four language releases tied on every test; the Tamil one leads.
    return reply({
      hits: [
        { isrc: "INA092117758", title: "Srivalli", artist: "Sid Sriram", album: SRIVALLI_ALBUM, duration: 221 },
        { isrc: "INA092117754", title: 'Srivalli [From "Pushpa - The Rise (Part - 01)"]', artist: "Sid Sriram, Devi Sri Prasad", album: SRIVALLI_ALBUM, duration: 221 },
      ],
    });
  }
  if (url.host === "lyrics-api.binimum.org" && asks("Srivalli")) {
    await new Promise((resolve) => setTimeout(resolve, 50));
    return reply({
      results: [
        { isrc: "INA092117754", track_name: 'Srivalli [From "Pushpa - The Rise (Part - 01)"]', artist_name: "Sid Sriram, Devi Sri Prasad", album_name: SRIVALLI_ALBUM, duration: "221", timing_type: "line", lyricsUrl: "https://lrc.red/s/INA092117754.ttml" },
        { isrc: "INA092117758", track_name: "Srivalli", artist_name: "Sid Sriram", album_name: SRIVALLI_ALBUM, duration: "221", timing_type: "line", lyricsUrl: "https://lrc.red/s/INA092117758.ttml" },
      ],
    });
  }
  const doc = /^\/s\/([A-Z0-9]+)\.ttml$/.exec(url.pathname);
  if (url.host === "lrc.red" && doc && DOCS[doc[1]]) return reply(DOCS[doc[1]]);
  if (url.host === "unison.boidu.dev" && asks("Quiet Song")) {
    return reply({ success: true, data: { song: p.get("song"), artist: "Test Artist", format: "lrc", syncType: "linesync", lyrics: "[00:00.00]Instrumental only" } });
  }
  if (url.host === "lrclib.net" && url.pathname === "/api/get" && p.get("track_name") === "Quiet Song") {
    return reply({ trackName: "Quiet Song", artistName: "Test Artist", duration: 200, syncedLyrics: "[00:01.00]one\n[00:02.00]two\n[00:03.00]three" });
  }
  if (url.host === "lrclib.net" && url.pathname === "/api/get" && p.get("track_name") === "Ponni Nadhi") {
    return reply({ trackName: "Ponni Nadhi", artistName: "A.R. Rahman", duration: 300, plainLyrics: "only words", syncedLyrics: null });
  }
  if (url.host === "lrclib.net" && url.pathname === "/api/search" && p.get("track_name") === "Ponni Nadhi") {
    return reply([{ trackName: "Ponni Nadhi", artistName: "A.R. Rahman", duration: 301, syncedLyrics: "[00:01.00]x\n[00:02.00]y\n[00:03.00]z" }]);
  }
  if (url.host === "lyrics-api.boidu.dev" && url.pathname === "/qq/getLyrics" && p.get("s") === "벚꽃 엔딩") {
    // QQ's cache answers with another song's file: no "Title - Artist" opening line, still sung after this track ends.
    return reply("[ti:孤星泪]\n[ar:刘德华]\n[00:19.30]孤星泪 刘德华\n[00:30.00]我是一滴远方孤星的泪水\n[04:26.30]藏在你身上已几万年");
  }
  if (url.host === "lyrics-api.boidu.dev" && url.pathname === "/qq/getLyrics") {
    if (p.get("s") === "Quoted QRC") {
      return reply({ lyrics: [
        '<?xml version="1.0"?><QrcInfos><LyricInfo><Lyric_1 LyricType="1" LyricContent="',
        '[0,2000]Opening(0,500) "credit"(500,1500)',
        '[8000,2000]First(8000,1000) verse(9000,1000)',
        '[10000,2000]Second(10000,1000) verse(11000,1000)',
        '"/></LyricInfo></QrcInfos>',
      ].join("\n") });
    }
    if (p.get("s") === "Intro Only") return reply("[0,2000]Opening(0,500) credit(500,1500)");
  }
  if (url.host === "lrclib.net" && url.pathname === "/api/get" && p.get("track_name") === "벚꽃 엔딩") {
    return reply({ trackName: "벚꽃 엔딩", artistName: "Busker Busker", duration: 261, syncedLyrics: "[00:20.00]그대여 그대여 그대여 그대여\n[00:25.00]오늘은 우리 같이 걸어요 이 거리를" });
  }
  // BetterLyrics' keyless cache knows each song under the credit it was first asked with; anything else is uncached.
  if (url.host === "lyrics-api.boidu.dev" && url.pathname === "/getLyrics") {
    if (p.get("s") === "Timing Test" || p.get("s") === "Intro Only") return reply({ ttml: ttml("Example line") });
    const cached = { "Raataan Lambiyan": "Jubin Nautiyal, Tanishk Bagchi, Asees Kaur", "The Boxer": "Simon & Garfunkel" };
    if (cached[p.get("s")] === p.get("a")) return reply({ ttml: ttml(`${p.get("s")} line`) });
    return reply({ error: "API key required" }, 401);
  }
  if (url.host === "music.apple.com") {
    if (url.pathname === "/us/new") return reply('<script src="/assets/index~test.js"></script>');
    if (url.pathname === "/assets/index~test.js") return reply("eyJtest.eyJtest.signature");
  }
  if (url.host === "amp-api.music.apple.com" && p.get("term") === "Timing Test Test Artist") {
    return reply({ results: { songs: { data: [{
      id: "123", attributes: { name: "Timing Test", artistName: "Test Artist", durationInMillis: 200000 },
    }] } } });
  }
  if (url.host === "lyrics.paxsenix.org" && p.get("id") === "123") {
    return reply({ elrc: "[00:01.00]<00:01.00>Example <00:02.00>line" });
  }
  return reply("", 404);
};

const lookUp = (q, helpers = {}) => fetchLyrics({ album: "", duration: 0, ...q }, { prioritizeWordSync: true }, helpers);

test("word-synced PaxSenix beats line-synced BetterLyrics", async () => {
  const found = await lookUp({ id: "LyricRank01", title: "Timing Test", artist: "Test Artist", duration: 200 });
  assert.equal(found?.source, "PaxSenix");
  assert.equal(found?.wordSynced, true);
  assert.deepEqual(found?.synced?.[0]?.words?.map((word) => word.start), [1, 2]);
});

test("literal quotes in a Portato QRC header keep the sung lines and their word timing", async () => {
  const found = await lookUp({ id: "QuotedQRC01", title: "Quoted QRC", artist: "Test Artist", duration: 200 });
  assert.equal(found?.source, "Portato");
  assert.deepEqual(found?.synced?.filter((line) => !line.gap && line.time > 0).map((line) => (
    [line.time, line.text, line.words?.map((word) => word.start)]
  )), [[8, "First verse", [8, 9]], [10, "Second verse", [10, 11]]]);
});

test("a word-timed Portato intro with no visible lyrics gives way to a line-synced result", async () => {
  const found = await lookUp({ id: "IntroOnly01", title: "Intro Only", artist: "Test Artist", duration: 200 });
  assert.equal(found?.source, "BetterLyrics");
  assert.equal(found?.wordSynced, false);
});

function youtubeLyricsLookup(browseId) {
  const calls = [];
  const yt = {
    session: { context: { client: { clientName: "WEB_REMIX", gl: "IN", hl: "en" } } },
    actions: {
      async execute(route, args) {
        calls.push([route, args]);
        if (route === "next") {
          return { data: { contents: { tabs: [
            { tabRenderer: { endpoint: { browseEndpoint: { browseId: "MPTRrelated" } } } },
            { tabRenderer: { endpoint: { browseEndpoint: { browseId, params: "lyrics-params" } } } },
          ] } } };
        }
        assert.equal(route, "browse");
        return { data: { contents: { sectionListRenderer: { contents: [
          { musicDescriptionShelfRenderer: { description: { runs: [{ text: "Web verse\n" }, { text: "Web chorus" }] } } },
        ] } } } };
      },
    },
  };
  return { calls, ytMusicLyrics: (videoId) => callTrackLyrics(yt, videoId) };
}

test("the exact track's YouTube Music timestamps reach the provider sweep as line-synced lyrics", async () => {
  const youtube = youtubeLyricsLookup("MPLYt_test_timed");
  const id = "ytmTimed001";
  const found = await lookUp({ id, title: "Quiet Song", artist: "Test Artist", duration: 200 }, youtube);
  assert.deepEqual(found, {
    source: "YouTube Music", wordSynced: false, plain: null,
    synced: [{ time: 0, text: "మొదటి పంక్తి", end: 2.5 }, { time: 2.5, text: "రెండో పంక్తి", end: 4.1 }],
  });
  assert.deepEqual(youtube.calls, [["next", { videoId: id, client: "YTMUSIC" }]]);
  const request = mobileLyricsRequests.find(({ body }) => body.browseId === "MPLYt_test_timed");
  assert.deepEqual(request.body, {
    browseId: "MPLYt_test_timed", params: "lyrics-params",
    context: { client: { clientName: "ANDROID_MUSIC", clientVersion: request.headers["X-YouTube-Client-Version"], gl: "IN", hl: "en" } },
  });
  assert.equal(request.headers["X-YouTube-Client-Name"], "21");
});

test("a failed mobile lyrics request falls back to the web shelf and still lets a timed provider win", async () => {
  const youtube = youtubeLyricsLookup("MPLYt_test_web");
  const found = await lookUp({ id: "ytmPlain001", title: "Web Lyrics", artist: "Test Artist" }, youtube);
  assert.deepEqual(found, { source: "YouTube Music", wordSynced: false, synced: null, plain: "Web verse\nWeb chorus" });
  assert.deepEqual(youtube.calls[1], ["browse", { browseId: "MPLYt_test_web", params: "lyrics-params", client: "YTMUSIC" }]);
  const other = await lookUp({ id: "ytmPlain002", title: "Quiet Song", artist: "Test Artist", duration: 200 }, youtube);
  assert.equal(other?.source, "LRCLIB");
});

test("an incomplete set of timestamps keeps the full lyrics as a plain fallback", async () => {
  const youtube = youtubeLyricsLookup("MPLYt_test_partial");
  const found = await lookUp({ id: "ytmPartl001", title: "Partial Lyrics", artist: "Test Artist" }, youtube);
  assert.deepEqual(found, { source: "YouTube Music", wordSynced: false, synced: null, plain: "first line\nsecond line" });
});

test("lrc.red takes the recording identify named before its own search's pick", async () => {
  const found = await lookUp({ id: "txHO7PLGE3o", title: "Srivalli (feat. Allu Arjun, Rashmika Mandanna)", artist: "Sid Sriram", album: "Pushpa - The Rise", duration: 221 });
  assert.equal(found?.source, "lrc.red");
  assert.equal(found?.synced?.[0]?.text, "Ninu choosthu", "the Telugu release identify named, not the Tamil one the search listed first");
});

test("a file stamped all at 0:00 is untimed text: a timed source below it still wins", async () => {
  const found = await lookUp({ id: "zeroStamps01", title: "Quiet Song", artist: "Test Artist", duration: 200 });
  assert.equal(found?.source, "LRCLIB");
  assert.deepEqual(found?.synced?.map((l) => l.text), ["one", "two", "three"]);
  const alone = await lookUp({ id: "zeroStamps02", title: "Quiet Song Two", artist: "Test Artist", duration: 200 });
  assert.deepEqual([alone?.source, alone?.plain], ["Unison", "Instrumental only"], "and on its own it shows as plain text");
});

test("LRCLIB's exact plain-only record waits for a synced sibling the search finds", async () => {
  const found = await lookUp({ id: "plainGet01", title: "Ponni Nadhi", artist: "A.R. Rahman", duration: 300 });
  assert.equal(found?.source, "LRCLIB");
  assert.deepEqual(found?.synced?.map((l) => l.text), ["x", "y", "z"]);
});

test("a Portato file still sung after the track has ended is another song's: the next source answers", async () => {
  const found = await lookUp({ id: "KvthiAoGTfo", title: "벚꽃 엔딩", artist: "Busker Busker", duration: 261 });
  assert.equal(found?.source, "LRCLIB");
  assert.equal(found?.synced?.[0]?.text, "그대여 그대여 그대여 그대여");
});

test("BetterLyrics is asked with the list credit first, then YouTube's own (a band named with &)", async () => {
  const list = await lookUp({ id: "Dm6YRJHy64c", title: "Raataan Lambiyan", artist: "Jubin Nautiyal, Tanishk Bagchi & Asees Kaur", duration: 231 });
  assert.deepEqual([list?.source, list?.synced?.[0]?.text], ["BetterLyrics", "Raataan Lambiyan line"]);
  const band = await lookUp({ id: "l3LFML_pxlY", title: "The Boxer", artist: "Simon & Garfunkel", duration: 308 });
  assert.equal(band?.source, "BetterLyrics");
});
