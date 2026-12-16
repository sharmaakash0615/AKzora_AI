
import React, { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAppContext } from '../context/AppContext'
import toast from 'react-hot-toast'

const settingsSections = [
    { id: 'account', label: 'Account', icon: '👤' },
    { id: 'appearance', label: 'Appearance', icon: '🎨' },
    { id: 'chat', label: 'Chat Preferences', icon: '💬' },
    { id: 'privacy', label: 'Privacy & Security', icon: '🔒' },
    { id: 'notifications', label: 'Notifications', icon: '🔔' },
]

const themeOptions = [
    { id: 'light', label: 'Light', icon: '☀️' },
    { id: 'dark', label: 'Dark', icon: '🌙' },
    { id: 'system', label: 'System', icon: '💻' },
]

const chatPreferenceOptions = [
    {
        id: 'enterToSend',
        label: 'Enter to Send',
        description: 'Press Enter to send your message. Use Shift + Enter for a new line.'
    },
    {
        id: 'autoScroll',
        label: 'Auto Scroll',
        description: 'Automatically scroll to the latest message in your conversation.'
    },
    {
        id: 'soundNotifications',
        label: 'Sound Notifications',
        description: 'Play a sound when Akzora AI completes a response.'
    }
]

const Settings = () => {
    const [activeSection, setActiveSection] = useState('account')

    // PIN states
    const [currentPin, setCurrentPin] = useState('')
    const [newPin, setNewPin] = useState('')
    const [confirmNewPin, setConfirmNewPin] = useState('')
    const [changingPin, setChangingPin] = useState(false)

    // PIN visibility states
    const [showCurrentPin, setShowCurrentPin] = useState(false)
    const [showNewPin, setShowNewPin] = useState(false)
    const [showConfirmPin, setShowConfirmPin] = useState(false)

    // Active Sessions states
    const [sessions, setSessions] = useState([])
    const [loadingSessions, setLoadingSessions] = useState(false)
    const [revokingSession, setRevokingSession] = useState('')
    const [revokingOthers, setRevokingOthers] = useState(false)

    // Login Activity states
    const [loginActivities, setLoginActivities] = useState([])
    const [loadingActivity, setLoadingActivity] = useState(false)

    const navigate = useNavigate()

    const {
        theme,
        setTheme,
        user,
        axios,
        getAuthHeaders,
        chatPreferences,
        setChatPreferences
    } = useAppContext()

    // Update Chat Preferences
    const updateChatPreference = (key, value) => {
        setChatPreferences(prev => ({
            ...prev,
            [key]: value
        }))

        toast.success('Preference updated')
    }

    // Fetch Active Sessions
    const fetchActiveSessions = useCallback(async () => {
        try {
            setLoadingSessions(true)

            const headers = await getAuthHeaders()

            if (!headers.Authorization) {
                throw new Error('Please sign in to continue.')
            }

            const { data } = await axios.get('/api/session', { headers })

            if (data.success) {
                setSessions(data.sessions || [])
            } else {
                toast.error(data.message || 'Unable to fetch active sessions')
            }

        } catch (error) {
            console.error('Fetch Sessions Error:', error)
            toast.error(
                error.response?.data?.message ||
                error.message ||
                'Unable to fetch active sessions'
            )
        } finally {
            setLoadingSessions(false)
        }
    }, [axios, getAuthHeaders])

    // Fetch Login Activity
    const fetchLoginActivity = useCallback(async () => {
        try {
            setLoadingActivity(true)

            const headers = await getAuthHeaders()

            if (!headers.Authorization) {
                throw new Error('Please sign in to continue.')
            }

            const { data } = await axios.get('/api/login-activity', { headers })

            if (data.success) {
                setLoginActivities(data.activities || [])
            } else {
                toast.error(data.message || 'Unable to fetch login activity')
            }

        } catch (error) {
            console.error('Login Activity Error:', error)
            toast.error(
                error.response?.data?.message ||
                error.message ||
                'Unable to fetch login activity'
            )
        } finally {
            setLoadingActivity(false)
        }
    }, [axios, getAuthHeaders])

    // Load security information when Privacy section opens
    useEffect(() => {
        if (activeSection === 'privacy') {
            fetchActiveSessions()
            fetchLoginActivity()
        }
    }, [activeSection, fetchActiveSessions, fetchLoginActivity])

    // Revoke One Session
    const handleRevokeSession = async (sessionId) => {
        if (!window.confirm('Are you sure you want to sign out this device?')) {
            return
        }

        try {
            setRevokingSession(sessionId)

            const headers = await getAuthHeaders()

            const { data } = await axios.delete(
                `/api/session/${sessionId}`,
                { headers }
            )

            if (data.success) {
                toast.success(data.message || 'Session revoked successfully')
                await fetchActiveSessions()
            } else {
                toast.error(data.message || 'Unable to revoke session')
            }

        } catch (error) {
            console.error('Revoke Session Error:', error)
            toast.error(
                error.response?.data?.message ||
                'Unable to revoke session'
            )
        } finally {
            setRevokingSession('')
        }
    }

    // Revoke All Other Sessions
    const handleRevokeOtherSessions = async () => {
        if (!window.confirm('Sign out from all other devices? Your current session will remain active.')) {
            return
        }

        try {
            setRevokingOthers(true)

            const headers = await getAuthHeaders()

            const { data } = await axios.delete(
                '/api/session/revoke-others',
                { headers }
            )

            if (data.success) {
                toast.success(data.message || 'Other sessions revoked successfully')
                await fetchActiveSessions()
            } else {
                toast.error(data.message || 'Unable to revoke other sessions')
            }

        } catch (error) {
            console.error('Revoke Other Sessions Error:', error)
            toast.error(
                error.response?.data?.message ||
                'Unable to revoke other sessions'
            )
        } finally {
            setRevokingOthers(false)
        }
    }

    // Change Chat PIN
    const handleChangePin = async (e) => {
        e.preventDefault()

        if (!/^\d{6}$/.test(currentPin)) {
            return toast.error('Enter a valid current 6-digit PIN')
        }

        if (!/^\d{6}$/.test(newPin)) {
            return toast.error('New PIN must contain exactly 6 digits')
        }

        if (newPin !== confirmNewPin) {
            return toast.error('New PINs do not match')
        }

        if (currentPin === newPin) {
            return toast.error('New PIN must be different from current PIN')
        }

        try {
            setChangingPin(true)

            const headers = await getAuthHeaders()

            if (!headers.Authorization) {
                throw new Error('Please sign in to continue.')
            }

            const { data } = await axios.patch(
                '/api/user/change-chat-pin',
                {
                    currentPin,
                    newPin,
                    confirmNewPin
                },
                { headers }
            )

            if (data.success) {
                toast.success(data.message || 'Chat PIN changed successfully')

                setCurrentPin('')
                setNewPin('')
                setConfirmNewPin('')
            } else {
                toast.error(data.message || 'Unable to change PIN')
            }

        } catch (error) {
            console.error('Change PIN Error:', error)

            toast.error(
                error.response?.data?.message ||
                error.message ||
                'Something went wrong'
            )
        } finally {
            setChangingPin(false)
        }
    }

    // Reusable PIN input
    const renderPinInput = ({
        label,
        value,
        onChange,
        visible,
        setVisible,
        placeholder,
        autoComplete
    }) => (
        <div>
            <label className="block text-sm font-medium mb-2">
                {label}
            </label>

            <div className="relative">
                <input
                    type={visible ? 'text' : 'password'}
                    inputMode="numeric"
                    maxLength={6}
                    value={value}
                    onChange={(e) =>
                        onChange(e.target.value.replace(/\D/g, ''))
                    }
                    placeholder={placeholder}
                    autoComplete={autoComplete}
                    className="w-full px-4 py-3 pr-16 rounded-lg border dark:border-gray-600 bg-transparent outline-none focus:border-violet-500"
                    required
                />

                <button
                    type="button"
                    onClick={() => setVisible(!visible)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-violet-600"
                >
                    {visible ? 'Hide' : 'Show'}
                </button>
            </div>
        </div>
    )

    // Reusable Preference Toggle
    const renderPreferenceToggle = (option) => {
        const enabled = Boolean(chatPreferences?.[option.id])

        return (
            <div
                key={option.id}
                className="flex items-center justify-between gap-4 py-4 border-b last:border-b-0 dark:border-gray-700"
            >
                <div className="flex-1">
                    <h4 className="font-medium text-sm">
                        {option.label}
                    </h4>

                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                        {option.description}
                    </p>
                </div>

                <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    aria-label={option.label}
                    onClick={() =>
                        updateChatPreference(option.id, !enabled)
                    }
                    className={`relative w-12 h-6 rounded-full transition-colors shrink-0 ${
                        enabled
                            ? 'bg-violet-600'
                            : 'bg-gray-300 dark:bg-gray-600'
                    }`}
                >
                    <span
                        className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                            enabled ? 'translate-x-6' : 'translate-x-0'
                        }`}
                    />
                </button>
            </div>
        )
    }

    // Format date and time
    const formatDate = (date) => {
        if (!date) return 'Not available'

        const parsedDate = new Date(date)

        if (Number.isNaN(parsedDate.getTime())) {
            return 'Not available'
        }

        return parsedDate.toLocaleString()
    }

    // Privacy & Security content
    const renderPrivacyContent = () => (
        <>
            <h2 className="text-xl font-semibold mb-2">
                Privacy & Security
            </h2>

            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                Manage your account security and privacy.
            </p>

            {/* Locked Chat PIN */}
            <div className="p-5 rounded-xl border dark:border-gray-700 mb-6">
                <div className="flex flex-wrap justify-between gap-3 items-center mb-5">
                    <div>
                        <h3 className="font-medium">
                            Locked Chat PIN
                        </h3>

                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                            Change the PIN used to unlock your private chats.
                        </p>
                    </div>

                    <span className={`text-xs px-3 py-1 rounded-full ${
                        user?.hasChatPin
                            ? 'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-300'
                            : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-500/20 dark:text-yellow-300'
                    }`}>
                        {user?.hasChatPin
                            ? 'PIN Configured'
                            : 'PIN Not Configured'}
                    </span>
                </div>

                {user?.hasChatPin ? (
                    <form
                        onSubmit={handleChangePin}
                        className="space-y-5"
                    >
                        {renderPinInput({
                            label: 'Current PIN',
                            value: currentPin,
                            onChange: setCurrentPin,
                            visible: showCurrentPin,
                            setVisible: setShowCurrentPin,
                            placeholder: 'Enter current 6-digit PIN',
                            autoComplete: 'current-password'
                        })}

                        {renderPinInput({
                            label: 'New PIN',
                            value: newPin,
                            onChange: setNewPin,
                            visible: showNewPin,
                            setVisible: setShowNewPin,
                            placeholder: 'Enter new 6-digit PIN',
                            autoComplete: 'new-password'
                        })}

                        {renderPinInput({
                            label: 'Confirm New PIN',
                            value: confirmNewPin,
                            onChange: setConfirmNewPin,
                            visible: showConfirmPin,
                            setVisible: setShowConfirmPin,
                            placeholder: 'Confirm new 6-digit PIN',
                            autoComplete: 'new-password'
                        })}

                        <button
                            type="submit"
                            disabled={changingPin}
                            className="px-6 py-3 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed transition"
                        >
                            {changingPin ? 'Changing PIN...' : 'Change PIN'}
                        </button>
                    </form>
                ) : (
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                        Please set up your Chat PIN using the chat sidebar before changing it here.
                    </p>
                )}
            </div>

            {/* Active Sessions */}
            <div className="p-5 rounded-xl border dark:border-gray-700 mb-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <div>
                        <h3 className="font-medium">
                            Active Sessions
                        </h3>

                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                            Devices currently signed in to your account.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={fetchActiveSessions}
                        disabled={loadingSessions}
                        className="text-sm text-violet-600 hover:text-violet-700 disabled:opacity-50"
                    >
                        {loadingSessions ? 'Refreshing...' : '↻ Refresh'}
                    </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                        {sessions.length} active session(s)
                    </p>

                    <button
                        type="button"
                        onClick={handleRevokeOtherSessions}
                        disabled={revokingOthers || sessions.filter(session => !session.isCurrent).length === 0}
                        className="px-3 py-2 rounded-lg border border-red-300 text-red-600 hover:bg-red-50 dark:border-red-500/40 dark:hover:bg-red-500/10 text-xs font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {revokingOthers ? 'Signing out...' : 'Sign out all other devices'}
                    </button>
                </div>

                {loadingSessions ? (
                    <p className="text-sm text-gray-500 dark:text-gray-400 py-5 text-center">
                        Loading active sessions...
                    </p>
                ) : sessions.length === 0 ? (
                    <p className="text-sm text-gray-500 dark:text-gray-400 py-5 text-center">
                        No active sessions found.
                    </p>
                ) : (
                    <div className="space-y-3">
                        {sessions.map((session) => {
                            const sessionId = session.id || session.sessionId

                            return (
                                <div
                                    key={sessionId}
                                    className="p-4 rounded-lg border dark:border-gray-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                                >
                                    <div className="flex gap-3 min-w-0">
                                        <div className="text-2xl">
                                            💻
                                        </div>

                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <h4 className="font-medium text-sm">
                                                    {session.device || 'Unknown Device'}
                                                </h4>

                                                {session.isCurrent && (
                                                    <span className="text-xs px-2 py-1 rounded-full bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-300">
                                                        This device
                                                    </span>
                                                )}
                                            </div>

                                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                                {session.browser || 'Unknown Browser'}
                                            </p>

                                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                                IP: {session.ipAddress || 'Unavailable'}
                                            </p>

                                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                                Last active: {formatDate(session.lastActiveAt || session.lastActive || session.createdAt)}
                                            </p>
                                        </div>
                                    </div>

                                    {!session.isCurrent && (
                                        <button
                                            type="button"
                                            onClick={() => handleRevokeSession(sessionId)}
                                            disabled={revokingSession === sessionId || revokingOthers}
                                            className="px-3 py-2 rounded-lg border border-red-300 text-red-600 hover:bg-red-50 dark:border-red-500/40 dark:hover:bg-red-500/10 text-xs font-medium disabled:opacity-50"
                                        >
                                            {revokingSession === sessionId ? 'Signing out...' : 'Sign out'}
                                        </button>
                                    )}
                                </div>
                            )
                        })}
                    </div>
                )}
            </div>

            {/* Login Activity */}
            <div className="p-5 rounded-xl border dark:border-gray-700">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <div>
                        <h3 className="font-medium">
                            Login Activity
                        </h3>

                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                            Review recent sign-in activity for your account.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={fetchLoginActivity}
                        disabled={loadingActivity}
                        className="text-sm text-violet-600 hover:text-violet-700 disabled:opacity-50"
                    >
                        {loadingActivity ? 'Refreshing...' : '↻ Refresh'}
                    </button>
                </div>

                {loadingActivity ? (
                    <p className="text-sm text-gray-500 dark:text-gray-400 py-5 text-center">
                        Loading login activity...
                    </p>
                ) : loginActivities.length === 0 ? (
                    <p className="text-sm text-gray-500 dark:text-gray-400 py-5 text-center">
                        No login activity found.
                    </p>
                ) : (
                    <div className="space-y-3">
                        {loginActivities.map((activity) => (
                            <div
                                key={activity._id || activity.sessionId}
                                className="p-4 rounded-lg border dark:border-gray-700"
                            >
                                <div className="flex gap-3">
                                    <div className="text-2xl">
                                        🔐
                                    </div>

                                    <div className="flex-1 min-w-0">
                                        <h4 className="font-medium text-sm">
                                            {activity.device || 'Unknown Device'}
                                        </h4>

                                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                            Browser: {activity.browser || 'Unknown Browser'}
                                        </p>

                                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                            IP Address: {activity.ipAddress || 'Unavailable'}
                                        </p>

                                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                            Location: {activity.location || 'Unknown Location'}
                                        </p>

                                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                                            Login time: {formatDate(activity.loginAt)}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                <p className="text-xs text-gray-500 dark:text-gray-400 mt-4">
                    Login records are displayed only when the sign-in activity is received and stored successfully.
                </p>
            </div>
        </>
    )

    const renderContent = () => {
        switch (activeSection) {
            case 'account':
                return (
                    <>
                        <h2 className="text-xl font-semibold mb-2">
                            Account
                        </h2>

                        <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                            Manage your Akzora AI account information.
                        </p>

                        <div className="space-y-4">
                            <div className="p-5 rounded-xl border dark:border-gray-700">
                                <h3 className="font-medium mb-4">
                                    Personal Information
                                </h3>

                                <div className="space-y-3 text-sm">
                                    <div>
                                        <p className="text-gray-500 dark:text-gray-400">Name</p>
                                        <p className="font-medium mt-1">
                                            {user?.name || 'Not available'}
                                        </p>
                                    </div>

                                    <div>
                                        <p className="text-gray-500 dark:text-gray-400">Email Address</p>
                                        <p className="font-medium mt-1">
                                            {user?.email || 'Not available'}
                                        </p>
                                    </div>

                                    <div>
                                        <p className="text-gray-500 dark:text-gray-400">Mobile Number</p>
                                        <p className="font-medium mt-1">
                                            {user?.mobile || 'Not added'}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div className="p-5 rounded-xl border dark:border-gray-700">
                                <h3 className="font-medium">Subscription</h3>

                                <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
                                    Current Plan:{' '}
                                    <span className="font-semibold text-gray-800 dark:text-white">
                                        {user?.plan || 'Free'}
                                    </span>
                                </p>

                                <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
                                    Daily Credits: {user?.dailyCreditsRemaining ?? user?.credits ?? 0} / {user?.dailyCreditLimit ?? 20}
                                </p>

                                <button
                                    onClick={() => navigate('/credits')}
                                    className="mt-4 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-sm"
                                >
                                    Manage Subscription
                                </button>
                            </div>
                        </div>
                    </>
                )

            case 'appearance':
                return (
                    <>
                        <h2 className="text-xl font-semibold mb-2">
                            Appearance
                        </h2>

                        <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                            Customize how Akzora AI looks on your device.
                        </p>

                        <div className="p-4 rounded-xl border dark:border-gray-700">
                            <h3 className="font-medium">Theme</h3>

                            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                                Choose your preferred appearance.
                            </p>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5">
                                {themeOptions.map(option => (
                                    <button
                                        key={option.id}
                                        type="button"
                                        onClick={() => setTheme(option.id)}
                                        aria-pressed={theme === option.id}
                                        className={`border rounded-lg p-4 transition text-sm flex flex-col items-center gap-2
                                            ${theme === option.id
                                                ? 'border-violet-500 bg-violet-50 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300'
                                                : 'border-gray-200 dark:border-gray-600 hover:border-violet-400'
                                            }`}
                                    >
                                        <span className="text-2xl">{option.icon}</span>

                                        <span className="font-medium">{option.label}</span>

                                        {theme === option.id && (
                                            <span className="text-xs text-violet-600 dark:text-violet-300">
                                                Selected
                                            </span>
                                        )}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </>
                )

            case 'chat':
                return (
                    <>
                        <h2 className="text-xl font-semibold mb-2">
                            Chat Preferences
                        </h2>

                        <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                            Customize your chat experience.
                        </p>

                        <div className="p-5 rounded-xl border dark:border-gray-700">
                            <h3 className="font-medium mb-2">Chat Experience</h3>

                            <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">
                                Manage how messages are sent and displayed.
                            </p>

                            <div>
                                {chatPreferenceOptions.map(option =>
                                    renderPreferenceToggle(option)
                                )}
                            </div>

                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-4">
                                Your preferences are automatically saved on this device.
                            </p>
                        </div>
                    </>
                )

            case 'privacy':
                return renderPrivacyContent()

            case 'notifications':
                return (
                    <>
                        <h2 className="text-xl font-semibold mb-2">
                            Notifications
                        </h2>

                        <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                            Manage the notifications you receive from Akzora AI.
                        </p>

                        <div className="p-4 rounded-xl border dark:border-gray-700">
                            <h3 className="font-medium">
                                Notification Preferences
                            </h3>

                            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                                Email alerts, product updates and credit notifications will be configured here.
                            </p>
                        </div>
                    </>
                )

            default:
                return null
        }
    }

    return (
        <div className="flex-1 h-screen overflow-y-auto bg-white dark:bg-[#171717] text-gray-800 dark:text-white">
            <div className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-10">

                {/* Settings Header */}
                <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-semibold">
                            Settings
                        </h1>

                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
                            Manage your Akzora AI preferences and account settings.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={() => navigate('/')}
                        className="px-4 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-sm font-medium transition"
                    >
                        ← BACK TO CHAT
                    </button>
                </div>

                {/* Settings Layout */}
                <div className="flex flex-col md:flex-row gap-6 lg:gap-10">

                    {/* Sidebar */}
                    <aside className="w-full md:w-56 shrink-0">
                        <div className="flex md:flex-col gap-2 overflow-x-auto md:overflow-visible pb-2 md:pb-0">
                            {settingsSections.map(section => (
                                <button
                                    key={section.id}
                                    type="button"
                                    onClick={() => setActiveSection(section.id)}
                                    className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm whitespace-nowrap text-left transition
                                        ${activeSection === section.id
                                            ? 'bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300'
                                            : 'hover:bg-gray-100 dark:hover:bg-white/5'
                                        }`}
                                >
                                    <span>{section.icon}</span>
                                    {section.label}
                                </button>
                            ))}
                        </div>
                    </aside>

                    {/* Main Content */}
                    <main className="flex-1 min-w-0 max-w-3xl">
                        {renderContent()}
                    </main>

                </div>
            </div>
        </div>
    )
}

export default Settings

