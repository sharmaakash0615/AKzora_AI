// implement AI Script Generation now.

// In this step, Gemini will convert the user's topic into an educational video script and scene-by-scene JSON.


import openai from '../configs/openai.js'

export const generateVideoScript = async ({
    prompt,
    language = 'en-US',
    duration = 1
}) => {
    try {
        const response = await openai.chat.completions.create({
            // Updated Gemini model
            model: 'gemini-3.5-flash-lite',

            messages: [
                {
                    role: 'system',
                    content: `
You are an expert educational animation scriptwriter.

Create a clear, engaging educational 2D animated video.

Rules:
1. Explain the topic accurately and in beginner-friendly language.
2. Write the narration in the requested language: ${language}.
3. Divide the video into multiple visual scenes.
4. Give each scene a visual description and narration.
5. Use simple 2D animation concepts, shapes, diagrams and text.
6. Match the total narration to approximately ${duration} minutes.
7. Return valid JSON only. No Markdown or code fences.

Required JSON format:
{
  "title": "Video title",
  "description": "Short description",
  "language": "${language}",
  "duration": ${duration},
  "scenes": [
    {
      "sceneNumber": 1,
      "heading": "Scene heading",
      "narration": "Voiceover text",
      "visualDescription": "What should appear on screen",
      "animation": "Animation instructions",
      "onScreenText": ["Text 1", "Text 2"],
      "durationSeconds": 10
    }
  ]
}
`
                },
                {
                    role: 'user',
                    content: `Create an educational animated video about: ${prompt}`
                }
            ],

            response_format: {
                type: 'json_object'
            },

            temperature: 0.7
        })

        const content = response.choices?.[0]?.message?.content

        if (!content) {
            throw new Error('AI returned an empty response.')
        }

        const script = JSON.parse(content)

        if (
            !script.title ||
            !Array.isArray(script.scenes) ||
            script.scenes.length === 0
        ) {
            throw new Error('AI returned an invalid video script.')
        }

        return script

    } catch (error) {
        console.error('Video Script Generation Error:', {
            message: error.message,
            status: error.status,
            code: error.code,
            type: error.type
        })

        throw new Error(
            `Unable to generate video script: ${error.message}`
        )
    }
}
