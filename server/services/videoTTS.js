import fs from 'fs/promises'
import path from 'path'
import axios from 'axios'

const GEMINI_API_KEY = process.env.GEMINI_API_KEY

export const generateSpeech = async ({
    text,
    voiceName = 'Kore'
}) => {
    try {
        if (!text || !text.trim()) {
            throw new Error('Speech text is required.')
        }

        if (!GEMINI_API_KEY) {
            throw new Error('GEMINI_API_KEY is missing.')
        }

        const response = await axios.post(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${GEMINI_API_KEY}`,
            {
                contents: [
                    {
                        parts: [{ text }]
                    }
                ],
                generationConfig: {
                    responseModalities: ['AUDIO'],
                    speechConfig: {
                        voiceConfig: {
                            prebuiltVoiceConfig: {
                                voiceName
                            }
                        }
                    }
                }
            },
            {
                headers: {
                    'Content-Type': 'application/json'
                }
            }
        )

        const audioData =
            response.data.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data

        if (!audioData) {
            throw new Error('Gemini did not return audio data.')
        }

        const outputDir = path.join(process.cwd(), 'uploads', 'audio')

        await fs.mkdir(outputDir, { recursive: true })

        const fileName = `speech-${Date.now()}.wav`
        const filePath = path.join(outputDir, fileName)

        const pcmBuffer = Buffer.from(audioData, 'base64')

        // Gemini returns PCM audio; add a WAV header.
        const sampleRate = 24000
        const channels = 1
        const bitsPerSample = 16
        const byteRate = sampleRate * channels * bitsPerSample / 8
        const blockAlign = channels * bitsPerSample / 8

        const wavHeader = Buffer.alloc(44)

        wavHeader.write('RIFF', 0)
        wavHeader.writeUInt32LE(36 + pcmBuffer.length, 4)
        wavHeader.write('WAVE', 8)
        wavHeader.write('fmt ', 12)
        wavHeader.writeUInt32LE(16, 16)
        wavHeader.writeUInt16LE(1, 20)
        wavHeader.writeUInt16LE(channels, 22)
        wavHeader.writeUInt32LE(sampleRate, 24)
        wavHeader.writeUInt32LE(byteRate, 28)
        wavHeader.writeUInt16LE(blockAlign, 32)
        wavHeader.writeUInt16LE(bitsPerSample, 34)
        wavHeader.write('data', 36)
        wavHeader.writeUInt32LE(pcmBuffer.length, 40)

        await fs.writeFile(
            filePath,
            Buffer.concat([wavHeader, pcmBuffer])
        )

        return {
            audioUrl: `/uploads/audio/${fileName}`,
            filePath
        }

    } catch (error) {
        console.error(
            'Gemini TTS Error:',
            error.response?.data || error.message
        )

        throw new Error('Unable to generate speech audio.')
    }
}
