


import React, { useEffect, useRef, useState } from 'react'
import { useClerk } from '@clerk/react'
import { useAppContext } from '../context/AppContext'
import { assets } from '../assets/assets'
import Message from './Message'
import toast from 'react-hot-toast'

const ChatBox = () => {

    const containerRef = useRef(null)
    const fileInputRef = useRef(null)

    const {
        selectedChat,
        theme,
        user,
        isLoaded,
        isSignedIn,
        axios,
        setUser,
        getChatUnlockHeaders,
        chatPreferences,
        appearancePreferences
    } = useAppContext()

    const { openSignIn } = useClerk()

    const [messages, setMessages] = useState([])
    const [loading, setLoading] = useState(false)

    const [prompt, setPrompt] = useState('')
    const [mode, setMode] = useState('text')
    const [isPublished, setIsPublished] = useState(false)

    // Video settings
    const [videoLanguage, setVideoLanguage] = useState('en-US')
    const [videoDuration, setVideoDuration] = useState('3')
    const [saveToLibrary, setSaveToLibrary] = useState(false)

    // Image upload states
    const [selectedImage, setSelectedImage] = useState(null)
    const [imagePreview, setImagePreview] = useState('')

    // Chat preferences with safe defaults
    const enterToSend = chatPreferences?.enterToSend ?? true
    const autoScroll = chatPreferences?.autoScroll ?? true
    const soundNotifications = chatPreferences?.soundNotifications ?? false

    // Play notification sound
    const playNotificationSound = async () => {
        if (!soundNotifications) return

        let audioContext

        try {
            const AudioContextClass =
                window.AudioContext || window.webkitAudioContext

            if (!AudioContextClass) return

            audioContext = new AudioContextClass()

            if (audioContext.state === 'suspended') {
                await audioContext.resume()
            }

            const oscillator = audioContext.createOscillator()
            const gainNode = audioContext.createGain()

            oscillator.connect(gainNode)
            gainNode.connect(audioContext.destination)

            oscillator.type = 'sine'

            oscillator.frequency.setValueAtTime(
                880,
                audioContext.currentTime
            )

            gainNode.gain.setValueAtTime(
                0.15,
                audioContext.currentTime
            )

            gainNode.gain.exponentialRampToValueAtTime(
                0.001,
                audioContext.currentTime + 0.25
            )

            oscillator.start()
            oscillator.stop(audioContext.currentTime + 0.25)

            oscillator.onended = () => {
                audioContext.close()
            }

        } catch (error) {
            console.error('Notification sound error:', error)

            if (audioContext && audioContext.state !== 'closed') {
                audioContext.close()
            }
        }
    }

    const requireAuth = () => {
        if (!isLoaded) {
            toast('Please wait, authentication is loading.')
            return false
        }

        if (!isSignedIn) {
            openSignIn({})
            return false
        }

        return true
    }

    // Image selection
    const addImageFile = (file) => {

        if (!file) return
        if (!requireAuth()) return

        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
            toast.error('Only JPG, PNG and WEBP images are allowed')
            return
        }

        if (file.size > 10 * 1024 * 1024) {
            toast.error('Image size should be less than 10 MB')
            return
        }

        setSelectedImage(file)
    }

    const handleImageChange = (e) => {
        const file = e.target.files?.[0]

        if (file) addImageFile(file)

        e.target.value = ''
    }

    // Clipboard image paste
    const handlePaste = (e) => {

        const items = e.clipboardData?.items

        if (!items) return

        for (const item of items) {

            if (item.type.startsWith('image/')) {

                e.preventDefault()

                if (!requireAuth()) return

                const file = item.getAsFile()

                if (file) addImageFile(file)

                return
            }
        }
    }

    // Image preview
    useEffect(() => {

        if (!selectedImage) {
            setImagePreview('')
            return
        }

        const previewURL = URL.createObjectURL(selectedImage)
        setImagePreview(previewURL)

        return () => URL.revokeObjectURL(previewURL)

    }, [selectedImage])

    const removeImage = () => {
        setSelectedImage(null)

        if (fileInputRef.current) {
            fileInputRef.current.value = ''
        }
    }

    // Submit message
    const onSubmit = async (e) => {

        e.preventDefault()

        if (!requireAuth()) return

        if (!user) {
            toast.error('Please wait until your account is ready.')
            return
        }

        if (!selectedChat) {
            return toast.error('Please select or create a chat')
        }

        if (selectedChat.isLocked) {
            return toast.error('Unlock this chat before sending a message.')
        }

        if (!selectedImage && !prompt.trim()) return

        const promptCopy = prompt.trim()

        // Video credit validation
        if (mode === 'video' && user.credits < 10) {
            toast.error('You need at least 10 credits to generate a video.')
            return
        }

        setLoading(true)

        try {

            // Clerk authentication + chat-specific unlock token
            const headers = await getChatUnlockHeaders(selectedChat._id)

            // VIDEO GENERATION
            if (mode === 'video') {

                setPrompt('')

                const { data } = await axios.post(
                    '/api/video/generate',
                    {
                        prompt: promptCopy,
                        language: videoLanguage,
                        duration: Number(videoDuration),
                        chatId: selectedChat._id,
                        saveToLibrary
                    },
                    { headers }
                )

                if (!data.success) {
                    throw new Error(data.message || 'Video generation failed')
                }

                if (data.credits !== undefined) {
                    setUser(prev => ({
                        ...prev,
                        credits: data.credits
                    }))
                }

                const video = data.video || {}

                setMessages(prev => [
                    ...prev,
                    {
                        role: 'user',
                        content: promptCopy,
                        timestamp: Date.now(),
                        isImage: false
                    },
                    {
                        role: 'assistant',
                        content: video.videoUrl || video.url || '',
                        isVideo: true,
                        videoId: video._id || data.videoId,
                        status: video.status || data.status || 'queued',
                        message: data.message || 'Your video generation request has been submitted.',
                        timestamp: Date.now()
                    }
                ])

                setSaveToLibrary(false)

                toast.success(
                    saveToLibrary
                        ? 'Video generation submitted! It will be saved to My Videos.'
                        : 'Video generation request submitted!'
                )

                return
            }

            // IMAGE UNDERSTANDING
            if (selectedImage) {

                const formData = new FormData()

                formData.append('image', selectedImage)
                formData.append('chatId', selectedChat._id)
                formData.append('prompt', promptCopy)

                const { data } = await axios.post(
                    '/api/message/vision',
                    formData,
                    { headers }
                )

                if (!data.success) {
                    throw new Error(data.message || 'Image processing failed')
                }

                setMessages(prev => [
                    ...prev,
                    data.userMessage,
                    data.reply
                ])

                if (data.credits !== undefined) {
                    setUser(prev => ({
                        ...prev,
                        credits: data.credits
                    }))
                }

                setPrompt('')
                removeImage()

                playNotificationSound()

                toast.success('Image analyzed successfully')
                return
            }

            // NORMAL TEXT / IMAGE GENERATION
            setPrompt('')

            setMessages(prev => [
                ...prev,
                {
                    role: 'user',
                    content: promptCopy,
                    timestamp: Date.now(),
                    isImage: false
                }
            ])

            const { data } = await axios.post(
                `/api/message/${mode}`,
                {
                    chatId: selectedChat._id,
                    prompt: promptCopy,
                    isPublished
                },
                { headers }
            )

            if (data.success) {

                setMessages(prev => [...prev, data.reply])

                if (data.credits !== undefined) {
                    setUser(prev => ({
                        ...prev,
                        credits: data.credits
                    }))
                } else {
                    setUser(prev => ({
                        ...prev,
                        credits: prev.credits - (mode === 'image' ? 2 : 1)
                    }))
                }

                playNotificationSound()

            } else {
                toast.error(data.message)
                setPrompt(promptCopy)
            }

        } catch (error) {

            toast.error(
                error.response?.data?.message ||
                error.message ||
                'Something went wrong'
            )

            setPrompt(promptCopy)

        } finally {
            setLoading(false)
        }
    }

    // Enter to Send preference
    const handlePromptKeyDown = (e) => {

        // Do not submit while composing Hindi/other IME text
        if (e.nativeEvent?.isComposing || e.nativeEvent?.keyCode === 229) {
            return
        }

        if (e.key === 'Enter' && !e.shiftKey && enterToSend) {

            e.preventDefault()

            if (!loading) {
                e.currentTarget.form?.requestSubmit()
            }
        }

        // When Enter to Send is OFF:
        // Enter creates a new line.
        // Shift + Enter also creates a new line.
    }

    // Load selected chat
    useEffect(() => {

        if (selectedChat) {
            setMessages(selectedChat.messages || [])
        } else {
            setMessages([])
        }

        setSelectedImage(null)
        setPrompt('')

    }, [selectedChat])

    // Auto Scroll preference
    useEffect(() => {

        if (!autoScroll) return

        if (containerRef.current) {
            containerRef.current.scrollTo({
                top: containerRef.current.scrollHeight,
                behavior: 'smooth',
            })
        }

    }, [messages, autoScroll])

    return (
        <div className='flex-1 flex flex-col justify-between m-5 md:m-10 xl:mx-30 max-md:mt-14 2xl:pr-40'>

            {/* Chat Messages */}
            <div
                ref={containerRef}
                className='flex-1 mb-5 overflow-y-scroll rounded-xl transition-colors duration-200'
                style={{ backgroundColor: 'var(--chat-background)' }}
            >

                {messages.length === 0 && (
                    <div className='h-full flex flex-col items-center justify-center gap-2 text-primary'>

                        <img
                            src={theme === 'dark' ? assets.logo_full : assets.logo_full_dark}
                            alt=""
                            className='w-full max-w-56 sm:max-w-68'
                        />

                        <p className='mt-5 text-4xl sm:text-6xl text-center text-gray-400 dark:text-white'>
                            Ask me anything.
                        </p>

                    </div>
                )}

                <div
                    className='flex flex-col'
                    style={{ gap: appearancePreferences?.chatDensity === 'compact' ? '8px' : '16px' }}
                >
                    {messages.map((message, index) => (
                        <Message key={index} message={message} />
                    ))}

                    {loading && (
                    <div className='loader flex items-center gap-1.5'>
                        <div className='w-1.5 h-1.5 rounded-full bg-gray-500 dark:bg-white animate-bounce'></div>
                        <div className='w-1.5 h-1.5 rounded-full bg-gray-500 dark:bg-white animate-bounce'></div>
                        <div className='w-1.5 h-1.5 rounded-full bg-gray-500 dark:bg-white animate-bounce'></div>
                    </div>
                    )}
                </div>

            </div>

            {/* Image Community Option */}
            {mode === 'image' && (
                <label className='inline-flex items-center gap-2 mb-3 text-sm mx-auto'>
                    <p className='text-xs'>Publish Generated Image to Community</p>

                    <input
                        type="checkbox"
                        className='cursor-pointer'
                        checked={isPublished}
                        onChange={(e) => setIsPublished(e.target.checked)}
                    />
                </label>
            )}

            {/* Video Settings */}
            {mode === 'video' && (
                <div className='w-full max-w-2xl mx-auto mb-3 p-4 rounded-2xl border border-primary/30 dark:border-[#80609F]/40 bg-primary/10 dark:bg-[#583C79]/20'>

                    <div className='flex items-center justify-between mb-3'>
                        <p className='font-medium text-sm'>Video Settings</p>

                        <span className='text-xs font-semibold text-purple-600 dark:text-purple-300'>
                            10 Credits / Video
                        </span>
                    </div>

                    <div className='grid grid-cols-2 gap-3'>

                        <div>
                            <label className='block text-xs mb-2 text-gray-600 dark:text-gray-300'>
                                Language
                            </label>

                            <select
                                value={videoLanguage}
                                onChange={(e) => setVideoLanguage(e.target.value)}
                                disabled={loading}
                                className='w-full p-2 rounded-lg bg-white dark:bg-[#30213F] text-sm outline-none'
                            >
                                <option value="en-US">English</option>
                                <option value="hi-IN">Hindi</option>
                                <option value="bn-IN">Bengali</option>
                                <option value="as-IN">Assamese</option>
                                <option value="ta-IN">Tamil</option>
                                <option value="te-IN">Telugu</option>
                                <option value="mr-IN">Marathi</option>
                                <option value="es-ES">Spanish</option>
                            </select>
                        </div>

                        <div>
                            <label className='block text-xs mb-2 text-gray-600 dark:text-gray-300'>
                                Video Duration
                            </label>

                            <select
                                value={videoDuration}
                                onChange={(e) => setVideoDuration(e.target.value)}
                                disabled={loading}
                                className='w-full p-2 rounded-lg bg-white dark:bg-[#30213F] text-sm outline-none'
                            >
                                <option value="1">1 Minute</option>
                                <option value="3">3 Minutes</option>
                                <option value="5">5 Minutes</option>
                                <option value="10">10 Minutes</option>
                            </select>
                        </div>

                    </div>

                    {/* Save Generated Video Option */}
                    <label className='flex items-center gap-2 mt-4 text-sm cursor-pointer'>
                        <input
                            type="checkbox"
                            checked={saveToLibrary}
                            onChange={(e) => setSaveToLibrary(e.target.checked)}
                            disabled={loading}
                            className='cursor-pointer accent-purple-600'
                        />

                        <span>Save Generated Video to My Videos</span>
                    </label>

                    <p className='text-xs text-gray-500 dark:text-gray-400 mt-2'>
                        Create a 2D animated educational video in your selected language.
                    </p>

                </div>
            )}

            {/* Prompt Input Area */}
            <div className='w-full max-w-2xl mx-auto'>

                {/* Image Preview */}
                {imagePreview && (
                    <div className='relative inline-block mb-3 p-2 border border-primary/30 dark:border-white/20 rounded-xl'>

                        <img
                            src={imagePreview}
                            alt="Selected image"
                            className='w-24 h-24 object-cover rounded-lg'
                        />

                        <button
                            type='button'
                            onClick={removeImage}
                            disabled={loading}
                            className='absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center cursor-pointer'
                        >
                            ×
                        </button>

                    </div>
                )}

                {/* Hidden File Input */}
                <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageChange}
                    className="hidden"
                />

                {/* Prompt Input */}
                <form
                    onSubmit={onSubmit}
                    className='rounded-2xl w-full p-3 pl-4 flex gap-4 items-end transition-colors duration-200'
                    style={{
                        backgroundColor: 'color-mix(in srgb, var(--accent-color) 14%, transparent)',
                        border: '1px solid color-mix(in srgb, var(--accent-color) 55%, transparent)'
                    }}
                >

                    {/* Upload Button */}
                    <button
                        type="button"
                        onClick={() => {
                            if (mode === 'video') {
                                toast('Image upload is not available in Video mode.')
                                return
                            }

                            if (requireAuth()) {
                                fileInputRef.current?.click()
                            }
                        }}
                        disabled={loading || mode === 'video'}
                        title="Upload Image"
                        className='w-9 h-9 flex-shrink-0 flex items-center justify-center rounded-full border border-primary/30 dark:border-white/20 text-xl cursor-pointer hover:bg-primary/20 disabled:opacity-40'
                    >
                        +
                    </button>

                    {/* Mode Selection */}
                    <select
                        onChange={(e) => {
                            if (!requireAuth()) return

                            setMode(e.target.value)

                            if (e.target.value === 'video' || e.target.value === 'text') {
                                removeImage()
                            }
                        }}
                        value={mode}
                        disabled={loading}
                        className='text-sm pl-3 pr-2 outline-none bg-transparent'
                    >
                        <option className='dark:bg-purple-900' value="text">Text</option>
                        <option className='dark:bg-purple-900' value="image">Image</option>
                        <option className='dark:bg-purple-900' value="video">Video</option>
                    </select>

                    {/* Prompt */}
                    <textarea
                        onChange={(e) => setPrompt(e.target.value)}
                        onKeyDown={handlePromptKeyDown}
                        onPaste={handlePaste}
                        value={prompt}
                        rows={1}
                        placeholder={
                            selectedImage
                                ? "Ask something about this image..."
                                : mode === 'video'
                                    ? "Enter a topic for animated video..."
                                    : "Type prompt or paste image..."
                        }
                        className='flex-1 min-w-0 w-full text-sm outline-none bg-transparent resize-none max-h-32 py-2'
                        required={!selectedImage}
                        disabled={loading}
                    />

                    {/* Send Button */}
                    <button
                        type="submit"
                        disabled={loading || (!selectedImage && !prompt.trim())}
                        className='flex-shrink-0'
                    >
                        <img
                            src={loading ? assets.stop_icon : assets.send_icon}
                            className='w-8 cursor-pointer'
                            alt="Send"
                        />
                    </button>

                </form>

                <p className='text-center text-xs text-gray-500 dark:text-gray-400 mt-2'>
                    {enterToSend
                        ? 'Press Enter to send • Shift + Enter for a new line'
                        : 'Press Enter to add a new line • Click Send to submit'}
                </p>

            </div>

        </div>
    )
}

export default ChatBox