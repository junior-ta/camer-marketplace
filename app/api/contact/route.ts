import { NextRequest, NextResponse } from "next/server"
import { supabaseAdmin } from "@/lib/supabase"
import { emailOwner } from "@/lib/email"
import { z } from "zod"

// Resend allows 100 emails a day. Contact messages may use at most this many, so
// a spammer cannot block the order emails. Later messages are still saved.
const MAX_CONTACT_EMAILS_PER_DAY = 40

// Validation schema for contact form submissions
const contactSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().email("Invalid email address"),
  message: z.string().min(10, "Message must be at least 10 characters").max(2000),
})

// ── POST /api/contact ──────────────────────────────────────────
// Stores a contact form submission in the database
// Public route — no authentication required
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()

    // Validate all fields with Zod
    const parsed = contactSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Validation failed" },
        { status: 400 }
      )
    }

    const { name, email, message } = parsed.data

    // Store the message in the database
    const { error } = await supabaseAdmin
      .from("contact_messages")
      .insert({ name, email, message })

    if (error) throw error

    const { count } = await supabaseAdmin
      .from("contact_messages")
      .select("id", { count: "exact", head: true })
      .gte("created_at", new Date(Date.now() - 24 * 60 * 60_000).toISOString())

    if ((count ?? 0) <= MAX_CONTACT_EMAILS_PER_DAY) {
      emailOwner({
        subject: `Message from ${name}`,
        replyTo: email, // pressing Reply answers the customer
        lines: [
          `${name} (${email}) wrote through the contact page:`,
          "",
          message,
          "",
          "Press Reply to answer them.",
          count === MAX_CONTACT_EMAILS_PER_DAY
            ? "Note: this is the last contact email for now because there were many today. New ones are in Supabase, table contact_messages."
            : null,
        ],
      })
    }

    return NextResponse.json(
      { message: "Message sent successfully" },
      { status: 201 }
    )
  } catch (err) {
    console.error("POST /api/contact error:", err)
    return NextResponse.json(
      { error: "Failed to send message. Please try again." },
      { status: 500 }
    )
  }
}