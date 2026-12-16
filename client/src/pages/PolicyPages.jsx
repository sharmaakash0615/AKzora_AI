
import React from "react";
import { Link } from "react-router-dom";

const policies = {
    terms: {
        title: "Terms & Conditions",
        subtitle: "Please read these terms before using Akzora AI.",
        sections: [
            {
                title: "1. About Akzora AI",
                content: "Akzora AI is an AI-powered online platform that provides AI chat assistance, text generation and AI image generation services."
            },
            {
                title: "2. Acceptance of Terms",
                content: "By accessing or using Akzora AI, you agree to these Terms and Conditions. If you do not agree, please do not use our services."
            },
            {
                title: "3. User Account",
                content: "You are responsible for maintaining the confidentiality of your account credentials and for all activities performed through your account. You must provide accurate information during registration."
            },
            {
                title: "4. AI Credits and Payments",
                content: "Certain features require AI credits. Users can purchase available credit plans through the payment options provided on our platform. Credits are added after successful payment verification."
            },
            {
                title: "5. Acceptable Use",
                content: "You must not use Akzora AI for illegal activities, fraud, harassment, harmful content, or any activity that violates applicable laws. You must not attempt to disrupt, misuse or gain unauthorized access to our platform."
            },
            {
                title: "6. AI-Generated Content",
                content: "AI-generated text and images may contain errors or inaccuracies. Users are responsible for reviewing and verifying generated content before using or publishing it."
            },
            {
                title: "7. Service Availability",
                content: "We aim to provide reliable services but do not guarantee uninterrupted availability. Features may be updated, modified or temporarily unavailable for maintenance."
            },
            {
                title: "8. Limitation of Liability",
                content: "To the extent permitted by applicable law, Akzora AI shall not be liable for indirect or consequential losses arising from the use or inability to use the platform."
            },
            {
                title: "9. Changes to Terms",
                content: "We may update these terms from time to time. Updated terms will be published on this page."
            },
            {
                title: "10. Contact",
                content: "For questions about these terms, contact us using the support email published on our website."
            }
        ]
    },

    privacy: {
        title: "Privacy Policy",
        subtitle: "Your privacy matters to us.",
        sections: [
            {
                title: "1. Information We Collect",
                content: "We may collect your name, email address, account information, usage information and payment-related transaction details when you use Akzora AI."
            },
            {
                title: "2. How We Use Your Information",
                content: "We use collected information to create and manage accounts, provide AI services, process credit purchases, maintain platform security, respond to support requests and improve our services."
            },
            {
                title: "3. Payment Information",
                content: "Payments are processed through third-party payment providers such as Razorpay. We do not intend to store your complete card number, CVV or UPI PIN on our servers. Payment providers process payment information according to their own policies."
            },
            {
                title: "4. AI Prompts and Generated Content",
                content: "Information submitted to AI features may be processed to provide the requested service. Please do not submit passwords, financial secrets or other sensitive personal information in prompts."
            },
            {
                title: "5. Sharing of Information",
                content: "We may share necessary information with service providers that help us operate the platform, process payments, host services or maintain security. We do not sell your personal information."
            },
            {
                title: "6. Cookies and Technologies",
                content: "Our website may use cookies or similar technologies to maintain sessions, remember preferences and improve the user experience."
            },
            {
                title: "7. Data Security",
                content: "We use reasonable technical and organizational measures to protect user information. However, no online system can guarantee absolute security."
            },
            {
                title: "8. Data Retention",
                content: "We retain information for as long as reasonably necessary to provide our services, maintain records, resolve disputes and comply with applicable legal obligations."
            },
            {
                title: "9. Your Choices",
                content: "You may contact us to request access, correction or deletion of personal information, subject to applicable legal and operational requirements."
            },
            {
                title: "10. Policy Updates",
                content: "We may update this Privacy Policy when our services or legal requirements change. Updates will be published on this page."
            },
            {
                title: "11. Contact",
                content: "For privacy-related questions or requests, contact us using the support email published on our website."
            }
        ]
    },

    refund: {
        title: "Refund Policy",
        subtitle: "Our policy for payments and AI credit purchases.",
        sections: [
            {
                title: "1. Digital Services",
                content: "Akzora AI provides digital services and AI credits. Credit plans are purchased electronically and are generally delivered to the user's account after successful payment verification."
            },
            {
                title: "2. Failed Payments",
                content: "If your payment fails but money is deducted from your account, the payment will be checked against the payment provider's records. Eligible refunds for failed transactions will be processed through the original payment method."
            },
            {
                title: "3. Duplicate Payments",
                content: "If you are charged more than once for the same purchase, contact our support team with the transaction details. Verified duplicate payments will be refunded."
            },
            {
                title: "4. Unused Credits",
                content: "Refund requests for unused credits may be submitted within 7 days of purchase. Each request will be reviewed based on the transaction, service usage and applicable law. A refund is not automatic."
            },
            {
                title: "5. Used Credits",
                content: "Credits that have already been consumed for AI text generation or image generation are generally non-refundable, except where a refund is required by applicable law."
            },
            {
                title: "6. Refund Request Process",
                content: "To request a refund, contact our support team with your registered email address, payment ID, order ID and reason for the request."
            },
            {
                title: "7. Refund Processing",
                content: "Approved refunds will be initiated through the original payment method. The time taken for the refund to appear depends on the bank or payment provider."
            },
            {
                title: "8. Contact",
                content: "For refund assistance, contact us using the support email published on our website."
            }
        ]
    },

    cancellation: {
        title: "Cancellation Policy",
        subtitle: "Understand how cancellations work on Akzora AI.",
        sections: [
            {
                title: "1. Credit Purchases",
                content: "Akzora AI currently offers digital AI credit plans. A purchase is generally completed once the payment is successfully processed and verified."
            },
            {
                title: "2. Before Payment",
                content: "You may close the payment checkout window before completing a transaction. No successful purchase should be recorded if the payment has not been completed."
            },
            {
                title: "3. After Successful Payment",
                content: "Once a credit purchase has been successfully completed and credits have been added to your account, the purchase cannot ordinarily be cancelled. Refund requests are handled according to our Refund Policy."
            },
            {
                title: "4. Subscription Cancellation",
                content: "If recurring subscription plans are introduced in the future, their cancellation process and applicable terms will be clearly communicated before purchase."
            },
            {
                title: "5. Account Closure",
                content: "You may contact our support team to request account closure. Account closure does not automatically qualify you for a refund of purchased or used credits."
            },
            {
                title: "6. Contact",
                content: "For cancellation or account-related assistance, contact us using the support email published on our website."
            }
        ]
    }
};

const PolicyLayout = ({ policy }) => {
    return (
        <div className="min-h-screen bg-gray-50 dark:bg-gray-950 px-4 py-12">
            <div className="max-w-4xl mx-auto">

                <Link
                    to="/"
                    className="text-purple-600 font-semibold hover:underline"
                >
                    ← Back to Home
                </Link>

                <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm p-6 md:p-10 mt-6">

                    <h1 className="text-3xl md:text-4xl font-bold text-gray-900 dark:text-white">
                        {policy.title}
                    </h1>

                    <p className="text-gray-500 dark:text-gray-400 mt-3">
                        {policy.subtitle}
                    </p>

                    <p className="text-sm text-gray-400 mt-4">
                        Last Updated: December 12, 2026
                    </p>

                    <div className="border-t border-gray-200 dark:border-gray-700 my-8" />

                    <div className="space-y-8">
                        {policy.sections.map((section, index) => (
                            <section key={index}>
                                <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                                    {section.title}
                                </h2>

                                <p className="text-gray-600 dark:text-gray-300 leading-7">
                                    {section.content}
                                </p>
                            </section>
                        ))}
                    </div>

                    <div className="border-t border-gray-200 dark:border-gray-700 mt-10 pt-6">
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                            © 2026 Akzora AI. All rights reserved.
                        </p>
                    </div>

                </div>
            </div>
        </div>
    );
};

export const Terms = () => (
    <PolicyLayout policy={policies.terms} />
);

export const PrivacyPolicy = () => (
    <PolicyLayout policy={policies.privacy} />
);

export const RefundPolicy = () => (
    <PolicyLayout policy={policies.refund} />
);

export const CancellationPolicy = () => (
    <PolicyLayout policy={policies.cancellation} />
);
