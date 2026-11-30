import { execFile } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";
import { viewport } from "./capture.mjs";

const ffmpeg = process.env.FFMPEG ?? "/usr/bin/ffmpeg";
const exec = promisify(execFile);
const { width, height } = viewport;
const xml = (text) =>
    String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

async function titleFrame(directory, file, eyebrow, text, note) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
        <rect width="100%" height="100%" fill="#1e1e1e"/>
        <g font-family="DejaVu Sans, sans-serif">
            <text x="112" y="366" fill="#66d0e7" font-size="22">${xml(eyebrow)}</text>
            <text x="112" y="446" fill="#ffffff" font-size="46" font-weight="bold">${xml(text)}</text>
            <text x="112" y="508" fill="#d4d4d4" font-size="23">${xml(note)}</text>
        </g>
    </svg>`;
    await sharp(Buffer.from(svg)).jpeg({ quality: 95 }).toFile(join(directory, file));
}

function imageList(images) {
    // Millisecond input timebase; explicitly duplicate the last image to honor its hold.
    return `ffconcat version 1.0\n${[...images, { ...images.at(-1), duration: 0 }]
        .map(
            ({ file, duration }) =>
                `file '${file}'\noption framerate 1000\n${duration ? `duration ${(duration / 1000).toFixed(3)}\n` : ""}`,
        )
        .join("")}`;
}

export async function actEncode(
    directory,
    timeline,
    { badge, chapter, number, smoke = false, realtime = false },
) {
    if (realtime && timeline.cuts.length) throw new Error("Real-time acts must not contain cuts.");
    const images = [];
    if (!smoke) {
        await titleFrame(directory, "chapter.jpg", `Day 1   /   Act ${number}`, chapter, badge);
        images.push({ file: "chapter.jpg", duration: 3_000 });
    }
    const drawRange = (from, to) => {
        for (const [index, frame] of timeline.frames.entries()) {
            const begin = Math.max(from, frame.ms);
            const end = Math.min(to, timeline.frames[index + 1]?.ms ?? timeline.durationMs);
            if (begin < end) images.push({ file: frame.file, duration: end - begin });
        }
    };
    let from = 0;
    for (const [index, cut] of timeline.cuts.entries()) {
        drawRange(from, cut.from);
        const file = `wait-${index}.jpg`;
        await titleFrame(
            directory,
            file,
            "Time compressed",
            `Agent working... (${Math.round((cut.to - cut.from) / 1000)}s elapsed)`,
            "The next screen is shown at its original pace.",
        );
        images.push({ file, duration: 2_500 });
        from = cut.to;
    }
    drawRange(from, timeline.durationMs);
    await Promise.all([
        writeFile(join(directory, "video.ffconcat"), imageList(images)),
        writeFile(join(directory, "badge.txt"), realtime ? `${badge}  ·  %{pts:hms}` : badge),
    ]);
    const seconds = (images.reduce((ms, image) => ms + image.duration, 0) / 1000).toFixed(3);
    await exec(
        ffmpeg,
        [
            "-hide_banner",
            "-loglevel",
            "error",
            "-n",
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            "video.ffconcat",
            "-t",
            seconds,
            "-vf",
            `fps=30,scale=in_range=pc:out_range=tv,format=yuv420p,setsar=1,drawtext=font=DejaVu Sans:textfile=badge.txt:expansion=${realtime ? "normal" : "none"}:fontsize=20:fontcolor=white:box=1:boxcolor=black@0.70:boxborderw=10:x=w-tw-28:y=26`,
            "-an",
            "-c:v",
            "libx264",
            "-threads",
            "4",
            "-preset",
            "veryfast",
            "-crf",
            realtime ? "27" : "17",
            "-pix_fmt",
            "yuv420p",
            "-color_range",
            "tv",
            "-movflags",
            "+faststart",
            "act.mp4",
        ],
        { cwd: directory },
    );
}

export async function actsJoin(directory, actNames) {
    const list = `ffconcat version 1.0\n${actNames.map((name) => `file '${name}/act.mp4'\n`).join("")}`;
    await writeFile(join(directory, "acts.ffconcat"), list);
    await exec(
        ffmpeg,
        [
            "-hide_banner",
            "-loglevel",
            "error",
            "-n",
            "-f",
            "concat",
            "-i",
            "acts.ffconcat",
            "-c",
            "copy",
            "-movflags",
            "+faststart",
            "day-1.mp4",
        ],
        { cwd: directory },
    );
}
