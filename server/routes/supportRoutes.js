import express from 'express'
import { protect } from '../middlewares/auth.js'
import { submitComplaint } from '../controllers/supportController.js'

const supportRouter = express.Router()

supportRouter.post('/complaint', protect, submitComplaint)

export default supportRouter
