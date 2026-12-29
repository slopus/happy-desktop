/**
 * User environment: what each of a person's devices reports about the time zone, languages,
 * clock, week, and calendar they work in, so the person's agents can be told about it.
 */

import { type Static, type TSchema, Type } from "@sinclair/typebox";

import { mutationIdSchema, timestampSchema } from "./common.js";

/** An opaque ID a client generates once for its device and keeps, such as a UUID. */
export const userDeviceIdSchema = Type.String({ pattern: "^[A-Za-z0-9._:-]{1,64}$" });
export type UserDeviceId = Static<typeof userDeviceIdSchema>;

export const userDeviceKindSchema = Type.Union([
    Type.Literal("phone"),
    Type.Literal("tablet"),
    Type.Literal("desktop"),
    Type.Literal("web"),
]);
export type UserDeviceKind = Static<typeof userDeviceKindSchema>;

const environmentNameSchema = Type.String({
    minLength: 1,
    maxLength: 64,
    pattern: "^[^\\u0000-\\u001f\\u007f-\\u009f]+$",
});

export const userHourCycleSchema = Type.Union([
    Type.Literal("h11"),
    Type.Literal("h12"),
    Type.Literal("h23"),
    Type.Literal("h24"),
]);
export type UserHourCycle = Static<typeof userHourCycleSchema>;

/** The BCP 47 calendar identifiers the daemon accepts. */
export const USER_CALENDARS = [
    "buddhist",
    "chinese",
    "coptic",
    "dangi",
    "ethioaa",
    "ethiopic",
    "gregory",
    "hebrew",
    "indian",
    "islamic",
    "islamic-civil",
    "islamic-rgsa",
    "islamic-tbla",
    "islamic-umalqura",
    "iso8601",
    "japanese",
    "persian",
    "roc",
] as const;
export const userCalendarSchema = Type.Union(USER_CALENDARS.map((id) => Type.Literal(id)));
export type UserCalendar = Static<typeof userCalendarSchema>;

const environmentFields = {
    /** An IANA time zone, stored in its canonical spelling. */
    timeZone: Type.Optional(environmentNameSchema),
    /** The formatting locale, a BCP 47 tag. */
    locale: Type.Optional(environmentNameSchema),
    /** Preferred languages, most preferred first, as BCP 47 tags. */
    languages: Type.Optional(Type.Array(environmentNameSchema, { minItems: 1, maxItems: 16 })),
    hourCycle: Type.Optional(userHourCycleSchema),
    /** 1 for Monday through 7 for Sunday. */
    firstDayOfWeek: Type.Optional(Type.Integer({ minimum: 1, maximum: 7 })),
    calendar: Type.Optional(userCalendarSchema),
};

/**
 * `PUT /v0/environment` — one device's report. A field left out keeps its stored value; nothing
 * can be cleared. `utcOffsetMinutes` is advisory and never stored.
 */
export const reportEnvironmentRequestSchema = Type.Object(
    {
        mutationId: Type.Optional(mutationIdSchema),
        deviceId: userDeviceIdSchema,
        deviceKind: Type.Optional(userDeviceKindSchema),
        ...environmentFields,
        utcOffsetMinutes: Type.Optional(Type.Integer({ minimum: -720, maximum: 840 })),
    },
    { additionalProperties: false },
);
export type ReportEnvironmentRequest = Static<typeof reportEnvironmentRequestSchema>;

/** One device's stored environment; a field the device never reported is omitted. */
export const userDeviceEnvironmentSchema = Type.Object({
    deviceId: userDeviceIdSchema,
    deviceKind: Type.Optional(userDeviceKindSchema),
    ...environmentFields,
    /** When this device's environment or kind last changed. */
    updatedAt: Type.Integer({ minimum: 0 }),
    /** When this device last reported, whether or not anything changed. */
    reportedAt: Type.Integer({ minimum: 0 }),
});
export type UserDeviceEnvironment = Static<typeof userDeviceEnvironmentSchema>;

/** `PUT /v0/environment` — the device's environment as now stored. */
export const reportEnvironmentResponseSchema = Type.Object({
    environment: userDeviceEnvironmentSchema,
});
export type ReportEnvironmentResponse = Static<typeof reportEnvironmentResponseSchema>;

const nullable = <T extends TSchema>(schema: T) => Type.Union([schema, Type.Null()]);

/**
 * Where a device is. `device` comes from its own location service, `network` is an estimate from
 * its IP address, which a VPN makes wrong. A field that is not known is null.
 */
export const userLocationSchema = Type.Object({
    source: Type.Union([Type.Literal("device"), Type.Literal("network")]),
    precision: Type.Union([
        Type.Literal("exact"),
        Type.Literal("approximate"),
        Type.Literal("city"),
        Type.Literal("region"),
        Type.Literal("country"),
    ]),
    /** The location service's own radius; always null for a network estimate. */
    accuracyMeters: nullable(Type.Number({ minimum: 0 })),
    latitude: nullable(Type.Number({ minimum: -90, maximum: 90 })),
    longitude: nullable(Type.Number({ minimum: -180, maximum: 180 })),
    city: nullable(Type.String()),
    region: nullable(Type.String()),
    /** ISO 3166-1 alpha-2. */
    country: nullable(Type.String()),
    observedAt: timestampSchema,
});
export type UserLocation = Static<typeof userLocationSchema>;

/** The person's environment now: that of the device they were last active on. */
export const userCurrentEnvironmentSchema = Type.Object({
    deviceId: nullable(userDeviceIdSchema),
    deviceKind: nullable(userDeviceKindSchema),
    lastActiveAt: nullable(timestampSchema),
    timeZone: nullable(Type.String()),
    locale: nullable(Type.String()),
    languages: nullable(Type.Array(Type.String())),
    hourCycle: nullable(userHourCycleSchema),
    firstDayOfWeek: nullable(Type.Integer({ minimum: 1, maximum: 7 })),
    calendar: nullable(userCalendarSchema),
    location: nullable(userLocationSchema),
});
export type UserCurrentEnvironment = Static<typeof userCurrentEnvironmentSchema>;

/**
 * What a teammate's profile says of theirs. `location` is null unless they show it, and then never
 * has coordinates or a radius.
 */
export type UserSharedEnvironment = Pick<
    UserCurrentEnvironment,
    "deviceKind" | "lastActiveAt" | "timeZone" | "languages" | "location"
>;

/** One of the caller's devices, with what it said of its location and what its network says. */
export const userEnvironmentDeviceSchema = Type.Object({
    ...Type.Omit(userCurrentEnvironmentSchema, ["deviceId", "location"]).properties,
    deviceId: userDeviceIdSchema,
    reportedAt: timestampSchema,
    updatedAt: timestampSchema,
    deviceLocation: nullable(userLocationSchema),
    networkLocation: nullable(userLocationSchema),
});
export type UserEnvironmentDevice = Static<typeof userEnvironmentDeviceSchema>;

/**
 * `GET /v0/environment`, and the answer of every change to its location and sharing: the caller's
 * own environment, null until a device reports; the devices behind it, that one first; and
 * whether teammates see their location on their profile.
 */
export const environmentResponseSchema = Type.Object({
    environment: nullable(userCurrentEnvironmentSchema),
    devices: Type.Array(userEnvironmentDeviceSchema, { maxItems: 32 }),
    profileLocation: Type.Boolean(),
});
export type EnvironmentResponse = Static<typeof environmentResponseSchema>;

/**
 * `PUT /v0/environment/location`: where one device's own location service says it is. A device
 * that never sent `PUT /v0/environment` is answered `404`.
 */
export const reportEnvironmentLocationRequestSchema = Type.Object(
    {
        mutationId: Type.Optional(mutationIdSchema),
        deviceId: userDeviceIdSchema,
        latitude: Type.Number({ minimum: -90, maximum: 90 }),
        longitude: Type.Number({ minimum: -180, maximum: 180 }),
        accuracyMeters: Type.Number({ minimum: 0, maximum: 20_000_000 }),
        /** When the device was there; an older one never replaces a newer one. */
        observedAt: timestampSchema,
    },
    { additionalProperties: false },
);
export type ReportEnvironmentLocationRequest = Static<
    typeof reportEnvironmentLocationRequestSchema
>;

/** `PUT /v0/environment/sharing`: whether teammates see the caller's location on their profile. */
export const environmentSharingRequestSchema = Type.Object(
    {
        mutationId: Type.Optional(mutationIdSchema),
        profileLocation: Type.Boolean(),
    },
    { additionalProperties: false },
);
export type EnvironmentSharingRequest = Static<typeof environmentSharingRequestSchema>;
