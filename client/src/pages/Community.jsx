import React, { useEffect, useState } from 'react'
import Loading from './Loading'
import { useAppContext } from '../context/AppContext'
import { useClerk } from '@clerk/react'
import toast from 'react-hot-toast'

const Community = () => {

    const [images, setImages] = useState([])
    const [loading, setLoading] = useState(true)

    const {
        axios,
        isLoaded,
        isSignedIn,
        getAuthHeaders
    } = useAppContext()

    const { openSignIn } = useClerk()

    useEffect(() => {

        const fetchImages = async () => {

            if (!isLoaded) return

            if (!isSignedIn) {
                setLoading(false)
                setImages([])
                openSignIn({})
                return
            }

            try {
                const headers = await getAuthHeaders()

                const { data } = await axios.get(
                    '/api/user/published-images',
                    { headers }
                )

                if (data.success) {
                    setImages(data.images)
                } else {
                    toast.error(data.message)
                }

            } catch (error) {
                toast.error(
                    error.response?.data?.message || error.message
                )
            } finally {
                setLoading(false)
            }
        }

        fetchImages()

    }, [isLoaded, isSignedIn])

    if (!isLoaded || loading) return <Loading />

    if (!isSignedIn) {
        return (
            <div className='flex items-center justify-center w-full h-full'>
                <p className='text-gray-600 dark:text-purple-200'>
                    Please sign in to view your images.
                </p>
            </div>
        )
    }

    return (
        <div className='p-6 pt-12 xl:px-12 2xl:px-20 w-full mx-auto h-full overflow-y-scroll'>

            <h2 className='text-xl font-semibold mb-6 text-gray-800 dark:text-purple-100'>
                My Generated Images
            </h2>

            {images.length > 0 ? (

                <div className='flex flex-wrap max-sm:justify-center gap-5'>

                    {images.map((item, index) => (

                        <a
                            key={item._id || index}
                            href={item.imageUrl}
                            target='_blank'
                            rel='noopener noreferrer'
                            className='relative group block rounded-lg overflow-hidden border border-gray-200 dark:border-purple-700 shadow-sm hover:shadow-md transition-shadow duration-300'
                        >

                            <img
                                src={item.imageUrl}
                                alt="My generated image"
                                className='w-full h-40 md:h-50 2xl:h-62 object-cover group-hover:scale-105 transition-transform duration-300 ease-in-out'
                            />

                            <p className='absolute bottom-0 right-0 text-xs bg-black/50 backdrop-blur text-white px-4 py-1 rounded-tl-xl opacity-0 group-hover:opacity-100 transition duration-300'>
                                Created by {item.userName}
                            </p>

                        </a>

                    ))}

                </div>

            ) : (

                <p className='text-center text-gray-600 dark:text-purple-200 mt-10'>
                    No images available.
                </p>

            )}

        </div>
    )
}

export default Community

