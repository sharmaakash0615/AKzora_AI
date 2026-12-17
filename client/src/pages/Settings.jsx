import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAppContext } from "../context/AppContext";
import toast from "react-hot-toast";

const settingsSections = [
    { id: "account", label: "Account", icon: "👤" },
    { id: "appearance", label: "Appearance", icon: "🎨" },
    { id: "chat", label: "Chat Preferences", icon: "💬" },
    { id: "privacy", label: "Privacy & Security", icon: "🔒" },
    { id: "notifications", label: "Notifications", icon: "🔔" }
];

const themeOptions = [
    { id: "light", label: "Light", icon: "☀️" },
    { id: "dark", label: "Dark", icon: "🌙" },
    { id: "system", label: "System", icon: "💻" }
];

const accentOptions = [
    { id: "blue", label: "Blue", color: "#3b82f6" },
    { id: "purple", label: "Purple", color: "#8b5cf6" },
    { id: "green", label: "Green", color: "#22c55e" },
    { id: "orange", label: "Orange", color: "#f97316" },
    { id: "rose", label: "Rose", color: "#f43f5e" }
];

const chatPreferenceOptions = [
    {
        id: "enterToSend",
        label: "Enter to Send",
        description: "Press Enter to send. Use Shift + Enter for a new line."
    },
    {
        id: "autoScroll",
        label: "Auto Scroll",
        description: "Automatically scroll to the latest message."
    },
    {
        id: "soundNotifications",
        label: "Sound Notifications",
        description: "Play a sound when Akzora AI completes a response."
    }
];

const notificationOptions = [
    {
        id: "emailNotifications",
        label: "Email Notifications",
        description: "Receive general account notifications through email."
    },
    {
        id: "securityAlerts",
        label: "Security Alerts",
        description: "Receive alerts about important account security events."
    },
    {
        id: "productUpdates",
        label: "Product Updates",
        description: "Get information about new features and improvements."
    },
    {
        id: "promotionalEmails",
        label: "Promotional Emails",
        description: "Receive offers, announcements and promotional messages."
    },
    {
        id: "inAppNotifications",
        label: "In-App Notifications",
        description: "Receive notifications inside Akzora AI."
    }
];

const Settings = () => {
    const navigate = useNavigate();

    const {
        user,
        setUser,
        axios,
        getAuthHeaders,
        theme,
        setTheme,
        appearancePreferences,
        setAppearancePreferences,
        chatPreferences,
        updateChatPreferences,
        notificationPreferences,
        setNotificationPreferences,
        saveSettingsPreferences,
        savingSettings,
        deleteAllChats,
        exportMyData
    } = useAppContext();

    const [activeSection, setActiveSection] = useState("account");

    // Profile
    const [profileName, setProfileName] = useState("");
    const [profileMobile, setProfileMobile] = useState("");
    const [savingProfile, setSavingProfile] = useState(false);

    // Chat PIN
    const [currentPin, setCurrentPin] = useState("");
    const [newPin, setNewPin] = useState("");
    const [confirmNewPin, setConfirmNewPin] = useState("");
    const [changingPin, setChangingPin] = useState(false);
    const [showCurrentPin, setShowCurrentPin] = useState(false);
    const [showNewPin, setShowNewPin] = useState(false);
    const [showConfirmPin, setShowConfirmPin] = useState(false);

    // Active sessions
    const [sessions, setSessions] = useState([]);
    const [loadingSessions, setLoadingSessions] = useState(false);
    const [revokingSession, setRevokingSession] = useState("");
    const [revokingOthers, setRevokingOthers] = useState(false);

    // Login activity
    const [loginActivities, setLoginActivities] = useState([]);
    const [loadingActivity, setLoadingActivity] = useState(false);
    const [loadingMoreActivity, setLoadingMoreActivity] = useState(false);
    const [activityPage, setActivityPage] = useState(1);
    const [activityTotalPages, setActivityTotalPages] = useState(1);
    const [activityTotalCount, setActivityTotalCount] = useState(0);

    // Delete and export
    const [deletingChatHistory, setDeletingChatHistory] = useState(false);
    const [exportingData, setExportingData] = useState(false);

    useEffect(() => {
        setProfileName(user?.name || "");
        setProfileMobile(user?.mobile || "");
    }, [user]);

    // Save appearance preferences
    const updateAppearance = async (key, value) => {
        const previous = appearancePreferences;

        setAppearancePreferences(prev => ({
            ...prev,
            [key]: value
        }));

        const success = await saveSettingsPreferences({
            appearancePreferences: {
                [key]: value
            }
        });

        if (success) {
            toast.success("Appearance preference saved.");
        } else {
            setAppearancePreferences(previous);
        }
    };

    // Save chat preferences
    const updateChatPreference = async (key, value) => {
        const success = await updateChatPreferences({
            [key]: value
        });

        if (success) {
            toast.success("Chat preference saved.");
        }
    };

    // Save notification preferences
    const updateNotification = async (key, value) => {
        const previous = notificationPreferences;

        setNotificationPreferences(prev => ({
            ...prev,
            [key]: value
        }));

        const success = await saveSettingsPreferences({
            notificationPreferences: {
                [key]: value
            }
        });

        if (success) {
            toast.success("Notification preference saved.");
        } else {
            setNotificationPreferences(previous);
        }
    };

    // Update profile
    const handleProfileUpdate = async (e) => {
        e.preventDefault();

        if (!profileName.trim()) {
            return toast.error("Name is required.");
        }

        try {
            setSavingProfile(true);

            const headers = await getAuthHeaders();

            if (!headers.Authorization) {
                throw new Error("Please sign in to continue.");
            }

            const { data } = await axios.patch(
                "/api/user/profile",
                {
                    name: profileName.trim(),
                    mobile: profileMobile.trim()
                },
                { headers }
            );

            if (!data.success) {
                throw new Error(data.message || "Unable to update profile.");
            }

            setUser(prev => ({
                ...prev,
                ...data.user
            }));

            toast.success(data.message || "Profile updated successfully.");

        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                error.message ||
                "Unable to update profile."
            );
        } finally {
            setSavingProfile(false);
        }
    };

    // Fetch active sessions
    const fetchActiveSessions = useCallback(async () => {
        try {
            setLoadingSessions(true);

            const headers = await getAuthHeaders();

            const { data } = await axios.get("/api/session", { headers });

            if (data.success) {
                setSessions(data.sessions || []);
            } else {
                toast.error(data.message || "Unable to fetch sessions.");
            }
        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                error.message ||
                "Unable to fetch active sessions."
            );
        } finally {
            setLoadingSessions(false);
        }
    }, [axios, getAuthHeaders]);

    // Fetch login activity
    const fetchLoginActivity = useCallback(async (page = 1, append = false) => {
        try {
            if (append) {
                setLoadingMoreActivity(true);
            } else {
                setLoadingActivity(true);
            }

            const headers = await getAuthHeaders();

            const { data } = await axios.get("/api/login-activity", {
                headers,
                params: { page }
            });

            if (data.success) {
                setLoginActivities(prev =>
                    append
                        ? [...prev, ...(data.activities || [])]
                        : (data.activities || [])
                );

                setActivityPage(data.currentPage || page);
                setActivityTotalPages(data.totalPages || 1);
                setActivityTotalCount(data.totalActivities || 0);
            } else {
                toast.error(data.message || "Unable to fetch login activity.");
            }
        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                error.message ||
                "Unable to fetch login activity."
            );
        } finally {
            setLoadingActivity(false);
            setLoadingMoreActivity(false);
        }
    }, [axios, getAuthHeaders]);

    // Load privacy information when section opens
    useEffect(() => {
        if (activeSection === "privacy") {
            fetchActiveSessions();
            fetchLoginActivity(1, false);
        }
    }, [activeSection, fetchActiveSessions, fetchLoginActivity]);

    // Revoke one session
    const handleRevokeSession = async (sessionId) => {
        if (!window.confirm("Are you sure you want to sign out this device?")) {
            return;
        }

        try {
            setRevokingSession(sessionId);

            const headers = await getAuthHeaders();

            const { data } = await axios.delete(
                `/api/session/${sessionId}`,
                { headers }
            );

            if (data.success) {
                toast.success(data.message || "Session revoked successfully.");
                await fetchActiveSessions();
            } else {
                toast.error(data.message || "Unable to revoke session.");
            }
        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                "Unable to revoke session."
            );
        } finally {
            setRevokingSession("");
        }
    };

    // Revoke other sessions
    const handleRevokeOtherSessions = async () => {
        if (!window.confirm(
            "Sign out from all other devices? Your current session will remain active."
        )) {
            return;
        }

        try {
            setRevokingOthers(true);

            const headers = await getAuthHeaders();

            const { data } = await axios.delete(
                "/api/session/revoke-others",
                { headers }
            );

            if (data.success) {
                toast.success(data.message || "Other sessions revoked.");
                await fetchActiveSessions();
            } else {
                toast.error(data.message || "Unable to revoke sessions.");
            }
        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                "Unable to revoke other sessions."
            );
        } finally {
            setRevokingOthers(false);
        }
    };

    // Change Chat PIN
    const handleChangePin = async (e) => {
        e.preventDefault();

        if (!/^\d{6}$/.test(currentPin)) {
            return toast.error("Enter a valid current 6-digit PIN.");
        }

        if (!/^\d{6}$/.test(newPin)) {
            return toast.error("New PIN must contain exactly 6 digits.");
        }

        if (newPin !== confirmNewPin) {
            return toast.error("New PINs do not match.");
        }

        if (currentPin === newPin) {
            return toast.error("New PIN must be different.");
        }

        try {
            setChangingPin(true);

            const headers = await getAuthHeaders();

            const { data } = await axios.patch(
                "/api/user/change-chat-pin",
                {
                    currentPin,
                    newPin,
                    confirmNewPin
                },
                { headers }
            );

            if (!data.success) {
                throw new Error(data.message || "Unable to change PIN.");
            }

            toast.success(data.message || "Chat PIN changed successfully.");

            setCurrentPin("");
            setNewPin("");
            setConfirmNewPin("");

        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                error.message ||
                "Unable to change PIN."
            );
        } finally {
            setChangingPin(false);
        }
    };

    // Delete all chat history
    const handleDeleteChatHistory = async () => {
        const confirmed = window.confirm(
            "Permanently delete all your chat history? This action cannot be undone."
        );

        if (!confirmed) return;

        try {
            setDeletingChatHistory(true);

            const result = await deleteAllChats();

            if (result?.success) {
                toast.success("Chat history deleted successfully.");
            }
        } finally {
            setDeletingChatHistory(false);
        }
    };

    // Export data
    const handleExportData = async () => {
        try {
            setExportingData(true);
            await exportMyData();
        } finally {
            setExportingData(false);
        }
    };

    // Date formatting
    const formatDate = (date) => {
        if (!date) return "Not available";

        const parsed = new Date(date);

        return Number.isNaN(parsed.getTime())
            ? "Not available"
            : parsed.toLocaleString();
    };

    // Reusable toggle
    const renderToggle = (option, enabled, onChange) => (
        <div
            key={option.id}
            className="flex items-center justify-between gap-4 py-4 border-b last:border-b-0 dark:border-gray-700"
        >
            <div className="flex-1">
                <h4 className="font-medium text-sm">{option.label}</h4>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    {option.description}
                </p>
            </div>

            <button
                type="button"
                role="switch"
                aria-checked={Boolean(enabled)}
                aria-label={option.label}
                onClick={() => onChange(!enabled)}
                className={`relative w-12 h-6 rounded-full shrink-0 transition-colors ${
                    enabled
                        ? ""
                        : "bg-gray-300 dark:bg-gray-600"
                }`}
                style={enabled ? { backgroundColor: "var(--accent-color)" } : undefined}
            >
                <span
                    className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                        enabled ? "translate-x-6" : "translate-x-0"
                    }`}
                />
            </button>
        </div>
    );

    // Reusable PIN input
    const renderPinInput = ({
        label,
        value,
        onChange,
        visible,
        setVisible,
        placeholder
    }) => (
        <div>
            <label className="block text-sm font-medium mb-2">
                {label}
            </label>

            <div className="relative">
                <input
                    type={visible ? "text" : "password"}
                    inputMode="numeric"
                    maxLength={6}
                    value={value}
                    onChange={e =>
                        onChange(e.target.value.replace(/\D/g, ""))
                    }
                    placeholder={placeholder}
                    className="w-full px-4 py-3 pr-16 rounded-lg border dark:border-gray-600 bg-transparent outline-none focus:border-[var(--accent-color)]"
                    required
                />

                <button
                    type="button"
                    onClick={() => setVisible(!visible)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-[var(--accent-color)]"
                >
                    {visible ? "Hide" : "Show"}
                </button>
            </div>
        </div>
    );

    // Account section
    const renderAccount = () => (
        <>
            <h2 className="text-xl font-semibold mb-2">Account</h2>

            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                Manage your Akzora AI account information.
            </p>

            <div className="p-5 rounded-xl border dark:border-gray-700 mb-6">
                <h3 className="font-medium mb-4">Personal Information</h3>

                <form onSubmit={handleProfileUpdate} className="space-y-4">
                    <div>
                        <label className="block text-sm mb-2">Full Name</label>
                        <input
                            value={profileName}
                            onChange={e => setProfileName(e.target.value)}
                            className="w-full px-4 py-3 rounded-lg border dark:border-gray-600 bg-transparent outline-none focus:border-[var(--accent-color)]"
                            required
                        />
                    </div>

                    <div>
                        <label className="block text-sm mb-2">Email Address</label>
                        <input
                            value={user?.email || ""}
                            readOnly
                            className="w-full px-4 py-3 rounded-lg border dark:border-gray-600 bg-gray-100 dark:bg-white/5 outline-none"
                        />
                        <p className="text-xs text-gray-500 mt-2">
                            Email and verification are managed through your Clerk account.
                        </p>
                    </div>

                    <div>
                        <label className="block text-sm mb-2">Mobile Number</label>
                        <input
                            value={profileMobile}
                            onChange={e => setProfileMobile(e.target.value)}
                            placeholder="Enter mobile number"
                            className="w-full px-4 py-3 rounded-lg border dark:border-gray-600 bg-transparent outline-none focus:border-[var(--accent-color)]"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={savingProfile}
                        className="px-5 py-3 rounded-lg bg-[var(--accent-color)] hover:bg-[var(--accent-hover)] text-white text-sm disabled:opacity-50"
                    >
                        {savingProfile ? "Saving..." : "Save Profile"}
                    </button>
                </form>
            </div>

            <div className="p-5 rounded-xl border dark:border-gray-700">
                <h3 className="font-medium">Subscription</h3>

                <p className="text-sm text-gray-500 dark:text-gray-400 mt-3">
                    Current Plan:{" "}
                    <strong className="text-gray-800 dark:text-white">
                        {user?.plan || "Free"}
                    </strong>
                </p>

                <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
                    Daily Credits: {user?.dailyCreditsRemaining ?? user?.credits ?? 0}
                    {" / "}
                    {user?.dailyCreditLimit ?? 20}
                </p>

                <button
                    type="button"
                    onClick={() => navigate("/credits")}
                    className="mt-4 px-4 py-2 rounded-lg bg-[var(--accent-color)] hover:bg-[var(--accent-hover)] text-white text-sm"
                >
                    Manage Subscription
                </button>
            </div>
        </>
    );

    // Appearance section
    const renderAppearance = () => (
        <>
            <h2 className="text-xl font-semibold mb-2">Appearance</h2>

            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                Customize how Akzora AI looks on your device.
            </p>

            <div className="space-y-6">
                <div className="p-5 rounded-xl border dark:border-gray-700">
                    <h3 className="font-medium">Theme</h3>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
                        {themeOptions.map(option => (
                            <button
                                key={option.id}
                                type="button"
                                onClick={() => setTheme(option.id)}
                                aria-pressed={theme === option.id}
                                className={`border rounded-lg p-4 flex flex-col items-center gap-2 transition-colors ${
                                    theme === option.id
                                        ? ""
                                        : "dark:border-gray-600 hover:border-[var(--accent-color)]"
                                }`}
                                style={theme === option.id ? {
                                    borderColor: "var(--accent-color)",
                                    backgroundColor: "color-mix(in srgb, var(--accent-color) 12%, transparent)",
                                    color: "var(--accent-color)"
                                } : undefined}
                            >
                                <span className="text-2xl">{option.icon}</span>
                                <span className="text-sm font-medium">{option.label}</span>
                            </button>
                        ))}
                    </div>
                </div>

                <div className="p-5 rounded-xl border dark:border-gray-700">
                    <h3 className="font-medium">Accent Color</h3>

                    <div className="flex flex-wrap gap-4 mt-4">
                        {accentOptions.map(option => (
                            <button
                                key={option.id}
                                type="button"
                                title={option.label}
                                aria-label={option.label}
                                aria-pressed={appearancePreferences.accentColor === option.id}
                                onClick={() => updateAppearance("accentColor", option.id)}
                                className={`w-10 h-10 rounded-full border-4 transition-transform ${
                                    appearancePreferences.accentColor === option.id
                                        ? "border-gray-800 dark:border-white scale-110"
                                        : "border-transparent"
                                }`}
                                style={{ backgroundColor: option.color }}
                            />
                        ))}
                    </div>
                </div>

                <div className="p-5 rounded-xl border dark:border-gray-700">
                    <h3 className="font-medium mb-3">Font Size</h3>

                    <select
                        value={appearancePreferences.fontSize}
                        onChange={e => updateAppearance("fontSize", e.target.value)}
                        className="w-full p-3 rounded-lg border dark:border-gray-600 bg-transparent outline-none focus:border-[var(--accent-color)] focus:ring-1 focus:ring-[var(--accent-color)]"
                    >
                        <option value="small">Small</option>
                        <option value="medium">Medium</option>
                        <option value="large">Large</option>
                    </select>
                </div>

                <div className="p-5 rounded-xl border dark:border-gray-700">
                    <h3 className="font-medium mb-3">Chat Density</h3>

                    <select
                        value={appearancePreferences.chatDensity}
                        onChange={e => updateAppearance("chatDensity", e.target.value)}
                        className="w-full p-3 rounded-lg border dark:border-gray-600 bg-transparent outline-none focus:border-[var(--accent-color)] focus:ring-1 focus:ring-[var(--accent-color)]"
                    >
                        <option value="comfortable">Comfortable</option>
                        <option value="compact">Compact</option>
                    </select>
                </div>

                <div className="p-5 rounded-xl border dark:border-gray-700">
                    <h3 className="font-medium mb-3">Chat Background</h3>

                    <select
                        value={appearancePreferences.chatBackground}
                        onChange={e => updateAppearance("chatBackground", e.target.value)}
                        className="w-full p-3 rounded-lg border dark:border-gray-600 bg-transparent outline-none focus:border-[var(--accent-color)] focus:ring-1 focus:ring-[var(--accent-color)]"
                    >
                        <option value="default">Default</option>
                        <option value="gray">Gray</option>
                        <option value="warm">Warm</option>
                    </select>
                </div>
            </div>
        </>
    );

    // Chat section
    const renderChat = () => (
        <>
            <h2 className="text-xl font-semibold mb-2">Chat Preferences</h2>

            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                Customize your chat experience.
            </p>

            <div className="p-5 rounded-xl border dark:border-gray-700 mb-6">
                <h3 className="font-medium mb-2">Chat Experience</h3>

                {chatPreferenceOptions.map(option =>
                    renderToggle(
                        option,
                        chatPreferences?.[option.id],
                        value => updateChatPreference(option.id, value)
                    )
                )}
            </div>

            <div className="p-5 rounded-xl border dark:border-gray-700">
                <h3 className="font-medium mb-2">Default AI Model</h3>

                <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
                    Select the preferred default model. Availability depends on your backend model configuration.
                </p>

                <select
                    value={chatPreferences?.defaultModel || "default"}
                    onChange={e => updateChatPreference("defaultModel", e.target.value)}
                    className="w-full p-3 rounded-lg border dark:border-gray-600 bg-transparent outline-none focus:border-[var(--accent-color)] focus:ring-1 focus:ring-[var(--accent-color)]"
                >
                    <option value="default">Default (Gemini)</option>
                    <option value="gemini">Gemini</option>
                </select>
            </div>
        </>
    );

    // Privacy section
    const renderPrivacy = () => (
        <>
            <h2 className="text-xl font-semibold mb-2">Privacy & Security</h2>

            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                Manage your account security and privacy.
            </p>

            {/* Chat PIN */}
            <div className="p-5 rounded-xl border dark:border-gray-700 mb-6">
                <div className="flex flex-wrap justify-between gap-3 mb-5">
                    <div>
                        <h3 className="font-medium">Locked Chat PIN</h3>
                        <p className="text-sm text-gray-500 mt-1">
                            Change the PIN used to unlock private chats.
                        </p>
                    </div>

                    <span className="text-xs px-3 py-1 rounded-full bg-gray-100 dark:bg-white/10">
                        {user?.hasChatPin ? "PIN Configured" : "PIN Not Configured"}
                    </span>
                </div>

                {user?.hasChatPin ? (
                    <form onSubmit={handleChangePin} className="space-y-4">
                        {renderPinInput({
                            label: "Current PIN",
                            value: currentPin,
                            onChange: setCurrentPin,
                            visible: showCurrentPin,
                            setVisible: setShowCurrentPin,
                            placeholder: "Current 6-digit PIN"
                        })}

                        {renderPinInput({
                            label: "New PIN",
                            value: newPin,
                            onChange: setNewPin,
                            visible: showNewPin,
                            setVisible: setShowNewPin,
                            placeholder: "New 6-digit PIN"
                        })}

                        {renderPinInput({
                            label: "Confirm New PIN",
                            value: confirmNewPin,
                            onChange: setConfirmNewPin,
                            visible: showConfirmPin,
                            setVisible: setShowConfirmPin,
                            placeholder: "Confirm new PIN"
                        })}

                        <button
                            type="submit"
                            disabled={changingPin}
                            className="px-5 py-3 rounded-lg bg-[var(--accent-color)] text-white text-sm disabled:opacity-50"
                        >
                            {changingPin ? "Changing..." : "Change PIN"}
                        </button>
                    </form>
                ) : (
                    <p className="text-sm text-gray-500">
                        Set up your Chat PIN using the chat sidebar before changing it here.
                    </p>
                )}
            </div>

            {/* Active Sessions */}
            <div className="p-5 rounded-xl border dark:border-gray-700 mb-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <div>
                        <h3 className="font-medium">Active Sessions</h3>
                        <p className="text-sm text-gray-500 mt-1">
                            Devices currently signed in to your account.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={fetchActiveSessions}
                        disabled={loadingSessions}
                        className="text-sm text-[var(--accent-color)]"
                    >
                        {loadingSessions ? "Refreshing..." : "↻ Refresh"}
                    </button>
                </div>

                <button
                    type="button"
                    onClick={handleRevokeOtherSessions}
                    disabled={revokingOthers || sessions.filter(s => !s.isCurrent).length === 0}
                    className="mb-4 px-3 py-2 rounded-lg border border-red-300 text-red-600 text-xs disabled:opacity-50"
                >
                    {revokingOthers ? "Signing out..." : "Sign out all other devices"}
                </button>

                {loadingSessions ? (
                    <p className="text-sm text-gray-500 py-4">Loading sessions...</p>
                ) : sessions.length === 0 ? (
                    <p className="text-sm text-gray-500 py-4">No active sessions found.</p>
                ) : (
                    <div className="space-y-3">
                        {sessions.map(session => {
                            const sessionId = session.id || session.sessionId;

                            return (
                                <div
                                    key={sessionId}
                                    className="p-4 rounded-lg border dark:border-gray-700 flex flex-wrap items-center justify-between gap-4"
                                >
                                    <div>
                                        <h4 className="font-medium text-sm">
                                            💻 {session.device || "Unknown Device"}
                                            {session.isCurrent && " (This device)"}
                                        </h4>

                                        <p className="text-xs text-gray-500 mt-1">
                                            {session.browser || "Unknown Browser"}
                                        </p>

                                        <p className="text-xs text-gray-500 mt-1">
                                            IP: {session.ipAddress || "Unavailable"}
                                        </p>

                                        <p className="text-xs text-gray-500 mt-1">
                                            Last active: {formatDate(
                                                session.lastActiveAt ||
                                                session.lastActive ||
                                                session.createdAt
                                            )}
                                        </p>
                                    </div>

                                    {!session.isCurrent && (
                                        <button
                                            type="button"
                                            onClick={() => handleRevokeSession(sessionId)}
                                            disabled={revokingSession === sessionId}
                                            className="px-3 py-2 rounded-lg border border-red-300 text-red-600 text-xs disabled:opacity-50"
                                        >
                                            {revokingSession === sessionId
                                                ? "Signing out..."
                                                : "Sign out"}
                                        </button>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Login Activity */}
            <div className="p-5 rounded-xl border dark:border-gray-700 mb-6">
                <div className="flex items-center justify-between gap-3 mb-4">
                    <div>
                        <h3 className="font-medium">Login Activity</h3>
                        <p className="text-sm text-gray-500 mt-1">
                            Review recent sign-in activity.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={() => fetchLoginActivity(1, false)}
                        disabled={loadingActivity}
                        className="text-sm text-[var(--accent-color)]"
                    >
                        Refresh
                    </button>
                </div>

                {loadingActivity ? (
                    <p className="text-sm text-gray-500 py-4">Loading activity...</p>
                ) : loginActivities.length === 0 ? (
                    <p className="text-sm text-gray-500 py-4">
                        No login activity found.
                    </p>
                ) : (
                    <div className="space-y-3">
                        {loginActivities.map(activity => (
                            <div
                                key={activity._id || activity.sessionId}
                                className="p-4 rounded-lg border dark:border-gray-700"
                            >
                                <h4 className="font-medium text-sm">
                                    🔐 {activity.device || "Unknown Device"}
                                </h4>

                                <p className="text-xs text-gray-500 mt-1">
                                    Browser: {activity.browser || "Unknown"}
                                </p>

                                <p className="text-xs text-gray-500 mt-1">
                                    IP: {activity.ipAddress || "Unavailable"}
                                </p>

                                <p className="text-xs text-gray-500 mt-1">
                                    Location: {activity.location || "Unknown"}
                                </p>

                                <p className="text-xs text-gray-500 mt-2">
                                    Login time: {formatDate(activity.loginAt)}
                                </p>
                            </div>
                        ))}
                    </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 mt-4">
                    <p className="text-xs text-gray-500">
                        Showing {loginActivities.length} of {activityTotalCount}
                    </p>

                    <div className="flex gap-2">
                        {activityPage > 1 && (
                            <button
                                type="button"
                                onClick={() => fetchLoginActivity(1, false)}
                                className="px-3 py-2 rounded-lg border text-sm dark:border-gray-600"
                            >
                                Show Less
                            </button>
                        )}

                        {activityPage < activityTotalPages && (
                            <button
                                type="button"
                                onClick={() => fetchLoginActivity(activityPage + 1, true)}
                                disabled={loadingMoreActivity}
                                className="px-3 py-2 rounded-lg bg-[var(--accent-color)] text-white text-sm disabled:opacity-50"
                            >
                                {loadingMoreActivity ? "Loading..." : "View More"}
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* Export data */}
            <div className="p-5 rounded-xl border dark:border-gray-700 mb-6">
                <h3 className="font-medium">Export My Data</h3>

                <p className="text-sm text-gray-500 mt-2">
                    Download a copy of your available account data.
                </p>

                <button
                    type="button"
                    onClick={handleExportData}
                    disabled={exportingData}
                    className="mt-4 px-4 py-2 rounded-lg bg-[var(--accent-color)] text-white text-sm disabled:opacity-50"
                >
                    {exportingData ? "Preparing Export..." : "Export My Data"}
                </button>
            </div>

            {/* Delete chat history */}
            <div className="p-5 rounded-xl border border-red-300 dark:border-red-500/40">
                <h3 className="font-medium text-red-600">Delete Chat History</h3>

                <p className="text-sm text-gray-500 mt-2">
                    Permanently delete your chat history. This does not delete your Akzora AI account.
                </p>

                <button
                    type="button"
                    onClick={handleDeleteChatHistory}
                    disabled={deletingChatHistory}
                    className="mt-4 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm disabled:opacity-50"
                >
                    {deletingChatHistory ? "Deleting..." : "Delete All Chat History"}
                </button>
            </div>

            {/* Clerk security information */}
            <div className="p-5 rounded-xl border dark:border-gray-700 mt-6">
                <h3 className="font-medium">Two-Factor Authentication</h3>

                <p className="text-sm text-gray-500 mt-2">
                    Two-factor authentication and login security methods are managed by Clerk.
                    Configure them in your authentication account settings.
                </p>
            </div>
        </>
    );

    // Notifications section
    const renderNotifications = () => (
        <>
            <h2 className="text-xl font-semibold mb-2">Notifications</h2>

            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                Manage the notifications you receive from Akzora AI.
            </p>

            <div className="p-5 rounded-xl border dark:border-gray-700">
                <h3 className="font-medium mb-2">Notification Preferences</h3>

                {notificationOptions.map(option =>
                    renderToggle(
                        option,
                        notificationPreferences?.[option.id],
                        value => updateNotification(option.id, value)
                    )
                )}

                {savingSettings && (
                    <p className="text-xs text-gray-500 mt-4">
                        Saving your preferences...
                    </p>
                )}
            </div>
        </>
    );

    const renderContent = () => {
        switch (activeSection) {
            case "account":
                return renderAccount();

            case "appearance":
                return renderAppearance();

            case "chat":
                return renderChat();

            case "privacy":
                return renderPrivacy();

            case "notifications":
                return renderNotifications();

            default:
                return null;
        }
    };

    return (
        <div className="flex-1 h-screen overflow-y-auto bg-white dark:bg-[#171717] text-gray-800 dark:text-white">
            <div className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-10">

                {/* Header */}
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
                        onClick={() => navigate("/")}
                        className="px-4 py-2.5 rounded-lg bg-[var(--accent-color)] hover:bg-[var(--accent-hover)] text-white text-sm font-medium"
                    >
                        ← BACK TO CHAT
                    </button>
                </div>

                {/* Settings layout */}
                <div className="flex flex-col md:flex-row gap-6 lg:gap-10">

                    {/* Sidebar */}
                    <aside className="w-full md:w-56 shrink-0">
                        <div className="flex md:flex-col gap-2 overflow-x-auto md:overflow-visible pb-2 md:pb-0">
                            {settingsSections.map(section => (
                                <button
                                    key={section.id}
                                    type="button"
                                    onClick={() => setActiveSection(section.id)}
                                    className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm whitespace-nowrap text-left transition ${
                                        activeSection === section.id
                                            ? "font-medium"
                                            : "hover:bg-gray-100 dark:hover:bg-white/5"
                                    }`}
                                    style={activeSection === section.id ? {
                                        backgroundColor: "color-mix(in srgb, var(--accent-color) 14%, transparent)",
                                        color: "var(--accent-color)"
                                    } : undefined}
                                >
                                    <span>{section.icon}</span>
                                    {section.label}
                                </button>
                            ))}
                        </div>
                    </aside>

                    {/* Main content */}
                    <main className="flex-1 min-w-0 max-w-3xl">
                        {renderContent()}
                    </main>
                </div>
            </div>
        </div>
    );
};

export default Settings;
