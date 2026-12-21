import { describe, expect, it } from "vitest";
import { happyCloudOnboardingChatYoutubeRead as read } from "./happyCloudOnboardingChatYoutube.js";

const ID = "dQw4w9WgXcQ";
const video = (start?: number) => ({
    kind: "video",
    id: ID,
    ...(start === undefined ? {} : { start }),
});
const page = { kind: "page" };
const elsewhere = { kind: "elsewhere" };

describe("happyCloudOnboardingChatYoutubeRead", () => {
    it.each([
        `https://youtube.com/watch?v=${ID}`,
        `https://www.youtube.com/watch?v=${ID}`,
        `https://m.youtube.com/watch?v=${ID}`,
        `https://music.youtube.com/watch?v=${ID}`,
        `https://www.youtube.com/watch?v=${ID}&list=PL0123456789&index=2`,
        `https://www.youtube.com/watch?feature=share&v=${ID}`,
        `https://www.youtube.com/watch/?v=${ID}`,
        `https://www.youtube.com/shorts/${ID}`,
        `https://www.youtube.com/shorts/${ID}/`,
        `https://www.youtube.com/embed/${ID}`,
        `https://www.youtube.com/live/${ID}`,
        `https://www.youtube.com/live/${ID}?si=abc`,
        `https://youtu.be/${ID}`,
        `https://youtu.be/${ID}/`,
        `https://www.youtu.be/${ID}?si=abc`,
        `https://youtube-nocookie.com/embed/${ID}`,
        `https://WWW.YouTube.COM/watch?v=${ID}`,
        `https://youtu.be:443/${ID}`,
        `https://www.youtube.com:443/watch?v=${ID}`,
    ])("reads the video in %s", (url) => {
        expect(read(url)).toEqual(video());
    });

    it.each([
        ["t=90", 90],
        ["t=90s", 90],
        ["t=1m30s", 90],
        ["t=1h2m3s", 3723],
        ["t=2m", 120],
        ["t=1h", 3600],
        ["start=45", 45],
        ["start=1m", 60],
    ])("reads the start %s", (query, start) => {
        expect(read(`https://www.youtube.com/watch?v=${ID}&${query}`)).toEqual(video(start));
        expect(read(`https://youtu.be/${ID}?${query}`)).toEqual(video(start));
        expect(read(`https://www.youtube.com/watch?v=${ID}#${query}`)).toEqual(video(start));
    });

    it("prefers the query's start to the fragment's", () => {
        expect(read(`https://youtu.be/${ID}?t=10#t=20`)).toEqual(video(10));
    });

    it.each(["t=0", "t=0s", "t=abc", "t=", "t=-5", "t=1.5", "t=1m30", "t=30s1m", "t=s", "t=1d"])(
        "ignores a zero or unreadable start: %s",
        (query) => {
            expect(read(`https://www.youtube.com/watch?v=${ID}&${query}`)).toEqual(video());
        },
    );

    it.each([
        "https://www.youtube.com/",
        "https://www.youtube.com/@SomeChannel",
        "https://www.youtube.com/channel/UC0123456789abcdefghijk",
        "https://www.youtube.com/playlist?list=PL0123456789",
        "https://www.youtube.com/watch?list=PL0123456789",
        "https://www.youtube.com/watch?v=short",
        `https://www.youtube.com/watch?v=${ID}x`,
        "https://www.youtube.com/watch?v=dQw4w9WgXc!",
        `https://www.youtube.com/shorts/${ID}/extra`,
        `https://www.youtube.com/v/${ID}`,
        `https://youtu.be/`,
        `https://youtu.be/${ID}/extra`,
        `http://www.youtube.com/watch?v=${ID}`,
        `https://www.youtube.com:8443/watch?v=${ID}`,
    ])("takes a YouTube page with no video it may play for a link: %s", (url) => {
        expect(read(url)).toEqual(page);
    });

    it.each([
        `https://youtube.com@evil.example/watch?v=${ID}`,
        `https://www.youtube.com:pass@evil.example/watch?v=${ID}`,
        `https://evil.example/watch?v=${ID}&host=youtube.com`,
        `https://youtube.com.evil.example/watch?v=${ID}`,
        `https://evilyoutube.com/watch?v=${ID}`,
        `https://notyoutu.be/${ID}`,
        `https://youtu.be.evil.example/${ID}`,
        `https://gaming.youtube.com/watch?v=${ID}`,
        `https://youtube.co/watch?v=${ID}`,
        `https://evil.example/https://youtu.be/${ID}`,
        `https://cdn.example/clip.mp4`,
        "not a url",
    ])("leaves a lookalike or another address as a plain recording: %s", (url) => {
        expect(read(url)).toEqual(elsewhere);
    });
});
