import path from 'node:path'
import fs from 'node:fs/promises'

import { bundle } from '@remotion/bundler'
import {
    selectComposition,
    renderMedia
} from '@remotion/renderer'

const FPS = 30

let bundledServeUrl = null

export const renderVideo = async ({
    videoId,
    scenes,
    audioUrl = null,
    duration = 1,
    onProgress = () => {}
}) => {
    try {
        const allowedDurations = [1, 3, 5, 10]

        if (!allowedDurations.includes(Number(duration))) {
            throw new Error('Invalid video duration.')
        }

        if (!Array.isArray(scenes) || scenes.length === 0) {
            throw new Error('Video scenes are required.')
        }

        // Prepare output directory
        const outputDir = path.join(
            process.cwd(),
            'uploads',
            'videos'
        )

        await fs.mkdir(outputDir, { recursive: true })

        const outputLocation = path.join(
            outputDir,
            `${videoId}.mp4`
        )

        // Bundle Remotion project once
        if (!bundledServeUrl) {
            bundledServeUrl = await bundle({
                entryPoint: path.join(
                    process.cwd(),
                    'remotion',
                    'index.jsx'
                )
            })
        }

        const inputProps = {
            scenes,
            audioUrl,
            duration: Number(duration)
        }

        // Select video composition
        const composition = await selectComposition({
            serveUrl: bundledServeUrl,
            id: 'AkzoraEducationalVideo',
            inputProps
        })

        // Render MP4
        await renderMedia({
            composition,
            serveUrl: bundledServeUrl,
            codec: 'h264',
            outputLocation,
            inputProps,
            onProgress: ({ progress }) => {
                onProgress(Math.round(progress * 100))
            }
        })

        return {
            videoUrl: `/uploads/videos/${videoId}.mp4`,
            filePath: outputLocation
        }

    } catch (error) {
        console.error('Remotion Rendering Error:', error)
        throw new Error('Unable to render educational video.')
    }
}
