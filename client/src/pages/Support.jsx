

import React, { useEffect, useState } from 'react'
import { useAppContext } from '../context/AppContext'
import { useClerk } from '@clerk/react'
import { assets } from '../assets/assets'
import toast from 'react-hot-toast'

const Support = () => {

    const {
        user,
        navigate,
        axios,
        isLoaded,
        isSignedIn,
        getAuthHeaders
    } = useAppContext()

    const { openSignIn } = useClerk()

    const [submitting, setSubmitting] = useState(false)

    const [formData, setFormData] = useState({
        category: 'General Issue',
        subject: '',
        message: ''
    })

    // Update user details after Clerk authentication
    useEffect(() => {
        if (user) {
            setFormData(prev => ({
                ...prev,
                name: user.name,
                email: user.email
            }))
        }
    }, [user])

    const handleChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        })
    }

    const handleSubmit = async (e) => {
        e.preventDefault()

        // Wait for Clerk authentication
        if (!isLoaded) return

        // Guest user: Open Sign In popup
        if (!isSignedIn) {
            openSignIn({})
            return
        }

        if (!user) {
            return toast.error('Please wait while your account loads.')
        }

        if (!formData.subject.trim() || !formData.message.trim()) {
            return toast.error('Please fill all required fields')
        }

        try {
            setSubmitting(true)

            const headers = await getAuthHeaders()

            const { data } = await axios.post(
                '/api/support/complaint',
                {
                    category: formData.category,
                    subject: formData.subject,
                    message: formData.message
                },
                { headers }
            )

            if (data.success) {
                toast.success(data.message)

                setFormData({
                    category: 'General Issue',
                    subject: '',
                    message: '',
                    name: user.name,
                    email: user.email
                })
            } else {
                toast.error(data.message)
            }

        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                'Failed to submit complaint'
            )
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <div className='flex-1 h-screen overflow-y-auto p-5 md:p-10'>

            <div className='max-w-4xl mx-auto'>

                {/* Header */}
                <div className='flex items-center justify-between mb-8'>
                    <div>
                        <h1 className='text-2xl md:text-3xl font-semibold'>
                            Help & Support
                        </h1>

                        <p className='text-sm text-gray-500 mt-2'>
                            We're here to help you with any issue.
                        </p>
                    </div>

                    <button
                        onClick={() => navigate('/')}
                        className='px-4 py-2 text-sm border border-gray-400 dark:border-white/20 rounded-lg cursor-pointer'
                    >
                        Back to Chat
                    </button>
                </div>

                {/* Contact Cards */}
                <div className='grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8'>

                    <a
                        href='mailto:akzoraai@gmail.com'
                        className='flex items-center gap-4 p-5 border border-gray-300 dark:border-[#80609F]/30 rounded-xl hover:border-purple-500 transition-all'
                    >
                        <div className='w-12 h-12 flex items-center justify-center rounded-lg bg-purple-500/10 text-purple-500 text-2xl'>
                            <img
                                src={assets.email_icon || assets.search_icon}
                                className='w-6'
                                alt=""
                            />
                        </div>

                        <div>
                            <h3 className='font-medium'>Email Support</h3>
                            <p className='text-xs text-gray-500 mt-1'>
                                akzoraai@gmail.com
                            </p>
                        </div>
                    </a>

                    <a
                        href='tel:+918966003968'
                        className='flex items-center gap-4 p-5 border border-gray-300 dark:border-[#80609F]/30 rounded-xl hover:border-purple-500 transition-all'
                    >
                        <div className='w-12 h-12 flex items-center justify-center rounded-lg bg-purple-500/10 text-purple-500 text-2xl'>
                            <span>☎</span>
                        </div>

                        <div>
                            <h3 className='font-medium'>Call Support</h3>
                            <p className='text-xs text-gray-500 mt-1'>
                                +91 8966003968
                            </p>
                        </div>
                    </a>

                </div>

                {/* Complaint Form */}
                <div className='border border-gray-300 dark:border-[#80609F]/30 rounded-xl p-5 md:p-8'>

                    <h2 className='text-xl font-semibold mb-2'>
                        Submit a Complaint
                    </h2>

                    <p className='text-sm text-gray-500 mb-6'>
                        Describe your problem and our support team will assist you.
                    </p>

                    <form onSubmit={handleSubmit} className='space-y-5'>

                        {/* Name and Email */}
                        <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>

                            <div>
                                <label className='block text-sm mb-2'>
                                    Full Name *
                                </label>

                                <input
                                    type='text'
                                    value={user?.name || ''}
                                    placeholder='Sign in to view your name'
                                    readOnly
                                    className='w-full p-3 text-sm rounded-lg border border-gray-300 dark:border-white/20 bg-transparent outline-none'
                                />
                            </div>

                            <div>
                                <label className='block text-sm mb-2'>
                                    Email Address *
                                </label>

                                <input
                                    type='email'
                                    value={user?.email || ''}
                                    placeholder='Sign in to view your email'
                                    readOnly
                                    className='w-full p-3 text-sm rounded-lg border border-gray-300 dark:border-white/20 bg-transparent outline-none'
                                />
                            </div>

                        </div>

                        {/* Category */}
                        <div>
                            <label className='block text-sm mb-2'>
                                Complaint Category *
                            </label>

                            <select
                                name='category'
                                value={formData.category}
                                onChange={handleChange}
                                className='w-full p-3 text-sm rounded-lg border border-gray-300 dark:border-white/20 bg-transparent outline-none focus:border-purple-500'
                            >
                                <option className='text-black' value='General Issue'>General Issue</option>
                                <option className='text-black' value='Payment Issue'>Payment Issue</option>
                                <option className='text-black' value='Credit Issue'>Credit Issue</option>
                                <option className='text-black' value='AI Chat Issue'>AI Chat Issue</option>
                                <option className='text-black' value='Image Generation Issue'>Image Generation Issue</option>
                                <option className='text-black' value='Account Issue'>Account Issue</option>
                                <option className='text-black' value='Other'>Other</option>
                            </select>
                        </div>

                        {/* Subject */}
                        <div>
                            <label className='block text-sm mb-2'>
                                Subject *
                            </label>

                            <input
                                type='text'
                                name='subject'
                                value={formData.subject}
                                onChange={handleChange}
                                placeholder='Enter complaint subject'
                                className='w-full p-3 text-sm rounded-lg border border-gray-300 dark:border-white/20 bg-transparent outline-none focus:border-purple-500'
                                required
                            />
                        </div>

                        {/* Message */}
                        <div>
                            <label className='block text-sm mb-2'>
                                Describe Your Complaint *
                            </label>

                            <textarea
                                name='message'
                                value={formData.message}
                                onChange={handleChange}
                                rows='5'
                                placeholder='Explain your issue in detail...'
                                className='w-full p-3 text-sm rounded-lg border border-gray-300 dark:border-white/20 bg-transparent outline-none resize-none focus:border-purple-500'
                                required
                            />
                        </div>

                        {/* Submit */}
                        <button
                            type='submit'
                            disabled={submitting || !isLoaded}
                            className='w-full sm:w-auto px-8 py-3 text-white text-sm font-medium bg-gradient-to-r from-[#A456F7] to-[#3D81F6] rounded-lg cursor-pointer hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed'
                        >
                            {submitting
                                ? 'Submitting...'
                                : 'Submit Complaint'}
                        </button>

                    </form>

                </div>

                <p className='text-center text-xs text-gray-500 mt-6'>
                    © {new Date().getFullYear()} Akzora AI. All rights reserved.
                </p>

            </div>
        </div>
    )
}

export default Support

