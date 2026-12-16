

import React, { useState } from 'react'

import Sidebar from './components/Sidebar'
import ChatBox from './components/ChatBox'

import { Routes, Route, useLocation } from 'react-router-dom'

import Credits from './pages/Credits'
import Community from './pages/Community'
import Support from './pages/Support'
import MyVideos from './pages/MyVideos'
import Settings from './pages/Settings'
import MyProfile from './pages/MyProfile'

import { assets } from './assets/assets'
import './assets/prism.css'

import Loading from './pages/Loading'
import { useAppContext } from './context/AppContext'

import { Toaster } from 'react-hot-toast'

import {
    Terms,
    PrivacyPolicy,
    RefundPolicy,
    CancellationPolicy
} from './pages/PolicyPages'

const App = () => {

    const { loadingUser } = useAppContext()

    const [isMenuOpen, setIsMenuOpen] = useState(true)

    const { pathname } = useLocation()

    if (loadingUser || pathname === '/loading') {
        return <Loading />
    }

    return (
        <>
            <Toaster />

            {!isMenuOpen && (
                <button
                    type="button"
                    onClick={() => setIsMenuOpen(true)}
                    className="fixed top-3 left-3 z-50 p-2 rounded-lg
                    bg-white dark:bg-[#242124] shadow-md
                    border border-gray-200 dark:border-white/10
                    hover:bg-gray-100 dark:hover:bg-white/10 transition"
                    aria-label="Open sidebar"
                >
                    <img
                        src={assets.menu_icon}
                        className="w-6 h-6 not-dark:invert"
                        alt=""
                    />
                </button>
            )}

            <div className="dark:bg-gradient-to-b from-[#242124] to-[#000000] dark:text-white">

                <div className="flex h-screen w-screen overflow-hidden">

                    <Sidebar
                        isMenuOpen={isMenuOpen}
                        setIsMenuOpen={setIsMenuOpen}
                    />

                    <Routes>
                        <Route path="/" element={<ChatBox />} />
                        <Route path="/credits" element={<Credits />} />
                        <Route path="/profile" element={<MyProfile />} />
                        <Route path="/community" element={<Community />} />
                        <Route path="/my-videos" element={<MyVideos />} />
                        <Route path="/support" element={<Support />} />
                        <Route path="/settings" element={<Settings />} />
                        <Route path="/terms" element={<Terms />} />
                        <Route path="/privacy-policy" element={<PrivacyPolicy />} />
                        <Route path="/refund-policy" element={<RefundPolicy />} />
                        <Route path="/cancellation-policy" element={<CancellationPolicy />} />
                    </Routes>

                </div>
            </div>
        </>
    )
}

export default App
