

import express from 'express'
import 'dotenv/config'
import cors from 'cors'
import path from 'node:path'
import { clerkMiddleware } from '@clerk/express'

import connectDB from './configs/db.js'

import userRouter from './routes/userRoutes.js'
import chatRouter from './routes/chatRoutes.js'
import messageRouter from './routes/messageRoutes.js'
import paymentRouter from './routes/paymentRoutes.js'
import supportRouter from './routes/supportRoutes.js'
import videoRouter from './routes/videoRoutes.js'

// Security routes
import sessionRouter from './routes/sessionRoutes.js'
import loginActivityRouter from './routes/loginActivityRoutes.js'

// Webhook controllers
import { razorpayWebhook } from './controllers/paymentController.js'
import { handleClerkWebhook } from './controllers/clerkWebhookController.js'

const app = express()

// Clerk Authentication Middleware
app.use(clerkMiddleware())

await connectDB()

// Razorpay Webhook
// Raw body must be available before express.json()
app.post(
    '/api/payment/webhook',
    express.raw({ type: 'application/json' }),
    razorpayWebhook
)

// Clerk Webhook
app.post(
    '/api/webhooks/clerk',
    express.raw({ type: 'application/json' }),
    handleClerkWebhook
)

// General Middleware
app.use(cors())
app.use(express.json())

// Serve generated audio files
app.use(
    '/uploads/audio',
    express.static(path.join(process.cwd(), 'uploads', 'audio'))
)

// Do not expose /uploads/videos publicly.

// Server Status
app.get('/', (req, res) => {
    res.send('Server is Live!')
})

// Existing API Routes
app.use('/api/user', userRouter)
app.use('/api/chat', chatRouter)
app.use('/api/message', messageRouter)
app.use('/api/payment', paymentRouter)
app.use('/api/support', supportRouter)
app.use('/api/video', videoRouter)

// Security API Routes
app.use('/api/session', sessionRouter)
app.use('/api/login-activity', loginActivityRouter)

// Start Server
const PORT = process.env.PORT || 3000

app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`)
})
