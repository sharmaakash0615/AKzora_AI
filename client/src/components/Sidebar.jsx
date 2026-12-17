import React, { useState } from 'react'
import { useClerk } from '@clerk/react'
import { useAppContext } from '../context/AppContext'
import { assets } from '../assets/assets'
import moment from 'moment'
import toast from 'react-hot-toast'

const Sidebar = ({ isMenuOpen, setIsMenuOpen }) => {

    const {
        chats,
        setSelectedChat,
        theme,
        setTheme,
        user,
        navigate,
        createNewChat,
        axios,
        setChats,
        fetchUsersChats,
        getAuthHeaders,
        unlockChat
    } = useAppContext()

    const { openSignIn, signOut } = useClerk()

    const [search, setSearch] = useState('')
    const [showSearch, setShowSearch] = useState(false)
    const [activeMenu, setActiveMenu] = useState(null)
    const [showProfileMenu, setShowProfileMenu] = useState(false)

    const [showPinned, setShowPinned] = useState(true)
    const [showRecents, setShowRecents] = useState(true)
    const [showLocked, setShowLocked] = useState(true)

    const [pinModal, setPinModal] = useState(null)
    const [pin, setPin] = useState('')
    const [confirmPin, setConfirmPin] = useState('')
    const [pinLoading, setPinLoading] = useState(false)

    const closeSidebar = () => setIsMenuOpen(false)

    const navigateTo = (path) => {
        navigate(path)
        setShowProfileMenu(false)
        closeSidebar()
    }

    const closePinModal = () => {
        setPinModal(null)
        setPin('')
        setConfirmPin('')
        setPinLoading(false)
    }

    // Authentication
    const handleAuth = async () => {
        if (!user) {
            openSignIn({})
            return
        }

        try {
            await signOut()
            navigate('/')
            closeSidebar()
            setShowProfileMenu(false)
            toast.success('Logged out successfully')
        } catch (error) {
            toast.error(error.message || 'Logout failed')
        }
    }

    // Open normal or locked chat
    const openChat = (chat) => {
        if (chat.isLocked) {
            setPinModal({ type: 'unlock', chat })
            setPin('')
            return
        }

        navigate('/')
        setSelectedChat(chat)
        setActiveMenu(null)
        closeSidebar()
    }

    // Refresh chats
    const refreshChats = async () => {
        await fetchUsersChats()
        setActiveMenu(null)
    }

    // Lock an existing chat
    const lockChat = async (chat) => {
        const confirmed = window.confirm(
            'Do you want to move this chat to Locked Chats?'
        )

        if (!confirmed) return

        setPinModal({ type: 'lock', chat })
        setPin('')
        setConfirmPin('')
        setActiveMenu(null)
    }

    // Create a new locked chat
    const createLockedChat = () => {
        setPinModal({ type: 'new-lock' })
        setPin('')
        setConfirmPin('')
    }

    // Verify existing PIN
    const verifyExistingPin = async (headers) => {
        const { data } = await axios.post(
            '/api/user/verify-chat-pin',
            { pin },
            { headers }
        )

        return Boolean(data.success)
    }

    // Setup PIN if it does not exist, otherwise verify existing PIN
    const setupOrVerifyPin = async (headers) => {

        if (!/^\d{6}$/.test(pin)) {
            toast.error('PIN must contain exactly 6 digits')
            return false
        }

        if (user?.hasChatPin === true) {
            return await verifyExistingPin(headers)
        }

        if (pin !== confirmPin) {
            toast.error('PIN and Confirm PIN do not match')
            return false
        }

        const { data } = await axios.post(
            '/api/user/setup-chat-pin',
            { pin, confirmPin },
            { headers }
        )

        if (data.success) {
            toast.success('Chat PIN created successfully')
            return true
        }

        const message = (data.message || '').toLowerCase()

        if (
            message.includes('already') ||
            message.includes('exist') ||
            user?.hasChatPin === true
        ) {
            return await verifyExistingPin(headers)
        }

        toast.error(data.message || 'PIN setup failed')
        return false
    }

    // Submit PIN
    const submitPin = async (e) => {
        e.preventDefault()

        if (!/^\d{6}$/.test(pin)) {
            toast.error('PIN must contain exactly 6 digits')
            return
        }

        setPinLoading(true)

        try {
            const headers = await getAuthHeaders()

            if (pinModal.type === 'unlock') {

                const result = await unlockChat(
                    pinModal.chat._id,
                    pin
                )

                if (!result?.success) {
                    setPinLoading(false)
                    return
                }

                navigate('/')
                setActiveMenu(null)
                closeSidebar()
                closePinModal()
                return
            }

            const pinVerified = await setupOrVerifyPin(headers)

            if (!pinVerified) {
                setPinLoading(false)
                return
            }

            if (pinModal.type === 'lock') {

                const { data } = await axios.patch(
                    '/api/chat/lock',
                    { chatId: pinModal.chat._id },
                    { headers }
                )

                if (!data.success) {
                    toast.error(data.message || 'Unable to lock chat')
                    setPinLoading(false)
                    return
                }

                setSelectedChat(null)
                await refreshChats()

                toast.success('Chat locked successfully')
                closePinModal()
                return
            }

            if (pinModal.type === 'new-lock') {

                const newChat = await createNewChat()

                const chatId = newChat?._id || newChat?.chatId

                if (!chatId) {
                    toast.error('Chat was not created. Please try again.')
                    setPinLoading(false)
                    return
                }

                const { data } = await axios.patch(
                    '/api/chat/lock',
                    { chatId },
                    { headers }
                )

                if (!data.success) {
                    toast.error(data.message || 'Unable to lock new chat')
                    setPinLoading(false)
                    return
                }

                setSelectedChat(null)
                await refreshChats()

                toast.success('New locked chat created successfully')

                closePinModal()
                closeSidebar()
            }

        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                error.message ||
                'Something went wrong'
            )
        } finally {
            setPinLoading(false)
        }
    }

    // Rename chat
    const renameChat = async (chat) => {
        const newName = window.prompt(
            'Enter new chat name:',
            chat.name
        )

        if (!newName || !newName.trim()) return

        try {
            const headers = await getAuthHeaders()

            const { data } = await axios.patch(
                '/api/chat/rename',
                {
                    chatId: chat._id,
                    name: newName.trim()
                },
                { headers }
            )

            if (data.success) {
                await refreshChats()
                toast.success('Chat renamed successfully')
            } else {
                toast.error(data.message)
            }

        } catch (error) {
            toast.error(
                error.response?.data?.message || error.message
            )
        }
    }

    // Pin / Unpin chat
    const togglePin = async (chat) => {
        try {
            const headers = await getAuthHeaders()

            const { data } = await axios.patch(
                '/api/chat/pin',
                {
                    chatId: chat._id,
                    isPinned: !chat.isPinned
                },
                { headers }
            )

            if (data.success) {
                await refreshChats()

                toast.success(
                    chat.isPinned ? 'Chat unpinned' : 'Chat pinned'
                )
            } else {
                toast.error(data.message)
            }

        } catch (error) {
            toast.error(
                error.response?.data?.message || error.message
            )
        }
    }

    // Delete chat
    const deleteChat = async (chat) => {
        const confirmed = window.confirm(
            'Are you sure you want to delete this chat permanently?'
        )

        if (!confirmed) return

        try {
            const headers = await getAuthHeaders()

            const { data } = await axios.post(
                '/api/chat/delete',
                { chatId: chat._id },
                { headers }
            )

            if (data.success) {
                setChats(prev =>
                    prev.filter(item => item._id !== chat._id)
                )

                await fetchUsersChats()
                setActiveMenu(null)

                toast.success('Chat deleted successfully')
            } else {
                toast.error(data.message)
            }

        } catch (error) {
            toast.error(
                error.response?.data?.message || error.message
            )
        }
    }

    // Share chat
    const shareChat = async (chat) => {
        try {
            const messages = (chat.messages || [])
                .map(message =>
                    `${message.role.toUpperCase()}: ${message.content}`
                )
                .join('\n\n')

            const shareText = `${chat.name}\n\n${messages}`

            if (navigator.share) {
                await navigator.share({
                    title: chat.name,
                    text: shareText
                })
            } else if (navigator.clipboard) {
                await navigator.clipboard.writeText(shareText)
                toast.success('Chat copied to clipboard')
            } else {
                toast.error('Sharing is not supported by this browser')
            }

            setActiveMenu(null)

        } catch (error) {
            if (error.name !== 'AbortError') {
                toast.error('Unable to share chat')
            }
        }
    }

    // Chat menu
    const ChatMenu = ({ chat }) => (
        <div className="absolute right-0 top-8 z-50 w-44 p-1.5 rounded-xl
            bg-white dark:bg-[#242124] border border-gray-200
            dark:border-white/10 shadow-xl">

            <button
                onClick={() => renameChat(chat)}
                className="w-full text-left px-3 py-2 rounded-lg
                hover:bg-gray-100 dark:hover:bg-white/10 text-sm"
            >
                ✎ Rename
            </button>

            <button
                onClick={() => togglePin(chat)}
                className="w-full text-left px-3 py-2 rounded-lg
                hover:bg-gray-100 dark:hover:bg-white/10 text-sm"
            >
                {chat.isPinned ? '⌁ Unpin' : '📌 Pin'}
            </button>

            <button
                onClick={() => lockChat(chat)}
                className="w-full text-left px-3 py-2 rounded-lg
                hover:bg-gray-100 dark:hover:bg-white/10 text-sm"
            >
                🔒 Lock
            </button>

            <button
                onClick={() => shareChat(chat)}
                className="w-full text-left px-3 py-2 rounded-lg
                hover:bg-gray-100 dark:hover:bg-white/10 text-sm"
            >
                ↗ Share
            </button>

            <div className="my-1 border-t border-gray-200 dark:border-white/10" />

            <button
                onClick={() => deleteChat(chat)}
                className="w-full text-left px-3 py-2 rounded-lg
                hover:bg-red-50 dark:hover:bg-red-500/10
                text-sm text-red-500"
            >
                🗑 Delete
            </button>
        </div>
    )

    // Individual chat item
    const ChatItem = ({ chat }) => (
        <div
            onClick={() => openChat(chat)}
            className="relative flex items-center justify-between gap-2
            px-3 py-2 rounded-lg cursor-pointer group
            hover:bg-gray-100 dark:hover:bg-white/10"
        >
            <div className="min-w-0 flex-1">
                <p className="truncate text-sm">
                    {chat.name || 'New Chat'}
                </p>

                <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                    {moment(chat.updatedAt).fromNow()}
                </p>
            </div>

            <button
                onClick={(e) => {
                    e.stopPropagation()
                    setActiveMenu(
                        activeMenu === chat._id ? null : chat._id
                    )
                }}
                className="opacity-0 group-hover:opacity-100
                max-md:opacity-100 px-2 text-lg"
                aria-label="Chat options"
            >
                ⋯
            </button>

            {activeMenu === chat._id && (
                <div onClick={e => e.stopPropagation()}>
                    <ChatMenu chat={chat} />
                </div>
            )}
        </div>
    )

    // Search filter
    const filteredChats = chats.filter(chat => {
        const messageText = (chat.messages || [])
            .map(message => message.content || '')
            .join(' ')

        return (
            chat.name?.toLowerCase().includes(search.toLowerCase()) ||
            messageText.toLowerCase().includes(search.toLowerCase())
        )
    })

    const pinnedChats = filteredChats.filter(
        chat => chat.isPinned && !chat.isLocked
    )

    const recentChats = filteredChats.filter(
        chat => !chat.isPinned && !chat.isLocked
    )

    const lockedChats = filteredChats.filter(
        chat => chat.isLocked
    )

    return (
        <>
            {/* Mobile backdrop */}
            {isMenuOpen && (
                <div
                    onClick={closeSidebar}
                    className="fixed inset-0 z-40 bg-black/40 md:hidden"
                />
            )}

            <aside className={`
                fixed md:relative inset-y-0 left-0 z-50
                flex flex-col h-screen w-72 shrink-0
                p-4 md:p-5 overflow-hidden
                bg-white dark:bg-[#17151b]
                border-r border-[#80609F]/30
                backdrop-blur-3xl
                transition-transform duration-300
                ${isMenuOpen
                    ? 'translate-x-0'
                    : '-translate-x-full md:-translate-x-full'}
            `}>

                {/* Fixed Logo Header */}
                <div className="relative shrink-0 pb-4">
                    <img
                        onClick={() => navigate('/')}
                        src={theme === 'dark'
                            ? assets.logo_full
                            : assets.logo_full_dark}
                        alt="Akzora AI"
                        className="w-full max-w-48 cursor-pointer"
                    />

                    <button
                        onClick={closeSidebar}
                        className="absolute top-0 right-0 p-1 rounded-md
                        hover:bg-gray-100 dark:hover:bg-white/10"
                        aria-label="Close sidebar"
                    >
                        <img
                            src={assets.close_icon}
                            className="w-5 h-5 not-dark:invert"
                            alt=""
                        />
                    </button>
                </div>

                {/* New Chat and Search */}
                <div className="shrink-0">
                    <div className="flex items-center gap-2">

                        <button
                            onClick={() => {
                                createNewChat()
                                closeSidebar()
                            }}
                            className="flex-1 flex justify-center items-center
                            py-2.5 text-white bg-[var(--accent-color)]
                            hover:bg-[var(--accent-hover)]
                            text-sm rounded-lg cursor-pointer"
                        >
                            <span className="mr-2 text-xl">+</span>
                            New Chat
                        </button>

                        <button
                            onClick={() => {
                                setShowSearch(prev => !prev)
                                setSearch('')
                            }}
                            className={`w-10 h-10 shrink-0 flex items-center
                            justify-center rounded-lg border
                            border-gray-300 dark:border-white/15
                            hover:bg-gray-100 dark:hover:bg-white/10
                            ${showSearch ? 'ring-1 ring-[var(--accent-color)]' : ''}`}
                            style={showSearch ? {
                                backgroundColor: 'color-mix(in srgb, var(--accent-color) 14%, transparent)'
                            } : undefined}
                            aria-label="Search chats"
                            title="Search chats"
                        >
                            <img
                                src={assets.search_icon}
                                className="w-4 h-4 not-dark:invert"
                                alt=""
                            />
                        </button>
                    </div>

                    {showSearch && (
                        <div className="mt-3 flex items-center gap-2
                        px-3 py-2.5 rounded-lg border
                        border-gray-300 dark:border-white/20">
                            <input
                                autoFocus
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                placeholder="Search chats"
                                className="w-full text-sm bg-transparent outline-none"
                            />

                            <button
                                onClick={() => {
                                    setSearch('')
                                    setShowSearch(false)
                                }}
                                className="text-gray-500 hover:text-red-500"
                                aria-label="Close search"
                            >
                                ×
                            </button>
                        </div>
                    )}
                </div>

                {/* One Central Scroll Area */}
                <div className="flex-1 min-h-0 overflow-y-auto
                overscroll-contain mt-5 text-sm space-y-5 pr-1">

                    {/* Pinned */}
                    <section>
                        <button
                            onClick={() => setShowPinned(!showPinned)}
                            className="flex items-center gap-2 w-full text-left
                            text-gray-500 dark:text-gray-400 font-medium"
                        >
                            <span>📌</span>
                            Pinned
                            <span className="ml-auto">
                                {showPinned ? '⌄' : '›'}
                            </span>
                        </button>

                        {showPinned && (
                            <div className="mt-2 space-y-1">
                                {pinnedChats.length > 0 ? (
                                    pinnedChats.map(chat => (
                                        <ChatItem key={chat._id} chat={chat} />
                                    ))
                                ) : (
                                    <p className="text-xs text-gray-400 px-3 py-2">
                                        No pinned chats
                                    </p>
                                )}
                            </div>
                        )}
                    </section>

                    {/* Recent Chats */}
                    <section>
                        <button
                            onClick={() => setShowRecents(!showRecents)}
                            className="flex items-center gap-2 w-full text-left
                            text-gray-500 dark:text-gray-400 font-medium"
                        >
                            <span>◷</span>
                            Recents
                            <span className="ml-auto">
                                {showRecents ? '⌄' : '›'}
                            </span>
                        </button>

                        {showRecents && (
                            <div className="mt-2 space-y-1">
                                {recentChats.length > 0 ? (
                                    recentChats.map(chat => (
                                        <ChatItem key={chat._id} chat={chat} />
                                    ))
                                ) : (
                                    <p className="text-xs text-gray-400 px-3 py-2">
                                        No recent chats
                                    </p>
                                )}
                            </div>
                        )}
                    </section>

                    {/* Locked Chats */}
                    <section>
                        <button
                            onClick={() => setShowLocked(!showLocked)}
                            className="flex items-center gap-2 w-full text-left
                            text-gray-500 dark:text-gray-400 font-medium"
                        >
                            <span>🔒</span>
                            Locked Chats
                            <span className="ml-auto">
                                {showLocked ? '⌄' : '›'}
                            </span>
                        </button>

                        {showLocked && (
                            <div className="mt-2 space-y-1">

                                <button
                                    onClick={createLockedChat}
                                    className="w-full text-left px-3 py-2 rounded-lg
                                    hover:bg-gray-100 dark:hover:bg-white/10"
                                >
                                    + New locked chat
                                </button>

                                {lockedChats.map(chat => (
                                    <div
                                        key={chat._id}
                                        onClick={() => openChat(chat)}
                                        className="flex items-center gap-2 px-3 py-2
                                        rounded-lg cursor-pointer
                                        hover:bg-gray-100 dark:hover:bg-white/10"
                                    >
                                        <span>🔒</span>
                                        <span className="truncate flex-1">
                                            {chat.name}
                                        </span>
                                    </div>
                                ))}

                                {lockedChats.length === 0 && (
                                    <p className="text-xs text-gray-400 px-3 py-2">
                                        No locked chats
                                    </p>
                                )}
                            </div>
                        )}
                    </section>
                </div>

                {/* Fixed Bottom Area */}
                <div className="shrink-0 pt-3 border-t
                border-gray-200 dark:border-white/10">

                    {/* My Images */}
                    <button
                        onClick={() => navigateTo('/community')}
                        className="flex items-center gap-3 w-full px-3 py-2.5
                        rounded-lg text-sm
                        hover:bg-gray-100 dark:hover:bg-white/10"
                    >
                        <img
                            src={assets.gallery_icon}
                            className="w-4 h-4 not-dark:invert"
                            alt=""
                        />
                        My Images
                    </button>

                    {/* My Videos */}
                    <button
                        onClick={() => navigateTo('/my-videos')}
                        className="flex items-center gap-3 w-full px-3 py-2.5
                        rounded-lg text-sm
                        hover:bg-gray-100 dark:hover:bg-white/10"
                    >
                        <span>▶</span>
                        My Videos
                    </button>

                    {/* Profile Menu */}
                    <div className="relative mt-2">

                        {showProfileMenu && (
                            <div className="absolute bottom-full left-0
                            right-0 mb-2 z-[60] p-2 rounded-xl
                            bg-white dark:bg-[#242124]
                            border border-gray-200 dark:border-white/10
                            shadow-2xl">

                                {/* Credits */}
                                <button
                                    onClick={() => navigateTo('/credits')}
                                    className="flex items-center gap-3 w-full
                                    px-3 py-2.5 rounded-lg text-sm
                                    hover:bg-gray-100 dark:hover:bg-white/10"
                                >
                                    <img
                                        src={assets.diamond_icon}
                                        className="w-4 h-4 dark:invert"
                                        alt=""
                                    />
                                    Credits & Subscription
                                </button>

                                {/* My Profile */}
                                <button
                                    onClick={() => navigateTo('/profile')}
                                    className="flex items-center gap-3 w-full
                                    px-3 py-2.5 rounded-lg text-sm
                                    hover:bg-gray-100 dark:hover:bg-white/10"
                                >
                                    <span>👤</span>
                                    My Profile
                                </button>

                                {/* Settings */}
                                <button
                                    onClick={() => navigateTo('/settings')}
                                    className="flex items-center gap-3 w-full
                                    px-3 py-2.5 rounded-lg text-sm
                                    hover:bg-gray-100 dark:hover:bg-white/10"
                                >
                                    <span>⚙️</span>
                                    Settings
                                </button>

                                {/* Help and Support */}
                                <button
                                    onClick={() => navigateTo('/support')}
                                    className="flex items-center gap-3 w-full
                                    px-3 py-2.5 rounded-lg text-sm
                                    hover:bg-gray-100 dark:hover:bg-white/10"
                                >
                                    <span>❔</span>
                                    Help & Support
                                </button>

                                {/* Dark Mode */}
                                <div className="flex items-center justify-between
                                px-3 py-2.5 rounded-lg">
                                    <div className="flex items-center gap-3 text-sm">
                                        <img
                                            src={assets.theme_icon}
                                            className="w-4 h-4 not-dark:invert"
                                            alt=""
                                        />
                                        Dark Mode
                                    </div>

                                    <label className="relative inline-flex cursor-pointer">
                                        <input
                                            type="checkbox"
                                            className="sr-only peer"
                                            checked={theme === 'dark'}
                                            onChange={() =>
                                                setTheme(theme === 'dark' ? 'light' : 'dark')
                                            }
                                        />

                                        <div className="w-9 h-5 bg-gray-400
                                        rounded-full peer-checked:bg-[var(--accent-color)]
                                        transition-all" />

                                        <span className="absolute left-1 top-1
                                        w-3 h-3 bg-white rounded-full
                                        transition-transform peer-checked:translate-x-4" />
                                    </label>
                                </div>

                                <div className="my-1 border-t
                                border-gray-200 dark:border-white/10" />

                                {/* Sign In / Sign Out */}
                                <button
                                    onClick={handleAuth}
                                    className="flex items-center gap-3 w-full
                                    px-3 py-2.5 rounded-lg text-sm
                                    hover:bg-red-50 dark:hover:bg-red-500/10
                                    text-red-500"
                                >
                                    <img
                                        src={user ? assets.logout_icon : assets.user_icon}
                                        className="w-4 h-4 not-dark:invert"
                                        alt=""
                                    />
                                    {user ? 'Sign Out' : 'Sign In / Sign Up'}
                                </button>
                            </div>
                        )}

                        {/* Profile Button */}
                        <button
                            onClick={() => setShowProfileMenu(prev => !prev)}
                            className="flex items-center gap-3 w-full p-2
                            rounded-xl border border-gray-200
                            dark:border-white/10
                            hover:bg-gray-100 dark:hover:bg-white/10"
                        >
                            {user?.imageUrl || user?.image ? (
                                <img
                                    src={user.imageUrl || user.image}
                                    alt="Profile"
                                    className="w-9 h-9 rounded-full object-cover"
                                />
                            ) : (
                                <div className="w-9 h-9 rounded-full
                                bg-[var(--accent-color)]
                                flex items-center justify-center
                                text-white font-semibold">
                                    {user?.name?.charAt(0)?.toUpperCase() || 'A'}
                                </div>
                            )}

                            <div className="flex-1 min-w-0 text-left">
                                <p className="text-sm font-medium truncate">
                                    {user?.name || 'Guest User'}
                                </p>
                                <p className="text-[11px] text-gray-500 truncate">
                                    {user?.email || 'Account menu'}
                                </p>
                            </div>

                            <span className="text-gray-500">
                                {showProfileMenu ? '⌄' : '⌃'}
                            </span>
                        </button>
                    </div>
                </div>
            </aside>

            {/* PIN Modal */}
            {pinModal && (
                <div className="fixed inset-0 z-[100] flex items-center
                justify-center bg-black/60 backdrop-blur-sm p-4">

                    <form
                        onSubmit={submitPin}
                        className="w-full max-w-sm rounded-2xl p-6
                        bg-white dark:bg-[#242124] shadow-2xl
                        border border-gray-200 dark:border-white/10"
                    >
                        <div className="flex items-center justify-between mb-5">
                            <h2 className="text-lg font-semibold">
                                {pinModal.type === 'unlock'
                                    ? 'Unlock Chat'
                                    : pinModal.type === 'lock'
                                        ? 'Secure Chat'
                                        : 'Create Locked Chat'}
                            </h2>

                            <button
                                type="button"
                                onClick={closePinModal}
                                className="text-xl text-gray-500 hover:text-red-500"
                            >
                                ×
                            </button>
                        </div>

                        <p className="text-sm text-gray-500 dark:text-gray-400 mb-5">
                            {pinModal.type === 'unlock'
                                ? `Enter your 6-digit PIN to unlock "${pinModal.chat.name}".`
                                : user?.hasChatPin
                                    ? 'Enter your existing 6-digit chat PIN.'
                                    : 'Create a 6-digit PIN to secure your chats.'}
                        </p>

                        <label className="block text-sm mb-2">
                            {pinModal.type === 'unlock' || user?.hasChatPin
                                ? 'Enter PIN'
                                : 'Create 6-digit PIN'}
                        </label>

                        <input
                            type="password"
                            inputMode="numeric"
                            autoComplete="off"
                            maxLength={6}
                            pattern="[0-9]{6}"
                            required
                            value={pin}
                            onChange={e =>
                                setPin(e.target.value.replace(/\D/g, '').slice(0, 6))
                            }
                            placeholder="••••••"
                            className="w-full p-3 rounded-lg border
                            border-gray-300 dark:border-white/20
                            bg-transparent outline-none text-center
                            tracking-[0.6em] text-xl"
                        />

                        {pinModal.type !== 'unlock' && !user?.hasChatPin && (
                            <>
                                <label className="block text-sm mt-4 mb-2">
                                    Confirm PIN
                                </label>

                                <input
                                    type="password"
                                    inputMode="numeric"
                                    autoComplete="off"
                                    maxLength={6}
                                    pattern="[0-9]{6}"
                                    required
                                    value={confirmPin}
                                    onChange={e =>
                                        setConfirmPin(
                                            e.target.value.replace(/\D/g, '').slice(0, 6)
                                        )
                                    }
                                    placeholder="••••••"
                                    className="w-full p-3 rounded-lg border
                                    border-gray-300 dark:border-white/20
                                    bg-transparent outline-none text-center
                                    tracking-[0.6em] text-xl"
                                />
                            </>
                        )}

                        <button
                            type="submit"
                            disabled={pinLoading}
                            className="w-full mt-6 py-3 rounded-lg text-white
                            bg-[var(--accent-color)] hover:bg-[var(--accent-hover)]
                            disabled:opacity-50"
                        >
                            {pinLoading
                                ? 'Please wait...'
                                : pinModal.type === 'unlock'
                                    ? 'Unlock Chat'
                                    : pinModal.type === 'lock'
                                        ? 'Lock Chat'
                                        : 'Create Locked Chat'}
                        </button>
                    </form>
                </div>
            )}
        </>
    )
}

export default Sidebar

