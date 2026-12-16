


import React, { useEffect, useState } from 'react'
import { useClerk } from '@clerk/react'
import { useNavigate } from 'react-router-dom'

import Loading from './Loading'
import { dummyPlans } from '../assets/assets'
import { purchasePlan } from '../utils/payment'
import { useAppContext } from '../context/AppContext'

const Credits = () => {

    const [plans, setPlans] = useState([])
    const [loading, setLoading] = useState(true)
    const [purchasing, setPurchasing] = useState(false)

    const {
        user,
        isLoaded,
        isSignedIn,
        getAuthHeaders,
        fetchUser
    } = useAppContext()

    const { openSignIn } = useClerk()
    const navigate = useNavigate()

    // Load available plans
    useEffect(() => {
        setPlans(dummyPlans)
        setLoading(false)
    }, [])

    // Handle payment
    const handlePayment = async (planId) => {

        if (!isLoaded || purchasing) return

        if (!isSignedIn || !user) {
            openSignIn({})
            return
        }

        try {
            setPurchasing(true)

            await purchasePlan(
                planId,
                getAuthHeaders,
                async () => {
                    await fetchUser()
                }
            )

        } catch (error) {
            console.error('Payment Error:', error)
        } finally {
            setPurchasing(false)
        }
    }

    if (loading) return <Loading />

    // Separate subscription plans and credit packs
    const subscriptionPlans = plans.filter(
        plan => plan.planType === 'subscription'
    )

    const creditPacks = plans.filter(
        plan => plan.planType === 'credit-pack'
    )

    // Render individual plan card
    const renderPlan = (plan) => {

        const isCreditPack = plan.planType === 'credit-pack'

        return (
            <div
                key={plan._id}
                className={`border rounded-xl shadow-sm p-6 w-full flex flex-col ${
                    plan._id === 'pro'
                        ? 'bg-purple-50 border-purple-300 dark:bg-purple-900/30 dark:border-purple-600'
                        : 'bg-white border-gray-200 dark:bg-[#171717] dark:border-gray-700'
                }`}
            >

                <div className='flex-1'>

                    {/* Plan Name */}
                    <h3 className='text-xl font-semibold text-gray-900 dark:text-white mb-4'>
                        {plan.name}
                    </h3>

                    {/* Price */}
                    <div className='mb-5'>

                        <span className='text-3xl font-bold text-purple-600 dark:text-purple-300'>
                            ₹{plan.price}
                        </span>

                        <span className='text-sm text-gray-500 dark:text-gray-400'>
                            {isCreditPack ? ' / pack' : ' / month'}
                        </span>

                    </div>

                    {/* Credit Information */}
                    {isCreditPack ? (

                        <>
                            <p className='text-lg font-semibold text-gray-900 dark:text-white'>
                                {plan.credits} Additional Credits
                            </p>

                            <p className='text-sm text-gray-500 dark:text-gray-400 mt-2'>
                                Valid for 24 hours after purchase.
                            </p>
                        </>

                    ) : (

                        <>
                            <p className='text-lg font-semibold text-gray-900 dark:text-white'>
                                {plan.creditsPerDay} Credits / Day
                            </p>

                            <p className='text-sm text-gray-500 dark:text-gray-400 mt-2'>
                                Daily credits reset every 24 hours.
                            </p>

                            <p className='text-sm text-gray-500 dark:text-gray-400 mt-1'>
                                Monthly subscription.
                            </p>
                        </>

                    )}

                    {/* Features */}
                    <ul className='mt-6 space-y-3 text-sm text-gray-700 dark:text-gray-300'>

                        {(plan.features || []).map((feature, index) => (
                            <li
                                key={index}
                                className='flex items-start gap-2'
                            >
                                <span className='text-purple-600 dark:text-purple-400'>
                                    ✓
                                </span>

                                <span>{feature}</span>
                            </li>
                        ))}

                    </ul>

                </div>

                {/* Purchase Button */}
                <button
                    type='button'
                    onClick={() => handlePayment(plan._id)}
                    disabled={!isLoaded || purchasing}
                    className='mt-8 w-full bg-purple-600 hover:bg-purple-700 active:bg-purple-800 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium py-3 rounded-lg transition-colors cursor-pointer'
                >
                    {purchasing
                        ? 'Processing...'
                        : isCreditPack
                            ? 'Buy Credits'
                            : 'Subscribe Now'
                    }
                </button>

            </div>
        )
    }

    return (

        <div className='h-full min-h-0 w-full overflow-y-auto overflow-x-hidden'>

            <div className='max-w-7xl min-h-full mx-auto px-4 sm:px-6 lg:px-8 py-8'>

                {/* Top Navigation */}
                <div className='flex justify-end mb-8'>

                    <button
                        type='button'
                        onClick={() => navigate('/')}
                        className='px-5 py-2.5 rounded-lg bg-purple-600 hover:bg-purple-700 active:bg-purple-800 text-white font-medium transition-colors cursor-pointer shadow-sm'
                    >
                        ← BACK TO CHAT
                    </button>

                </div>

                {/* Page Heading */}
                <div className='text-center mb-12'>

                    <h2 className='text-3xl font-semibold text-gray-800 dark:text-white'>
                        Credit Plans
                    </h2>

                    <p className='text-gray-500 dark:text-gray-400 mt-3'>
                        Choose a subscription plan or purchase additional credits.
                    </p>

                </div>

                {/* Monthly Subscription */}
                <section>

                    <h3 className='text-xl font-semibold text-gray-800 dark:text-white mb-6'>
                        Monthly Subscription
                    </h3>

                    <div className='grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6'>

                        {subscriptionPlans.map(renderPlan)}

                    </div>

                </section>

                {/* Additional Credits */}
                <section className='mt-12 pb-8'>

                    <h3 className='text-xl font-semibold text-gray-800 dark:text-white mb-6'>
                        Additional Credits
                    </h3>

                    <div className='grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6'>

                        {creditPacks.map(renderPlan)}

                    </div>

                </section>

            </div>

        </div>
    )
}

export default Credits



