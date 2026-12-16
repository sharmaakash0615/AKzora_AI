
import express from 'express'

import {
    generateVideo,
    getMyVideos,
    getVideoById,
    updateVideoSaveStatus,
    deleteVideo,
    streamVideo
} from '../controllers/videoController.js'

import { protect } from '../middlewares/auth.js'

const videoRouter = express.Router()

// Protect all video routes with Clerk authentication
videoRouter.use(protect)

// Generate video
videoRouter.post('/generate', generateVideo)

// Get logged-in user's saved videos
videoRouter.get('/my-videos', getMyVideos)

// Protected video streaming (must be before /:id)
videoRouter.get('/stream/:id', streamVideo)

// Save or unsave a generated video
videoRouter.patch('/:id/save', updateVideoSaveStatus)

// Remove video from My Videos (preserves chat history)
videoRouter.delete('/:id', deleteVideo)

// Get a specific video
videoRouter.get('/:id', getVideoById)

export default videoRouter

