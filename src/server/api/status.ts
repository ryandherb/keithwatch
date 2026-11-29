import type { StatusResponse } from "@shared/types";
import { findAniCli } from "../ani-cli";

export function handleStatus(): Response {
    const path = findAniCli();
    return Response.json({
        aniCli: { installed: path != null, path },
        downloaders: { ytDlp: Bun.which("yt-dlp"), ffmpeg: Bun.which("ffmpeg"), aria2c: Bun.which("aria2c") },
    } satisfies StatusResponse);
}
