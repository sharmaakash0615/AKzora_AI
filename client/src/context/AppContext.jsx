import {
    createContext,
    useContext,
    useEffect,
    useState,
    useCallback
} from "react";

import { useNavigate } from "react-router-dom";
import { useAuth } from "@clerk/react";

import axios from "axios";
import toast from "react-hot-toast";

axios.defaults.baseURL = import.meta.env.VITE_BACKEND_URL;

const AppContext = createContext();

const defaultAppearancePreferences = {
    theme: "light",
    accentColor: "blue",
    fontSize: "medium",
    chatDensity: "comfortable",
    chatBackground: "default"
};

const defaultChatPreferences = {
    enterToSend: true,
    autoScroll: true,
    soundNotifications: false,
    defaultModel: "default"
};

const defaultNotificationPreferences = {
    emailNotifications: true,
    securityAlerts: true,
    productUpdates: false,
    promotionalEmails: false,
    inAppNotifications: true
};

export const AppContextProvider = ({ children }) => {
    const navigate = useNavigate();

    const {
        isLoaded,
        isSignedIn,
        getToken
    } = useAuth();

    // User and authentication
    const [user, setUser] = useState(null);
    const [token, setToken] = useState(null);
    const [loadingUser, setLoadingUser] = useState(true);

    // Chats
    const [chats, setChats] = useState([]);
    const [selectedChat, setSelectedChat] = useState(null);

    // Locked chat tokens: memory only
    const [chatUnlockTokens, setChatUnlockTokens] = useState({});

    // Appearance preferences
    const [appearancePreferences, setAppearancePreferences] = useState(() => {
        try {
            const savedTheme = localStorage.getItem("theme");

            return {
                ...defaultAppearancePreferences,
                theme: ["light", "dark", "system"].includes(savedTheme)
                    ? savedTheme
                    : "light"
            };
        } catch {
            return defaultAppearancePreferences;
        }
    });

    // Chat preferences
    const [chatPreferencesState, setChatPreferencesState] = useState(() => {
        try {
            const saved = localStorage.getItem("chatPreferences");

            return saved
                ? {
                    ...defaultChatPreferences,
                    ...JSON.parse(saved)
                }
                : defaultChatPreferences;
        } catch (error) {
            console.error("Chat preference loading error:", error);
            return defaultChatPreferences;
        }
    });

    // Notification preferences
    const [notificationPreferences, setNotificationPreferences] = useState(
        defaultNotificationPreferences
    );

    const [savingSettings, setSavingSettings] = useState(false);

    const theme = appearancePreferences.theme;

    // Authentication headers
    const getAuthHeaders = useCallback(async () => {
        if (!isLoaded || !isSignedIn) {
            return {};
        }

        const sessionToken = await getToken();

        if (!sessionToken) {
            throw new Error("Clerk session token not found.");
        }

        return {
            Authorization: `Bearer ${sessionToken}`
        };
    }, [isLoaded, isSignedIn, getToken]);

    // Save preferences to MongoDB
    const saveSettingsPreferences = async (updates) => {
        try {
            if (!isSignedIn) {
                toast.error("Please sign in to save settings.");
                return false;
            }

            setSavingSettings(true);

            const headers = await getAuthHeaders();

            const { data } = await axios.patch(
                "/api/user/settings/preferences",
                updates,
                { headers }
            );

            if (!data.success) {
                throw new Error(data.message || "Unable to save settings.");
            }

            const saved = data.preferences;

            if (saved?.appearancePreferences) {
                setAppearancePreferences(prev => ({
                    ...prev,
                    ...saved.appearancePreferences
                }));
            }

            if (saved?.chatPreferences) {
                setChatPreferencesState(prev => ({
                    ...prev,
                    ...saved.chatPreferences
                }));
            }

            if (saved?.notificationPreferences) {
                setNotificationPreferences(prev => ({
                    ...prev,
                    ...saved.notificationPreferences
                }));
            }

            return true;

        } catch (error) {
            console.error("Save Settings Error:", error);

            toast.error(
                error.response?.data?.message ||
                error.message ||
                "Unable to save settings."
            );

            return false;

        } finally {
            setSavingSettings(false);
        }
    };

    // Update theme and persist it
    const setTheme = async (nextTheme) => {
        if (!["light", "dark", "system"].includes(nextTheme)) {
            return false;
        }

        const previousTheme = appearancePreferences.theme;

        setAppearancePreferences(prev => ({
            ...prev,
            theme: nextTheme
        }));

        const success = await saveSettingsPreferences({
            appearancePreferences: {
                theme: nextTheme
            }
        });

        if (!success) {
            setAppearancePreferences(prev => ({
                ...prev,
                theme: previousTheme
            }));
        }

        return success;
    };

    // Update chat preferences
    const setChatPreferences = (updater) => {
        setChatPreferencesState(prev => {
            const next = typeof updater === "function"
                ? updater(prev)
                : updater;

            return next;
        });
    };

    // Save individual chat preference
    const updateChatPreferences = async (updates) => {
        const previous = chatPreferencesState;

        setChatPreferencesState(prev => ({
            ...prev,
            ...updates
        }));

        const success = await saveSettingsPreferences({
            chatPreferences: updates
        });

        if (!success) {
            setChatPreferencesState(previous);
        }

        return success;
    };

    // Get headers for a particular chat
    const getChatUnlockHeaders = async (chatId) => {
        const headers = await getAuthHeaders();
        const unlockToken = chatUnlockTokens[chatId];

        if (unlockToken) {
            headers["X-Chat-Unlock-Token"] = unlockToken;
        }

        return headers;
    };

    // Unlock a locked chat
    const unlockChat = async (chatId, pin) => {
        try {
            if (!chatId) {
                toast.error("Chat ID is missing.");
                return { success: false };
            }

            if (!/^\d{6}$/.test(pin)) {
                toast.error("Please enter a valid 6-digit PIN.");
                return { success: false };
            }

            const headers = await getAuthHeaders();

            const { data } = await axios.post(
                "/api/chat/unlock",
                { chatId, pin },
                { headers }
            );

            if (!data.success || !data.unlockToken) {
                toast.error(data.message || "Unable to unlock chat.");
                return { success: false };
            }

            setChatUnlockTokens(prev => ({
                ...prev,
                [chatId]: data.unlockToken
            }));

            setSelectedChat(prev => {
                if (prev?._id !== chatId) return prev;

                return {
                    ...prev,
                    messages: data.messages || [],
                    isLocked: false
                };
            });

            setChats(prev =>
                prev.map(chat =>
                    chat._id === chatId
                        ? {
                            ...chat,
                            messages: data.messages || [],
                            isLocked: false
                        }
                        : chat
                )
            );

            toast.success("Chat unlocked successfully.");

            return {
                success: true,
                chat: data.chat || null
            };

        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                error.message ||
                "Unable to unlock chat."
            );

            return { success: false };
        }
    };

    // Clear a chat unlock token
    const clearChatUnlockToken = (chatId) => {
        setChatUnlockTokens(prev => {
            const updated = { ...prev };
            delete updated[chatId];
            return updated;
        });
    };

    // Fetch MongoDB user and preferences
    const fetchUser = async () => {
        try {
            const headers = await getAuthHeaders();

            const { data } = await axios.get(
                "/api/user/data",
                { headers }
            );

            if (data.success) {
                const fetchedUser = data.user;

                setUser(fetchedUser);

                const appearance = {
                    ...defaultAppearancePreferences,
                    ...(fetchedUser.appearancePreferences || {})
                };

                const chat = {
                    ...defaultChatPreferences,
                    ...(fetchedUser.chatPreferences || {})
                };

                const notifications = {
                    ...defaultNotificationPreferences,
                    ...(fetchedUser.notificationPreferences || {})
                };

                setAppearancePreferences(appearance);
                setChatPreferencesState(chat);
                setNotificationPreferences(notifications);

            } else {
                setUser(null);
                toast.error(data.message);
            }

        } catch (error) {
            setUser(null);

            toast.error(
                error.response?.data?.message ||
                error.message ||
                "Unable to fetch user details."
            );
        }
    };

    // Create a new chat
    const createNewChat = async () => {
        try {
            if (!isSignedIn) {
                toast("Please sign in to start a new chat.");
                return null;
            }

            navigate("/");

            const headers = await getAuthHeaders();

            const { data } = await axios.get(
                "/api/chat/create",
                { headers }
            );

            if (!data.success) {
                toast.error(data.message || "Unable to create chat.");
                return null;
            }

            const createdChat =
                data.chat ||
                data.createdChat ||
                (data.chatId ? { _id: data.chatId } : null);

            if (!createdChat?._id) {
                toast.error(
                    "Chat created, but its ID was not returned by the server."
                );
                return null;
            }

            // Refresh the chat list, then explicitly select the chat just created.
            // fetchUsersChats may otherwise keep the previously selected chat active.
            const refreshedChats = await fetchUsersChats();

            const newlyCreatedChat =
                refreshedChats.find(
                    chat => String(chat._id) === String(createdChat._id)
                ) || {
                    ...createdChat,
                    messages: Array.isArray(createdChat.messages)
                        ? createdChat.messages
                        : []
                };

            setSelectedChat(newlyCreatedChat);
            navigate("/");

            return newlyCreatedChat;

        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                error.message ||
                "Unable to create chat."
            );

            return null;
        }
    };

    // Fetch all user's chats
    const fetchUsersChats = async () => {
        try {
            if (!isSignedIn || !user) {
                setChats([]);
                setSelectedChat(null);
                return [];
            }

            const headers = await getAuthHeaders();

            const { data } = await axios.get(
                "/api/chat/get",
                { headers }
            );

            if (!data.success) {
                toast.error(data.message);
                return [];
            }

            let userChats = data.chats || [];

            const availableChats = userChats.filter(
                chat => !chat.isLocked
            );

            setChats(userChats);

            setSelectedChat(prev => {
                if (
                    prev?._id &&
                    availableChats.some(chat => chat._id === prev._id)
                ) {
                    return availableChats.find(
                        chat => chat._id === prev._id
                    );
                }

                return availableChats[0] || null;
            });

            if (userChats.length === 0) {
                const createResponse = await axios.get(
                    "/api/chat/create",
                    { headers }
                );

                if (createResponse.data.success) {
                    const updatedChats = await axios.get(
                        "/api/chat/get",
                        { headers }
                    );

                    if (updatedChats.data.success) {
                        userChats = updatedChats.data.chats || [];

                        setChats(userChats);

                        setSelectedChat(
                            userChats.find(chat => !chat.isLocked) || null
                        );
                    }
                }
            }

            return userChats;

        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                error.message ||
                "Unable to fetch chats."
            );

            return [];
        }
    };

    // Delete all chat history
    const deleteAllChats = async () => {
        try {
            if (!isSignedIn) {
                toast.error("Please sign in to delete chat history.");
                return { success: false };
            }

            const headers = await getAuthHeaders();

            const { data } = await axios.delete(
                "/api/chat/delete-all",
                { headers }
            );

            if (!data.success) {
                toast.error(data.message || "Unable to delete chat history.");
                return { success: false };
            }

            setChats([]);
            setSelectedChat(null);
            setChatUnlockTokens({});

            toast.success(
                data.message || "All chat history deleted successfully."
            );

            return {
                success: true,
                deletedCount: data.deletedCount ?? 0
            };

        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                error.message ||
                "Unable to delete chat history."
            );

            return { success: false };
        }
    };

    // Export user data
    const exportMyData = async () => {
        try {
            if (!isSignedIn) {
                toast.error("Please sign in to export your data.");
                return { success: false };
            }

            const headers = await getAuthHeaders();

            const { data } = await axios.get(
                "/api/chat/export",
                { headers }
            );

            if (!data.success || !data.data) {
                toast.error(data.message || "Unable to export your data.");
                return { success: false };
            }

            const jsonData = JSON.stringify(data.data, null, 2);

            const blob = new Blob([jsonData], {
                type: "application/json"
            });

            const downloadUrl = window.URL.createObjectURL(blob);
            const link = document.createElement("a");

            link.href = downloadUrl;
            link.download = `akzora-ai-data-${new Date()
                .toISOString()
                .slice(0, 10)}.json`;

            document.body.appendChild(link);
            link.click();
            link.remove();

            window.URL.revokeObjectURL(downloadUrl);

            toast.success("Your data has been exported successfully.");

            return { success: true };

        } catch (error) {
            console.error("Export My Data Error:", error);

            toast.error(
                error.response?.data?.message ||
                error.message ||
                "Unable to export your data."
            );

            return { success: false };
        }
    };

    // Apply theme to application
    useEffect(() => {
        const applyTheme = () => {
            const systemPrefersDark =
                window.matchMedia?.("(prefers-color-scheme: dark)").matches;

            const activeTheme = theme === "system"
                ? (systemPrefersDark ? "dark" : "light")
                : theme;

            document.documentElement.classList.toggle(
                "dark",
                activeTheme === "dark"
            );
        };

        localStorage.setItem("theme", theme);
        applyTheme();

        const mediaQuery = window.matchMedia?.(
            "(prefers-color-scheme: dark)"
        );

        if (theme === "system" && mediaQuery) {
            if (mediaQuery.addEventListener) {
                mediaQuery.addEventListener("change", applyTheme);
            } else {
                mediaQuery.addListener(applyTheme);
            }
        }

        return () => {
            if (theme === "system" && mediaQuery) {
                if (mediaQuery.removeEventListener) {
                    mediaQuery.removeEventListener("change", applyTheme);
                } else {
                    mediaQuery.removeListener(applyTheme);
                }
            }
        };
    }, [theme]);

    // Apply accent color, font size and chat density
    useEffect(() => {
        const root = document.documentElement;

        root.dataset.accent = appearancePreferences.accentColor;
        root.dataset.fontSize = appearancePreferences.fontSize;
        root.dataset.chatDensity = appearancePreferences.chatDensity;
        root.dataset.chatBackground = appearancePreferences.chatBackground;
    }, [appearancePreferences]);

    // Save chat preferences locally for backward compatibility
    useEffect(() => {
        localStorage.setItem(
            "chatPreferences",
            JSON.stringify(chatPreferencesState)
        );
    }, [chatPreferencesState]);

    // Clerk authentication synchronization
    useEffect(() => {
        const syncAuthentication = async () => {
            if (!isLoaded) return;

            if (isSignedIn) {
                try {
                    const sessionToken = await getToken();

                    setToken(sessionToken);

                    await fetchUser();

                } catch (error) {
                    console.error("Authentication sync error:", error);

                    setUser(null);
                    setToken(null);
                    setChatUnlockTokens({});
                }

            } else {
                setUser(null);
                setToken(null);
                setChats([]);
                setSelectedChat(null);
                setChatUnlockTokens({});

                setAppearancePreferences(defaultAppearancePreferences);
                setChatPreferencesState(defaultChatPreferences);
                setNotificationPreferences(defaultNotificationPreferences);
            }

            setLoadingUser(false);
        };

        syncAuthentication();
    }, [isLoaded, isSignedIn]);

    // Fetch chats after profile loads
    useEffect(() => {
        if (user && isSignedIn) {
            fetchUsersChats();
        } else {
            setChats([]);
            setSelectedChat(null);
        }
    }, [user, isSignedIn]);

    const value = {
        navigate,

        user,
        setUser,
        fetchUser,

        isLoaded,
        isSignedIn,
        loadingUser,

        token,
        setToken,
        getToken,
        getAuthHeaders,

        chats,
        setChats,

        selectedChat,
        setSelectedChat,

        // Appearance
        theme,
        setTheme,
        appearancePreferences,
        setAppearancePreferences,

        // Chat preferences
        chatPreferences: chatPreferencesState,
        setChatPreferences,
        updateChatPreferences,

        // Notifications
        notificationPreferences,
        setNotificationPreferences,

        // Settings persistence
        saveSettingsPreferences,
        savingSettings,

        // Chat operations
        createNewChat,
        fetchUsersChats,
        deleteAllChats,
        exportMyData,

        // Locked chat functionality
        chatUnlockTokens,
        unlockChat,
        getChatUnlockHeaders,
        clearChatUnlockToken,

        axios
    };

    return (
        <AppContext.Provider value={value}>
            {children}
        </AppContext.Provider>
    );
};

export const useAppContext = () => useContext(AppContext);

