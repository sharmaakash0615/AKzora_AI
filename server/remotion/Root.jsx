
import React from 'react'
import { Composition } from 'remotion'
import VideoComposition from './VideoComposition'

const FPS = 30

export const RemotionRoot = () => {
    return (
        <Composition
            id="AkzoraEducationalVideo"
            component={VideoComposition}
            durationInFrames={FPS * 60}
            fps={FPS}
            width={1920}
            height={1080}
            defaultProps={{
                duration: 1,
                scenes: [
                    {
                        sceneNumber: 1,
                        heading: 'Welcome to Akzora AI',
                        narration: 'Learn something new every day.',
                        visualDescription: 'An educational introduction.',
                        onScreenText: ['Learn', 'Understand', 'Explore'],
                        durationSeconds: 60
                    }
                ],
                audioUrl: null
            }}
            calculateMetadata={({ props }) => {
                const duration = Number(props.duration || 1)

                const allowedDurations = [1, 3, 5, 10]

                const safeDuration = allowedDurations.includes(duration)
                    ? duration
                    : 1

                return {
                    durationInFrames: safeDuration * 60 * FPS,
                    fps: FPS,
                    width: 1920,
                    height: 1080
                }
            }}
        />
    )
}
