import type { ClientInterface, Variant } from "dbus-next"

export type XesamMetadata = {
    "mpris:trackid"?: Variant<string>
    "mpris:length"?: Variant<VariantNumber>
    "mpris:artUrl"?: Variant<string>
    "xesam:album"?: Variant<string>
    "xesam:albumArtist"?: Variant<string>
    "xesam:artist"?: Variant<string[]>
    "xesam:asText"?: Variant<string>
    "xesam:audioBPM"?: Variant<VariantNumber> // TODO figure out the format of this
    "xesam:autoRating"?: Variant<VariantNumber> // TODO figure out the format of this
    "xesam:comment"?: Variant<string>
    "xesam:composer"?: Variant<string>
    "xesam:contentCreated"?: Variant<any> // TODO figure out the format of this
    "xesam:discNumber"?: Variant<VariantNumber> // TODO figure out the format of this
    "xesam:firstUsed"?: Variant<any> // TODO figure out the format of this
    "xesam:genre"?: Variant<string[]>
    "xesam:lastUsed"?: Variant<VariantNumber> // TODO figure out the format of this
    "xesam:lyricist"?: Variant<string[]>
    "xesam:title"?: Variant<string>
    "xesam:trackNumber"?: Variant<VariantNumber> // TODO figure out the format of this
    "xesam:url"?: Variant<string>
    "xesam:useCount"?: Variant<VariantNumber> // TODO figure out the format of this
    "xesam:userRating"?: Variant<VariantNumber> // TODO figure out the format of this
}

export type VariantNumber = [number, sign: boolean]

export type MusicThingReport = {
    title: string
    artist: string
    album: string
    coverArtUrl: string
}

export interface IPlayer extends ClientInterface {
    Next: () => Promise<void>
    Previous: () => Promise<void>
    Pause: () => Promise<void>
    PlayPause: () => Promise<void>
    Stop: () => Promise<void>
    Play: () => Promise<void>
}

export interface IListNames extends ClientInterface {
    ListNames: () => Promise<string[]>
}

type PropertyTypes = {
    CanGoNext: Variant<boolean>
    CanGoPrevious: Variant<boolean>
    CanPlay: Variant<boolean>
    CanPause: Variant<boolean>
    CanSeek: Variant<boolean>
    CanControl: Variant<boolean>
    Position: Variant<VariantNumber>
    Metadata: Variant<XesamMetadata>
}

export interface IProperties extends ClientInterface {
    Get: <K extends keyof PropertyTypes>(
        interfaceName: string,
        property: K,
    ) => Promise<PropertyTypes[K]>
}
