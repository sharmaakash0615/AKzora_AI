import mongoose from 'mongoose'

const videoSchema = new mongoose.Schema(
    {
        userId: {
            type: String,
            required: true,
            index: true
        },

        chatId: {
            type: String,
            default: null
        },

        title: {
            type: String,
            default: 'Untitled Video'
        },

        prompt: {
            type: String,
            required: true
        },

        language: {
            type: String,
            default: 'English'
        },

        duration: {
            type: Number,
            enum: [1, 3, 5, 10],
            required: true
        },

        status: {
            type: String,
            enum: [
                'queued',
                'generating_script',
                'generating_audio',
                'rendering',
                'uploading',
                'completed',
                'failed',
                'cancelled'
            ],
            default: 'queued'
        },

        progress: {
            type: Number,
            default: 0,
            min: 0,
            max: 100
        },

        script: {
            type: String,
            default: ''
        },

        scenes: {
            type: [mongoose.Schema.Types.Mixed],
            default: []
        },

        audioUrl: {
            type: String,
            default: null
        },

        audioPath: {
            type: String,
            default: null
        },

        videoUrl: {
            type: String,
            default: null
        },

        videoPath: {
            type: String,
            default: null
        },

        thumbnailUrl: {
            type: String,
            default: null
        },

        // My Videos library settings
        isSaved: {
            type: Boolean,
            default: false,
            index: true
        },

        savedAt: {
            type: Date,
            default: null
        },

        creditsUsed: {
            type: Number,
            default: 10
        },

        error: {
            type: String,
            default: null
        },

        startedAt: {
            type: Date,
            default: null
        },

        completedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
)

const Video = mongoose.model('Video', videoSchema)

export default Video
