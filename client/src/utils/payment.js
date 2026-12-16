import axios from "axios";

const backendUrl = import.meta.env.VITE_BACKEND_URL;

// Load Razorpay Checkout script
const loadRazorpay = () => {
    return new Promise((resolve) => {
        if (window.Razorpay) {
            return resolve(true);
        }

        const script = document.createElement("script");

        script.src = "https://checkout.razorpay.com/v1/checkout.js";

        script.onload = () => resolve(true);
        script.onerror = () => resolve(false);

        document.body.appendChild(script);
    });
};

// Purchase subscription plan or daily credit pack
export const purchasePlan = async (
    planId,
    getAuthHeaders,
    onSuccess
) => {
    try {
        // 1. Load Razorpay SDK
        const isLoaded = await loadRazorpay();

        if (!isLoaded) {
            throw new Error(
                "Razorpay SDK failed to load. Check your internet connection."
            );
        }

        // 2. Get Clerk authentication headers
        const headers = await getAuthHeaders();

        // 3. Create purchase request on backend
        const { data } = await axios.post(
            `${backendUrl}/api/payment/purchase`,
            { planId },
            { headers }
        );

        if (!data.success) {
            throw new Error(data.message || "Purchase creation failed");
        }

        // 4. Common Razorpay Checkout options
        const options = {
            key: data.key,
            name: "Akzora AI",
            description: "Akzora AI Subscription / Credit Purchase",

            theme: {
                color: "#7C3AED",
            },

            // 5. Verify successful payment on backend
            handler: async function (response) {
                try {
                    const freshHeaders = await getAuthHeaders();

                    const verifyResponse = await axios.post(
                        `${backendUrl}/api/payment/verify`,
                        response,
                        { headers: freshHeaders }
                    );

                    if (verifyResponse.data.success) {
                        alert(
                            verifyResponse.data.message ||
                            "Payment successful!"
                        );

                        // Refresh user data if callback is provided
                        if (typeof onSuccess === "function") {
                            await onSuccess();
                        } else {
                            window.location.reload();
                        }
                    } else {
                        alert(
                            verifyResponse.data.message ||
                            "Payment verification failed."
                        );
                    }
                } catch (error) {
                    console.error("Verification Error:", error);

                    alert(
                        error.response?.data?.message ||
                        "Payment verification failed. If money was deducted, contact support."
                    );
                }
            },

            modal: {
                ondismiss: function () {
                    console.log("Razorpay checkout closed.");
                },
            },
        };

        // 6. Subscription checkout: Basic, Pro, Premium
        if (data.subscription?.id) {
            options.subscription_id = data.subscription.id;
        }

        // 7. Order checkout: Daily Credit Pack
        else if (data.order?.id) {
            options.order_id = data.order.id;
            options.amount = data.order.amount;
            options.currency = data.order.currency || "INR";
        }

        // 8. Invalid backend response
        else {
            throw new Error(
                "Invalid payment response. Order or subscription details missing."
            );
        }

        // 9. Open Razorpay Checkout
        const razorpay = new window.Razorpay(options);

        razorpay.on("payment.failed", function (response) {
            console.error("Payment Failed:", response.error);

            alert(
                response.error?.description ||
                "Payment failed. Please try again."
            );
        });

        razorpay.open();

    } catch (error) {
        console.error("Purchase Error:", error);

        alert(
            error.response?.data?.message ||
            error.message ||
            "Something went wrong."
        );
    }
};
