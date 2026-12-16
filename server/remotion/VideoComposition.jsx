import React from 'react'

import {
    AbsoluteFill,
    Sequence,
    interpolate,
    spring,
    useCurrentFrame,
    useVideoConfig
} from 'remotion'

import { Audio } from '@remotion/media'


const SceneContent = ({ scene, index }) => {
    const frame = useCurrentFrame()
    const { fps } = useVideoConfig()

    const opacity = interpolate(
        frame,
        [0, 15],
        [0, 1],
        {
            extrapolateRight: 'clamp'
        }
    )

    const scale = spring({
        frame,
        fps,
        config: {
            damping: 14,
            stiffness: 100
        }
    })

    const heading = scene.heading || `Scene ${index + 1}`

    const texts = Array.isArray(scene.onScreenText)
        ? scene.onScreenText
        : []

    return (
        <AbsoluteFill
            style={{
                backgroundColor: '#101827',
                color: 'white',
                justifyContent: 'center',
                alignItems: 'center',
                padding: 80,
                fontFamily: 'Arial, sans-serif'
            }}
        >
            <div
                style={{
                    opacity,
                    transform: `scale(${scale})`,
                    textAlign: 'center',
                    width: '100%'
                }}
            >
                <div
                    style={{
                        color: '#60A5FA',
                        fontSize: 25,
                        fontWeight: 700,
                        marginBottom: 25
                    }}
                >
                    AKZORA AI • EDUCATIONAL VIDEO
                </div>

                <h1
                    style={{
                        fontSize: 64,
                        fontWeight: 800,
                        marginBottom: 35
                    }}
                >
                    {heading}
                </h1>

                <div
                    style={{
                        width: 180,
                        height: 6,
                        backgroundColor: '#8B5CF6',
                        borderRadius: 20,
                        margin: '0 auto 40px'
                    }}
                />

                {texts.map((item, i) => (
                    <div
                        key={i}
                        style={{
                            fontSize: 32,
                            margin: 18,
                            color: '#D1D5DB'
                        }}
                    >
                        • {item}
                    </div>
                ))}

                {texts.length === 0 && scene.visualDescription && (
                    <p
                        style={{
                            fontSize: 30,
                            color: '#D1D5DB',
                            lineHeight: 1.5
                        }}
                    >
                        {scene.visualDescription}
                    </p>
                )}
            </div>

            <div
                style={{
                    position: 'absolute',
                    bottom: 35,
                    fontSize: 20,
                    color: '#9CA3AF'
                }}
            >
                Learn • Understand • Explore
            </div>
        </AbsoluteFill>
    )
}


const VideoComposition = ({
    scenes = [],
    audioUrl = null
}) => {
    const { fps } = useVideoConfig()

    let currentFrame = 0

    return (
        <AbsoluteFill style={{ backgroundColor: '#101827' }}>

            {scenes.map((scene, index) => {
                const durationInFrames = Math.max(
                    1,
                    Math.round(
                        Number(scene.durationSeconds || 10) * fps
                    )
                )

                const from = currentFrame

                currentFrame += durationInFrames

                return (
                    <Sequence
                        key={scene.sceneNumber || index}
                        from={from}
                        durationInFrames={durationInFrames}
                    >
                        <SceneContent
                            scene={scene}
                            index={index}
                        />
                    </Sequence>
                )
            })}

            {audioUrl && (
                <Audio src={audioUrl} />
            )}

        </AbsoluteFill>
    )
}

export default VideoComposition
