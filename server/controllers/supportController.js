
import nodemailer from 'nodemailer'

export const submitComplaint = async (req, res) => {
    try {
        // Get authenticated user details from MongoDB
        const name = req.user.name
        const email = req.user.email

        // Get complaint details from request body
        const { category, subject, message } = req.body

        // Validate required fields
        if (!name || !email || !category || !subject || !message) {
            return res.status(400).json({
                success: false,
                message: 'Please fill all required fields'
            })
        }

        // Create email transporter
        const transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: {
                user: process.env.SUPPORT_EMAIL,
                pass: process.env.SUPPORT_EMAIL_PASSWORD
            }
        })

        // Send complaint email
        await transporter.sendMail({
            from: `"Akzora AI Support" <${process.env.SUPPORT_EMAIL}>`,
            to: process.env.SUPPORT_EMAIL,
            replyTo: email,
            subject: `Complaint: ${subject}`,
            text: `
New Complaint Received

Name: ${name}
Email: ${email}
Category: ${category}
Subject: ${subject}

Complaint:
${message}
            `
        })

        return res.status(200).json({
            success: true,
            message: 'Your complaint has been submitted successfully'
        })

    } catch (error) {
        console.error('Complaint Email Error:', error)

        return res.status(500).json({
            success: false,
            message: 'Unable to submit complaint. Please try again later.'
        })
    }
}
