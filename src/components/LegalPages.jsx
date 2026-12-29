import { ArrowLeft, ShieldCheck, FileText } from 'lucide-react'
import { STUDIO_INFO } from '../data.js'

export default function LegalPages({ page, onBack }) {
  const isPrivacy = page === '/privacy-policy'

  return (
    <div className="legal-page">
      <div className="container legal-container">
        <button type="button" className="back-link" onClick={onBack}>
          <ArrowLeft size={16} /> Back to Happy Nails
        </button>

        {isPrivacy ? (
          <article className="legal-card">
            <div className="legal-header">
              <ShieldCheck size={28} />
              <div>
                <span className="eyebrow">Effective Date: December 2026</span>
                <h1>Privacy Policy</h1>
              </div>
            </div>

            <p>
              <strong>{STUDIO_INFO.brand}</strong> (&ldquo;we&rdquo;, &ldquo;our&rdquo;, &ldquo;Studio&rdquo;),
              located at {STUDIO_INFO.address}, respects your privacy and is committed to protecting your personal
              data in compliance with the <strong>Digital Personal Data Protection Act, 2023 (DPDPA)</strong>, the{' '}
              <strong>Information Technology Act, 2000</strong>, and the{' '}
              <strong>IT (Reasonable Security Practices and Procedures and Sensitive Personal Data or Information) Rules, 2011</strong>.
            </p>

            <h2>1. Personal Data We Collect</h2>
            <ul>
              <li>
                <strong>Contact &amp; Booking Details:</strong> Full name, mobile/WhatsApp number, email address
                (optional), preferred appointment date/time, selected services, and nail sizing/shape preferences.
              </li>
              <li>
                <strong>Payment Metadata (Future Online Payments):</strong> When online payment gateways (such as
                Razorpay/UPI/Stripe) are enabled, we store only transaction reference IDs, payment status, and currency
                (INR). We never store your full card number, CVV, or UPI PIN on our servers.
              </li>
              <li>
                <strong>Technical Logs:</strong> Essential server logs and security cookies solely for admin
                authentication and preventing abuse.
              </li>
            </ul>

            <h2>2. Purpose &amp; Lawful Basis</h2>
            <p>
              We process your personal data strictly on the basis of your explicit consent when submitting an inquiry or
              booking, for the following purposes:
            </p>
            <ul>
              <li>Confirming studio appointments or custom press-on nail orders.</li>
              <li>Communicating via phone or WhatsApp regarding your booking or sizing.</li>
              <li>Maintaining studio appointment records, tax/billing compliance, and service quality.</li>
            </ul>

            <h2>3. Data Storage, Security &amp; Retention</h2>
            <p>
              Your inquiry data is stored in an encrypted PostgreSQL database (Neon) over TLS. We do not sell, rent, or
              trade your personal data with third-party marketers. Data is retained only as long as necessary to fulfill
              your service or comply with applicable Indian tax and legal obligations.
            </p>

            <h2>4. Your Rights Under the DPDP Act, 2023</h2>
            <ul>
              <li>
                <strong>Right to Access &amp; Correction:</strong> Request a summary of your stored personal data or ask
                us to correct inaccurate details.
              </li>
              <li>
                <strong>Right to Erasure &amp; Withdrawal of Consent:</strong> Request deletion of your inquiry/contact
                records at any time, subject to statutory retention requirements.
              </li>
              <li>
                <strong>Right to Grievance Redressal:</strong> Contact our Grievance Officer below for any privacy
                concern.
              </li>
            </ul>

            <h2>5. Grievance Officer (India)</h2>
            <div className="grievance-box">
              <p>
                <strong>Name:</strong> Ayushi (Founder &amp; Grievance Officer)
              </p>
              <p>
                <strong>Studio:</strong> {STUDIO_INFO.brand}
              </p>
              <p>
                <strong>Address:</strong> {STUDIO_INFO.address}
              </p>
              <p>
                <strong>Phone / WhatsApp:</strong> +91 {STUDIO_INFO.phone}
              </p>
              <p>
                <strong>Email:</strong> {STUDIO_INFO.email}
              </p>
            </div>
          </article>
        ) : (
          <article className="legal-card">
            <div className="legal-header">
              <FileText size={28} />
              <div>
                <span className="eyebrow">Effective Date: December 2026</span>
                <h1>Terms &amp; Conditions</h1>
              </div>
            </div>

            <p>
              Welcome to <strong>{STUDIO_INFO.brand}</strong>. By accessing this website, submitting an appointment
              inquiry, or ordering custom press-on nails, you agree to these Terms &amp; Conditions governed by the laws
              of India, including the <strong>Indian Contract Act, 1872</strong>, the{' '}
              <strong>Consumer Protection Act, 2019</strong>, and the{' '}
              <strong>Consumer Protection (E-Commerce) Rules, 2020</strong>.
            </p>

            <h2>1. Services &amp; Pricing</h2>
            <ul>
              <li>
                All prices listed on this website are in <strong>Indian Rupees (INR ₹)</strong> and reflect standard
                studio rates for Gel Polish, Extensions, Acrylics, Add-ons, and Removals.
              </li>
              <li>
                Final pricing for bespoke nail art, extra length, 3D charms, or bridal sets will be confirmed prior to
                starting the service or dispatching custom press-on orders.
              </li>
            </ul>

            <h2>2. Appointments, Rescheduling &amp; Cancellations</h2>
            <ul>
              <li>
                Submitting the online form creates a booking inquiry; slots are confirmed once acknowledged by the
                studio via WhatsApp or phone call.
              </li>
              <li>
                Please notify us at least <strong>12 hours in advance</strong> on +91 {STUDIO_INFO.phone} if you need to
                reschedule or cancel your studio appointment.
              </li>
              <li>
                Late arrivals exceeding 20 minutes may require rescheduling to avoid delaying subsequent clients.
              </li>
            </ul>

            <h2>3. Custom Press-On Sets &amp; Sizing</h2>
            <ul>
              <li>
                Custom press-on nail sets are handcrafted to your selected shape and size. Because they are made to
                order, returns or exchanges are not accepted for incorrect sizing submitted by the customer.
              </li>
              <li>
                If you receive a damaged or defective item, please share an unboxing photo/video within{' '}
                <strong>48 hours</strong> of delivery for a complimentary replacement.
              </li>
            </ul>

            <h2>4. Payments &amp; Refunds</h2>
            <p>
              Currently, payments are accepted at the studio via Cash or UPI. When online payment gateway checkout
              (Razorpay / UPI) is active, any approved refund for cancelled pre-paid orders will be processed to the
              original payment method within <strong>5–7 business days</strong>.
            </p>

            <h2>5. Hygiene, Allergies &amp; Health Disclaimer</h2>
            <p>
              We follow strict salon sanitization protocols. Please inform us in advance of any nail infections,
              sensitive skin, or allergies to acrylates, UV/LED gel, or adhesives. We reserve the right to decline
              service if an active nail/skin infection is observed for your safety.
            </p>

            <h2>6. Intellectual Property</h2>
            <p>
              All 3D visuals, photography, nail art designs, and branding on this site belong to {STUDIO_INFO.brand} and
              may not be reproduced commercially without written permission.
            </p>

            <h2>7. Governing Law &amp; Jurisdiction</h2>
            <p>
              These terms are governed by the laws of India. Any disputes arising out of studio services or online
              orders shall be subject to the exclusive jurisdiction of the courts in{' '}
              <strong>Anand, Gujarat, India</strong>.
            </p>
          </article>
        )}
      </div>
    </div>
  )
}
