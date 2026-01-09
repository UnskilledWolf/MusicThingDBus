import { v4 } from "uuid"
import dbus from "dbus-next"
import md5 from "md5"
import type {
    IPlayer,
    IProperties,
    MusicThingReport,
    XesamMetadata,
} from "./types"
import getPlayers from "./getPlayers"
dbus.setBigIntCompat(true)

const PORT = 18423
const PLAYER_INTERFACE_ID = "org.mpris.MediaPlayer2.Player"

var fileMap: { [key: string]: string } = {}
var latestMetadata: XesamMetadata | null = null
var currentSongHash = ""
var playerCapabilities = {
    canGoNext: false,
    canGoPrevious: false,
    canPlay: false,
    canPause: false,
    canSeek: false,
    canControl: false,
}

async function getCapabilities() {
    playerCapabilities = {
        canGoNext: (await properties.Get(PLAYER_INTERFACE_ID, "CanGoNext"))
            .value,
        canGoPrevious: (
            await properties.Get(PLAYER_INTERFACE_ID, "CanGoPrevious")
        ).value,
        canPlay: (await properties.Get(PLAYER_INTERFACE_ID, "CanPlay")).value,
        canPause: (await properties.Get(PLAYER_INTERFACE_ID, "CanPause")).value,
        canSeek: (await properties.Get(PLAYER_INTERFACE_ID, "CanSeek")).value,
        canControl: (await properties.Get(PLAYER_INTERFACE_ID, "CanControl"))
            .value,
    }

    console.log("Finished gathering player capabilities.")
}

function hashSong(title: string, artist: string) {
    return md5(title + artist)
}

function tryGetValue(values: any, key: string): string {
    if (!(key in values)) return ""

    // TODO Improve
    if (key === "xesam:artist") return values[key].value.join(", ")
    else return values[key].value
}

function extractMetadata(values: any): MusicThingReport {
    return {
        title: tryGetValue(values, "xesam:title"),
        artist: tryGetValue(values, "xesam:artist"),
        album: tryGetValue(values, "xesam:album"),
        coverArtUrl: tryGetValue(values, "mpris:artUrl"),
    }
}

function encodeString(data: MusicThingReport): string {
    return `${data.title.length}:${data.title}:${data.artist.length}:${data.artist}:${data.album.length}:${data.album}:${data.coverArtUrl.length}:${data.coverArtUrl}:`
}

function sendMusicThing(data: MusicThingReport) {
    // Prevent a song from being reported twice
    const hash = hashSong(data.title, data.artist)
    if (hash === currentSongHash) return
    else currentSongHash = hash

    const id = v4()
    fileMap[id] = data.coverArtUrl.substring(6)
    const updatedData = {
        ...data,
        coverArtUrl: `http://localhost:${PORT}/img/${id}`,
    }

    const encoded = encodeString(updatedData)
    server.publish("musicThing", encoded)
}

const bus = dbus.sessionBus()

const players = await getPlayers(bus)

if (players.length < 1) {
    console.error("No Players Found!")
    process.exit(1)
} else if (players.length > 1) {
    console.log("Found more than 1 player.", players)
}

// getting an object introspects it on the bus and creates the interfaces
console.log(`Listening to player ${players[0]}`)
let obj = await bus.getProxyObject(
    players[0] ? players[0] : "org.mpris.MediaPlayer2.firefox.vlc",
    "/org/mpris/MediaPlayer2",
)

let player = obj.getInterface<IPlayer>("org.mpris.MediaPlayer2.Player")
let properties = obj.getInterface<IProperties>(
    "org.freedesktop.DBus.Properties",
)
getCapabilities()

const server = Bun.serve({
    port: PORT,
    routes: {
        "/ws": async (req) => {
            const success = server.upgrade(req)
            if (success) return undefined
            else console.error("Can't connect!")
        },
        "/img/:id": (req) => {
            const id = req.params.id

            const filePath = fileMap[id]
            if (!filePath) return new Response("Not Found", { status: 404 })

            const file = Bun.file(filePath)
            return new Response(file)
        },
        "/data/duration": (req) => {
            if (latestMetadata && latestMetadata["mpris:length"])
                return new Response(
                    latestMetadata["mpris:length"].value[0].toString(),
                )
            else return new Response("No Data", { status: 404 })
        },
        "/data/position": async (req) => {
            const position = await properties.Get(
                PLAYER_INTERFACE_ID,
                "Position",
            )
            const test = position.value

            if (position) return new Response(position.value[0].toString())
            else return new Response("No Data", { status: 404 })
        },
        "/command/next": {
            POST: async () => {
                await player.Next()
                return new Response()
            },
            GET: () => {
                return new Response(playerCapabilities.canGoNext.toString())
            },
        },
        "/command/previous": {
            POST: async () => {
                await player.Previous()
                return new Response()
            },
            GET: () => {
                return new Response(playerCapabilities.canGoPrevious.toString())
            },
        },
        "/command/pause": {
            POST: async () => {
                await player.Pause()
                return new Response()
            },
            GET: () => {
                return new Response(playerCapabilities.canPause.toString())
            },
        },
        "/command/playPause": {
            POST: async () => {
                await player.PlayPause()
                return new Response()
            },
            GET: () => {
                return new Response(playerCapabilities.canPause.toString())
            },
        },
        "/command/stop": {
            POST: async () => {
                await player.Stop()
                return new Response()
            },
            GET: () => {
                return new Response(playerCapabilities.canControl.toString())
            },
        },
        "/command/play": {
            POST: async () => {
                await player.Play()
                return new Response()
            },
            GET: () => {
                return new Response(playerCapabilities.canPlay.toString())
            },
        },
    },
    fetch(req, server) {
        return new Response("")
    },
    websocket: {
        open: async (ws) => {
            console.log("New Client Connected.")
            ws.subscribe("musicThing")
        },
        message: async (ws, message) => {},
    },
})

// listen to signals
properties.on("PropertiesChanged", (iface, changed, invalidated) => {
    if ("Metadata" in changed) {
        latestMetadata = changed["Metadata"].value
        const data = extractMetadata(latestMetadata)
        sendMusicThing(data)
    }
})

console.log(`Listening on http://${server.hostname}:${server.port}`)
