import nodemailer from "nodemailer";

// Create reusable Gmail transporter
const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.SUPPORT_EMAIL,
        pass: process.env.SUPPORT_EMAIL_PASSWORD
    }
});

// Reusable email sending function
export const sendEmail = async ({
    to,
    subject,
    text,
    html
}) => {
    try {
        if (!process.env.SUPPORT_EMAIL || !process.env.SUPPORT_EMAIL_PASSWORD) {
            throw new Error("Email environment variables are missing");
        }

        if (!to || !subject || (!text && !html)) {
            throw new Error("Recipient, subject and email content are required");
        }

        const result = await transporter.sendMail({
            from: `"Akzora AI" <${process.env.SUPPORT_EMAIL}>`,
            to,
            subject,
            text,
            html
        });

        console.log("Email sent successfully:", {
            to,
            messageId: result.messageId
        });

        return {
            success: true,
            messageId: result.messageId
        };

    } catch (error) {
        console.error("Email Sending Error:", error.message);

        throw error;
    }
};
