
import React from 'react'
import { useNavigate } from 'react-router-dom'
import { useAppContext } from '../context/AppContext'

const MyProfile = () => {

    const navigate = useNavigate()
    const { user } = useAppContext()

    const formatDate = (date) => {
        if (!date) return 'Not available'

        const parsedDate = new Date(date)

        if (Number.isNaN(parsedDate.getTime())) {
            return 'Not available'
        }

        return parsedDate.toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        })
    }

    if (!user) {
        return (
            <div className="flex-1 min-w-0 h-full flex items-center justify-center
            bg-gray-50 dark:bg-[#0f0f0f] text-gray-600 dark:text-gray-300">
                User information not available.
            </div>
        )
    }

    const activePacks = (user.purchasedCreditPacks || []).filter((pack) => {
        return (
            new Date(pack.expiresAt).getTime() > Date.now() &&
            Number(pack.remainingCredits) > 0
        )
    })

    const totalPackCredits = activePacks.reduce((total, pack) => {
        return total + Number(pack.remainingCredits || 0)
    }, 0)

    const initials = (user.name || 'User')
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => word[0]?.toUpperCase())
        .join('')

    const plan = user.plan || 'Free'

    const Detail = ({ label, value }) => (
        <div className="flex flex-col gap-1">
            <p className="text-sm text-gray-500 dark:text-gray-400">
                {label}
            </p>
            <p className="font-medium text-gray-800 dark:text-white break-words">
                {value || 'Not available'}
            </p>
        </div>
    )

    const StatCard = ({ title, value, description }) => (
        <div className="rounded-2xl border border-gray-200 dark:border-white/10
        bg-white dark:bg-[#1b1b1b] p-5">
            <p className="text-sm text-gray-500 dark:text-gray-400">
                {title}
            </p>

            <h3 className="text-2xl font-semibold mt-2 text-gray-900 dark:text-white">
                {value}
            </h3>

            <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                {description}
            </p>
        </div>
    )

    return (
        <div className="flex-1 min-w-0 h-full overflow-y-auto overflow-x-hidden
        bg-gray-50 dark:bg-[#0f0f0f] text-gray-900 dark:text-white">

            <div className="max-w-6xl mx-auto p-5 md:p-8">

                {/* Header */}
                <div className="flex items-center justify-between gap-4 mb-8">

                    <div>
                        <h1 className="text-2xl md:text-3xl font-semibold">
                            My Profile
                        </h1>

                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
                            Manage your account and subscription information.
                        </p>
                    </div>

                    <button
                        onClick={() => navigate('/')}
                        className="shrink-0 px-4 py-2 rounded-lg border
                        border-gray-300 dark:border-white/15
                        hover:bg-gray-100 dark:hover:bg-white/10 transition"
                    >
                        Back to Chat
                    </button>

                </div>

                {/* Profile Information */}
                <section className="rounded-2xl border border-gray-200
                dark:border-white/10 bg-white dark:bg-[#1b1b1b] p-6 mb-6">

                    <div className="flex flex-col sm:flex-row items-center
                    sm:items-start gap-5">

                        <div className="w-20 h-20 shrink-0 rounded-full
                        bg-gradient-to-br from-purple-600 to-blue-500
                        flex items-center justify-center text-white
                        text-2xl font-semibold">
                            {initials || 'U'}
                        </div>

                        <div className="text-center sm:text-left min-w-0">
                            <h2 className="text-xl font-semibold">
                                {user.name}
                            </h2>

                            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 break-all">
                                {user.email}
                            </p>

                            <span className="inline-block mt-3 px-3 py-1
                            rounded-full text-xs font-medium
                            bg-purple-100 text-purple-700
                            dark:bg-purple-500/15 dark:text-purple-300">
                                {plan} Plan
                            </span>
                        </div>

                    </div>

                    <div className="border-t border-gray-200 dark:border-white/10
                    mt-6 pt-6 grid grid-cols-1 sm:grid-cols-2 gap-6">

                        <Detail
                            label="Full Name"
                            value={user.name}
                        />

                        <Detail
                            label="Email Address"
                            value={user.email}
                        />

                        <Detail
                            label="Mobile Number"
                            value={user.mobile || 'Not added'}
                        />

                        <Detail
                            label="Account Created"
                            value={formatDate(user.createdAt)}
                        />

                    </div>

                </section>

                {/* Subscription */}
                <section className="rounded-2xl border border-gray-200
                dark:border-white/10 bg-white dark:bg-[#1b1b1b] p-6 mb-6">

                    <h2 className="text-lg font-semibold mb-5">
                        Subscription Details
                    </h2>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">

                        <Detail
                            label="Current Plan"
                            value={plan}
                        />

                        <Detail
                            label="Subscription Status"
                            value={user.subscriptionStatus || 'inactive'}
                        />

                        <Detail
                            label="Subscription Start Date"
                            value={formatDate(user.subscriptionStartDate)}
                        />

                        <Detail
                            label="Next Renewal Date"
                            value={formatDate(user.subscriptionRenewalDate)}
                        />

                    </div>

                </section>

                {/* Credits */}
                <section className="mb-6">

                    <h2 className="text-lg font-semibold mb-4">
                        Credits Overview
                    </h2>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">

                        <StatCard
                            title="Daily Credits Remaining"
                            value={user.dailyCreditsRemaining ?? 0}
                            description="Credits available from your daily plan"
                        />

                        <StatCard
                            title="Daily Credit Limit"
                            value={user.dailyCreditLimit ?? 0}
                            description="Daily credits assigned to your plan"
                        />

                        <StatCard
                            title="Purchased Credits"
                            value={totalPackCredits}
                            description="Remaining credits in active purchased packs"
                        />

                    </div>

                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-3">
                        Daily credits and purchased credits are displayed separately.
                    </p>

                </section>

                {/* Purchased Packs */}
                <section className="rounded-2xl border border-gray-200
                dark:border-white/10 bg-white dark:bg-[#1b1b1b] p-6 mb-6">

                    <h2 className="text-lg font-semibold mb-5">
                        Purchased Credit Packs
                    </h2>

                    {activePacks.length > 0 ? (

                        <div className="space-y-4">

                            {activePacks.map((pack) => (

                                <div
                                    key={pack._id}
                                    className="flex flex-col sm:flex-row
                                    sm:items-center sm:justify-between gap-3
                                    rounded-xl bg-gray-50 dark:bg-white/5 p-4"
                                >

                                    <div>
                                        <p className="font-medium">
                                            Daily Credit Pack
                                        </p>

                                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                                            Purchased: {formatDate(pack.purchasedAt)}
                                        </p>

                                        <p className="text-sm text-gray-500 dark:text-gray-400">
                                            Expires: {formatDate(pack.expiresAt)}
                                        </p>
                                    </div>

                                    <div className="sm:text-right">
                                        <p className="text-xl font-semibold">
                                            {pack.remainingCredits}
                                        </p>

                                        <p className="text-xs text-gray-500 dark:text-gray-400">
                                            Credits remaining
                                        </p>
                                    </div>

                                </div>

                            ))}

                        </div>

                    ) : (

                        <p className="text-sm text-gray-500 dark:text-gray-400">
                            No active purchased credit packs.
                        </p>

                    )}

                </section>

                {/* Activity Streak */}
                <section className="mb-6">

                    <h2 className="text-lg font-semibold mb-4">
                        Activity Streak
                    </h2>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

                        <StatCard
                            title="Current Streak"
                            value={`${user.currentStreak ?? 0} Days`}
                            description="Your current activity streak"
                        />

                        <StatCard
                            title="Longest Streak"
                            value={`${user.longestStreak ?? 0} Days`}
                            description="Your highest recorded activity streak"
                        />

                    </div>

                </section>

            </div>

        </div>
    )
}

export default MyProfile
