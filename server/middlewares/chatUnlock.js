import jwt from 'jsonwebtoken'

const CHAT_UNLOCK_DURATION = '12h'

const getChatUnlockSecret = () => {
    const secret = process.env.CHAT_UNLOCK_SECRET

    if (!secret) {
        throw new Error('CHAT_UNLOCK_SECRET is missing in environment variables.')
    }

    return secret
}

// Generate temporary token for one specific locked chat
export const createChatUnlockToken = ({ userId, chatId }) => {
    return jwt.sign(
        {
            userId: String(userId),
            chatId: String(chatId),
            purpose: 'chat-unlock'
        },
        getChatUnlockSecret(),
        {
            expiresIn: CHAT_UNLOCK_DURATION,
            issuer: 'akzora-ai',
            audience: 'locked-chat'
        }
    )
}

// Verify temporary token for a specific user and chat
export const hasValidChatUnlockToken = (req, chatId) => {
    try {
        const token = req.headers['x-chat-unlock-token']

        if (!token || !chatId || !req.user?._id) {
            return false
        }

        const decoded = jwt.verify(
            token,
            getChatUnlockSecret(),
            {
                issuer: 'akzora-ai',
                audience: 'locked-chat'
            }
        )

        return (
            decoded.purpose === 'chat-unlock' &&
            decoded.userId === String(req.user._id) &&
            decoded.chatId === String(chatId)
        )

    } catch (error) {
        return false
    }
}
