// here is a loading page that will be displayed while the app is loading. It will redirect to the home page after 8 seconds.


import React, { useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAppContext } from '../context/AppContext'

const Loading = () => {

    const navigate = useNavigate()
    const location = useLocation()
    const { isLoaded } = useAppContext()

    useEffect(() => {

        if (isLoaded && location.pathname === '/loading') {
            navigate('/', { replace: true })
        }

    }, [isLoaded, location.pathname, navigate])

    return (
        <div className='bg-gradient-to-b from-[#531B81] to-[#29184B] backdrop-opacity-60 flex items-center justify-center h-screen w-screen text-white text-2xl'>

            <div className='w-10 h-10 rounded-full border-3 border-white border-t-transparent animate-spin'></div>

        </div>
    )
}

export default Loading


