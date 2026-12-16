
import moment from 'moment'
import React, { useEffect, useState } from 'react'
import Markdown from 'react-markdown'
import Prism from 'prismjs'
import { useAppContext } from '../context/AppContext'

const Message = ({ message }) => {

    const {
        selectedChat,
        getChatUnlockHeaders,
        axios
    } = useAppContext()

    const [videoSrc, setVideoSrc] = useState('')
    const [videoLoading, setVideoLoading] = useState(false)
    const [videoError, setVideoError] = useState('')

    useEffect(() => {
        Prism.highlightAll()
    }, [message.content])

    // Load protected video
    useEffect(() => {

        let objectUrl = null
        let cancelled = false

        const loadVideo = async () => {

            if (!message.isVideo || !message.videoId) {
                setVideoSrc('')
                return
            }

            try {

                setVideoLoading(true)
                setVideoError('')
                setVideoSrc('')

                const chatId = selectedChat?._id

                if (!chatId) {
                    throw new Error('Please select the video chat again.')
                }

                const headers = await getChatUnlockHeaders(chatId)

                const response = await axios.get(
                    `/api/video/stream/${message.videoId}`,
                    {
                        headers,
                        responseType: 'blob'
                    }
                )

                if (cancelled) return

                objectUrl = URL.createObjectURL(response.data)
                setVideoSrc(objectUrl)

            } catch (error) {

                if (cancelled) return

                setVideoError(
                    error.response?.data?.message ||
                    'Unable to load video. Unlock the parent chat if it is locked.'
                )

            } finally {

                if (!cancelled) {
                    setVideoLoading(false)
                }
            }
        }

        loadVideo()

        return () => {
            cancelled = true

            if (objectUrl) {
                URL.revokeObjectURL(objectUrl)
            }
        }

    }, [
        message.isVideo,
        message.videoId,
        selectedChat?._id,
        getChatUnlockHeaders,
        axios
    ])

    return (
        <div>

            {message.role === "user" ? (

                <div className='flex items-start justify-end my-4 gap-2'>

                    <div className='flex flex-col gap-2 p-2 px-4 bg-slate-50 dark:bg-[#57317C]/30 border border-[#80609F]/30 rounded-md max-w-2xl'>

                        {(message.imageUrl || message.image) && (
                            <img
                                src={message.imageUrl || message.image}
                                alt="Uploaded"
                                className='w-full max-w-xs rounded-md'
                            />
                        )}

                        {message.content && (
                            <p className='text-sm dark:text-primary'>
                                {message.content}
                            </p>
                        )}

                        <span className='text-xs text-gray-400 dark:text-[#B1A6C0]'>
                            {moment(message.timestamp).fromNow()}
                        </span>

                    </div>
                </div>

            ) : (

                <div className='inline-flex flex-col gap-2 p-2 px-4 max-w-2xl bg-primary/20 dark:bg-[#57317C]/30 border border-[#80609F]/30 rounded-md my-4'>

                    {message.isVideo ? (

                        <div className='flex flex-col gap-2'>

                            {videoLoading ? (

                                <div className='p-4 rounded-md bg-black/10 dark:bg-white/5'>
                                    <p className='text-sm'>
                                        Loading your video...
                                    </p>
                                </div>

                            ) : videoError ? (

                                <div className='p-4 rounded-md bg-black/10 dark:bg-white/5'>
                                    <p className='text-sm text-red-500'>
                                        {videoError}
                                    </p>
                                </div>

                            ) : videoSrc ? (

                                <video
                                    src={videoSrc}
                                    controls
                                    playsInline
                                    preload="metadata"
                                    className='w-full max-w-xl rounded-md'
                                >
                                    Your browser does not support video playback.
                                </video>

                            ) : (

                                <div className='p-4 rounded-md bg-black/10 dark:bg-white/5'>

                                    <p className='text-sm font-medium'>
                                        {message.status === 'failed'
                                            ? 'Video generation failed.'
                                            : message.videoId
                                                ? 'Video is not available.'
                                                : 'Video ID is missing. Please check the video record.'}
                                    </p>

                                    {message.status && (
                                        <p className='text-xs text-gray-400 mt-1'>
                                            Status: {message.status}
                                        </p>
                                    )}

                                </div>
                            )}

                        </div>

                    ) : message.isImage ? (

                        <img
                            src={message.content}
                            alt="Generated"
                            className='w-full max-w-md mt-2 rounded-md'
                        />

                    ) : (

                        <div className='text-sm dark:text-primary reset-tw'>
                            <Markdown>{message.content}</Markdown>
                        </div>

                    )}

                    <span className='text-xs text-gray-400 dark:text-[#B1A6C0]'>
                        {moment(message.timestamp).fromNow()}
                    </span>

                </div>
            )}

        </div>
    )
}

export default Message

