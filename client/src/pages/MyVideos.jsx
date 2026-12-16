

import React, { useEffect, useState } from 'react'
import Loading from './Loading'
import { useAppContext } from '../context/AppContext'
import { useClerk } from '@clerk/react'
import toast from 'react-hot-toast'
import moment from 'moment'

const MyVideos = () => {

    const [videos, setVideos] = useState([])
    const [loading, setLoading] = useState(true)
    const [deletingId, setDeletingId] = useState(null)
    const [videoSources, setVideoSources] = useState({})
    const [downloadingId, setDownloadingId] = useState(null)

    const {
        axios,
        isLoaded,
        isSignedIn,
        getAuthHeaders,
        getChatUnlockHeaders,
        chatUnlockTokens
    } = useAppContext()

    const { openSignIn } = useClerk()

    // Fetch saved videos
    const fetchVideos = async () => {
        try {
            const headers = await getAuthHeaders()

            const { data } = await axios.get(
                '/api/video/my-videos',
                { headers }
            )

            if (!data.success) {
                throw new Error(data.message || 'Unable to fetch videos')
            }

            let allVideos = data.videos || []

            // Fetch videos belonging to unlocked locked chats
            const unlockedChatIds = Object.keys(chatUnlockTokens || {})

            const unlockedVideoRequests = await Promise.all(
                unlockedChatIds.map(async (chatId) => {
                    try {
                        const chatHeaders = await getChatUnlockHeaders(chatId)

                        const response = await axios.get(
                            '/api/video/my-videos',
                            { headers: chatHeaders }
                        )

                        return response.data.success
                            ? response.data.videos || []
                            : []

                    } catch (error) {
                        console.error(
                            `Unable to fetch videos for chat ${chatId}:`,
                            error.response?.data?.message || error.message
                        )

                        return []
                    }
                })
            )

            unlockedVideoRequests.forEach(videoList => {
                allVideos = [...allVideos, ...videoList]
            })

            // Remove duplicate videos
            const uniqueVideos = Array.from(
                new Map(
                    allVideos.map(video => [video._id, video])
                ).values()
            )

            setVideos(uniqueVideos)

        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                error.message ||
                'Something went wrong'
            )
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        if (!isLoaded) return

        if (!isSignedIn) {
            setLoading(false)
            setVideos([])
            openSignIn({})
            return
        }

        setLoading(true)
        fetchVideos()

    }, [isLoaded, isSignedIn, chatUnlockTokens])

    // Load protected video using authentication headers
    useEffect(() => {
        let cancelled = false
        const objectUrls = []

        const loadVideoSources = async () => {
            const sources = {}

            await Promise.all(
                videos.map(async (video) => {
                    try {
                        const chatId = video.chatId?._id || video.chatId

                        const headers = chatId
                            ? await getChatUnlockHeaders(chatId)
                            : await getAuthHeaders()

                        const response = await fetch(
                            `${import.meta.env.VITE_BASE_URL}/api/video/stream/${video._id}`,
                            {
                                method: 'GET',
                                headers
                            }
                        )

                        if (!response.ok) {
                            throw new Error(
                                response.status === 403
                                    ? 'Unlock the parent chat to watch this video.'
                                    : 'Unable to load video.'
                            )
                        }

                        const blob = await response.blob()
                        const objectUrl = URL.createObjectURL(blob)

                        objectUrls.push(objectUrl)
                        sources[video._id] = objectUrl

                    } catch (error) {
                        console.error(
                            `Video loading error (${video._id}):`,
                            error
                        )
                    }
                })
            )

            if (!cancelled) {
                setVideoSources(sources)
            } else {
                objectUrls.forEach(url => URL.revokeObjectURL(url))
            }
        }

        if (videos.length > 0) {
            loadVideoSources()
        } else {
            setVideoSources({})
        }

        return () => {
            cancelled = true
            objectUrls.forEach(url => URL.revokeObjectURL(url))
        }

    }, [videos, chatUnlockTokens])

    // Download protected video
    const downloadVideo = async (video) => {
        try {
            setDownloadingId(video._id)

            const chatId = video.chatId?._id || video.chatId

            const headers = chatId
                ? await getChatUnlockHeaders(chatId)
                : await getAuthHeaders()

            const response = await fetch(
                `${import.meta.env.VITE_BASE_URL}/api/video/stream/${video._id}`,
                {
                    method: 'GET',
                    headers
                }
            )

            if (!response.ok) {
                throw new Error(
                    response.status === 403
                        ? 'Unlock the parent chat to download this video.'
                        : 'Unable to download video.'
                )
            }

            const blob = await response.blob()
            const objectUrl = URL.createObjectURL(blob)

            const link = document.createElement('a')
            link.href = objectUrl
            link.download = `akzora-video-${video._id}.mp4`

            document.body.appendChild(link)
            link.click()
            link.remove()

            URL.revokeObjectURL(objectUrl)

            toast.success('Video downloaded successfully')

        } catch (error) {
            toast.error(error.message || 'Unable to download video')
        } finally {
            setDownloadingId(null)
        }
    }

    // Remove video from My Videos
    const deleteVideo = async (video) => {

        const confirmed = window.confirm(
            'Remove this video from My Videos? Your chat history will remain unchanged.'
        )

        if (!confirmed) return

        try {
            setDeletingId(video._id)

            const chatId = video.chatId?._id || video.chatId

            const headers = chatId
                ? await getChatUnlockHeaders(chatId)
                : await getAuthHeaders()

            const { data } = await axios.delete(
                `/api/video/${video._id}`,
                { headers }
            )

            if (data.success) {
                setVideos(prev =>
                    prev.filter(item => item._id !== video._id)
                )

                toast.success('Video removed from My Videos')
            } else {
                toast.error(data.message || 'Unable to remove video')
            }

        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                error.message ||
                'Unable to remove video'
            )
        } finally {
            setDeletingId(null)
        }
    }

    if (!isLoaded || loading) return <Loading />

    if (!isSignedIn) {
        return (
            <div className='flex items-center justify-center w-full h-full'>
                <p className='text-gray-600 dark:text-purple-200'>
                    Please sign in to view your videos.
                </p>
            </div>
        )
    }

    return (
        <div className='p-6 pt-12 xl:px-12 2xl:px-20 w-full mx-auto h-full overflow-y-scroll'>

            {/* Page Heading */}
            <div className='mb-6'>
                <h2 className='text-xl font-semibold text-gray-800 dark:text-purple-100'>
                    My Generated Videos
                </h2>

                <p className='text-sm text-gray-500 dark:text-gray-400 mt-1'>
                    Watch and manage your saved videos.
                </p>
            </div>

            {videos.length > 0 ? (

                <div className='grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5'>

                    {videos.map((item) => (

                        <div
                            key={item._id}
                            className='rounded-xl overflow-hidden border border-gray-200 dark:border-purple-700 bg-white dark:bg-[#241b2e] shadow-sm'
                        >

                            {/* Protected Video Player */}
                            <div className='bg-black aspect-video'>

                                {videoSources[item._id] ? (

                                    <video
                                        src={videoSources[item._id]}
                                        controls
                                        playsInline
                                        preload='metadata'
                                        className='w-full h-full object-contain'
                                    />

                                ) : (

                                    <div className='flex items-center justify-center w-full h-full text-center p-4'>
                                        <p className='text-xs text-gray-300'>
                                            Loading video or unlock its parent chat to watch.
                                        </p>
                                    </div>

                                )}

                            </div>

                            {/* Video Details */}
                            <div className='p-4'>

                                <p className='text-sm font-medium text-gray-800 dark:text-purple-100 line-clamp-2'>
                                    {item.prompt || item.title || 'Generated Video'}
                                </p>

                                <p className='text-xs text-gray-500 dark:text-gray-400 mt-2'>
                                    Generated: {item.createdAt
                                        ? moment(item.createdAt).format('DD MMM YYYY, hh:mm A')
                                        : 'Date unavailable'}
                                </p>

                                {/* Actions */}
                                <div className='flex items-center gap-3 mt-4'>

                                    <button
                                        onClick={() => downloadVideo(item)}
                                        disabled={downloadingId === item._id || !videoSources[item._id]}
                                        className='flex-1 text-center py-2 px-3 rounded-lg text-xs font-medium text-white bg-gradient-to-r from-[#A456F7] to-[#3D81F6] hover:opacity-90 transition disabled:opacity-50 cursor-pointer'
                                    >
                                        {downloadingId === item._id
                                            ? 'Downloading...'
                                            : 'Download'}
                                    </button>

                                    <button
                                        onClick={() => deleteVideo(item)}
                                        disabled={deletingId === item._id}
                                        className='flex-1 py-2 px-3 rounded-lg text-xs font-medium border border-red-400 text-red-500 hover:bg-red-500 hover:text-white transition disabled:opacity-50 cursor-pointer'
                                    >
                                        {deletingId === item._id
                                            ? 'Removing...'
                                            : 'Delete'}
                                    </button>

                                </div>

                            </div>

                        </div>

                    ))}

                </div>

            ) : (

                <div className='flex flex-col items-center justify-center mt-20 text-center'>

                    <div className='text-5xl mb-4'>🎬</div>

                    <h3 className='text-lg font-semibold text-gray-700 dark:text-purple-100'>
                        No saved videos yet
                    </h3>

                    <p className='text-sm text-gray-500 dark:text-gray-400 mt-2 max-w-sm'>
                        Generate a video and select "Save Generated Video to My Videos" to see it here.
                    </p>

                </div>

            )}

        </div>
    )
}

export default MyVideos
