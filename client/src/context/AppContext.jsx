
import {
    createContext,
    useContext,
    useEffect,
    useState
} from "react";

import { useNavigate } from "react-router-dom";
import { useAuth } from "@clerk/react";

import axios from "axios";
import toast from "react-hot-toast";

axios.defaults.baseURL = import.meta.env.VITE_BACKEND_URL;

const AppContext = createContext();

// Default Chat Preferences
const defaultChatPreferences = {
    enterToSend: true,
    autoScroll: true,
    soundNotifications: false
};

export const AppContextProvider = ({ children }) => {

    const navigate = useNavigate();

    // Clerk authentication
    const {
        isLoaded,
        isSignedIn,
        getToken
    } = useAuth();

    // Application states
    const [user, setUser] = useState(null);
    const [token, setToken] = useState(null);

    const [chats, setChats] = useState([]);
    const [selectedChat, setSelectedChat] = useState(null);

    // Locked chat tokens: memory only, never localStorage
    const [chatUnlockTokens, setChatUnlockTokens] = useState({});

    // Theme preference: light, dark or system
    const [theme, setTheme] = useState(() => {
        const savedTheme = localStorage.getItem("theme");

        return ["light", "dark", "system"].includes(savedTheme)
            ? savedTheme
            : "light";
    });

    // Chat Preferences
    const [chatPreferences, setChatPreferences] = useState(() => {
        try {
            const savedPreferences = localStorage.getItem("chatPreferences");

            return savedPreferences
                ? {
                    ...defaultChatPreferences,
                    ...JSON.parse(savedPreferences)
                }
                : defaultChatPreferences;

        } catch (error) {
            console.error("Unable to load chat preferences:", error);
            return defaultChatPreferences;
        }
    });

    const [loadingUser, setLoadingUser] = useState(true);


    // Get Clerk authentication headers
    const getAuthHeaders = async () => {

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
    };


    // Get headers for a particular chat
    // Adds the chat-specific unlock token when available.
    const getChatUnlockHeaders = async (chatId) => {

        const headers = await getAuthHeaders();

        const unlockToken = chatUnlockTokens[chatId];

        if (unlockToken) {
            headers["X-Chat-Unlock-Token"] = unlockToken;
        }

        return headers;
    };


    // Unlock a locked chat using the user's 6-digit PIN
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
                {
                    chatId,
                    pin
                },
                { headers }
            );

            if (!data.success || !data.unlockToken) {
                toast.error(data.message || "Unable to unlock chat.");
                return { success: false };
            }

            // Store token in React memory only
            setChatUnlockTokens(prev => ({
                ...prev,
                [chatId]: data.unlockToken
            }));

            // Update selected chat messages
            setSelectedChat(prev => {

                if (prev?._id !== chatId) {
                    return prev;
                }

                return {
                    ...prev,
                    messages: data.messages || [],
                    isLocked: false
                };
            });

            // Update chat list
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


    // Remove unlock token for a particular chat
    const clearChatUnlockToken = (chatId) => {

        setChatUnlockTokens(prev => {

            const updatedTokens = { ...prev };

            delete updatedTokens[chatId];

            return updatedTokens;
        });
    };


    // Fetch MongoDB user profile
    const fetchUser = async () => {

        try {

            const headers = await getAuthHeaders();

            const { data } = await axios.get(
                "/api/user/data",
                { headers }
            );

            if (data.success) {
                setUser(data.user);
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


    // Create a new chat and return its data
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

            // Backend should return the newly created chat object.
            const createdChat =
                data.chat ||
                data.createdChat ||
                (data.chatId ? { _id: data.chatId } : null);

            await fetchUsersChats();

            if (!createdChat?._id) {
                toast.error(
                    "Chat created, but its ID was not returned by the server."
                );
                return null;
            }

            return createdChat;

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

            // Never automatically select a locked chat.
            const availableChats = userChats.filter(
                chat => !chat.isLocked
            );

            setChats(userChats);

            setSelectedChat(prev => {

                // Preserve the currently selected unlocked chat.
                if (
                    prev?._id &&
                    availableChats.some(chat => chat._id === prev._id)
                ) {
                    return availableChats.find(
                        chat => chat._id === prev._id
                    );
                }

                // Otherwise select the first unlocked chat.
                return availableChats[0] || null;
            });

            // Create the first chat if the user has no chats.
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


    // Apply selected theme to the entire application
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

        // Save user's theme preference
        localStorage.setItem("theme", theme);

        // Apply theme immediately
        applyTheme();

        // Listen for operating system theme changes
        const mediaQuery = window.matchMedia?.(
            "(prefers-color-scheme: dark)"
        );

        if (theme === "system" && mediaQuery) {

            if (mediaQuery.addEventListener) {
                mediaQuery.addEventListener("change", applyTheme);
            } else {
                // Compatibility with older browsers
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


    // Save Chat Preferences in localStorage
    useEffect(() => {

        localStorage.setItem(
            "chatPreferences",
            JSON.stringify(chatPreferences)
        );

    }, [chatPreferences]);


    // Handle Clerk authentication state
    useEffect(() => {

        const syncAuthentication = async () => {

            if (!isLoaded) return;

            if (isSignedIn) {

                try {

                    const sessionToken = await getToken();

                    setToken(sessionToken);

                    await fetchUser();

                } catch (error) {

                    console.error(
                        "Authentication sync error:",
                        error
                    );

                    setUser(null);
                    setToken(null);
                    setChatUnlockTokens({});
                }

            } else {

                setUser(null);
                setToken(null);
                setChats([]);
                setSelectedChat(null);

                // Clear all locked chat unlock tokens on logout
                setChatUnlockTokens({});
            }

            setLoadingUser(false);
        };

        syncAuthentication();

    }, [isLoaded, isSignedIn]);


    // Fetch chats after user profile is loaded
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

        // Global theme settings
        theme,
        setTheme,

        // Global Chat Preferences
        chatPreferences,
        setChatPreferences,

        createNewChat,
        fetchUsersChats,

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
