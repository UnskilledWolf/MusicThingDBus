import { v4 as uuidv4, v4 } from "uuid"
import dbus from "dbus-next"
dbus.setBigIntCompat(true)

const PORT = 18423

var fileMap: { [key: string]: string } = {}

type MusicThingReport = {
    title: string
    artist: string
    album: string
    coverArtUrl: string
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
    const id = v4()
    fileMap[id] = data.coverArtUrl.substring(6)
    const updatedData = {
        ...data,
        coverArtUrl: `http://localhost:${PORT}/img/${id}`,
    }

    const encoded = encodeString(updatedData)
    console.log(encoded)
    server.publish("musicThing", encoded)
}

let bus = dbus.sessionBus()

// getting an object introspects it on the bus and creates the interfaces
let obj = await bus.getProxyObject(
    "org.mpris.MediaPlayer2.firefox.instance_1_81",
    "/org/mpris/MediaPlayer2",
)

let properties = obj.getInterface("org.freedesktop.DBus.Properties")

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
        const data = extractMetadata(changed["Metadata"].value)
        sendMusicThing(data)
    }
})

console.log(`Listening on ${server.hostname}:${server.port}`)
