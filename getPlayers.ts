import dbus, { MessageBus } from "dbus-next"
import type { IListNames } from "./types"

export default async function getPlayers(bus: MessageBus): Promise<string[]> {
    const obj = await bus.getProxyObject(
        "org.freedesktop.DBus",
        "/org/freedesktop/DBus",
    )

    const listNames = obj.getInterface<IListNames>("org.freedesktop.DBus")

    const names = await listNames.ListNames()
    const players = names.filter((n) => n.startsWith("org.mpris.MediaPlayer2"))

    return players
}
