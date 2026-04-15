import type { APIRoute } from "astro";
import { contactSubmissionSchema, createContactSubmission } from "../../lib/contact/contact-submission.service";
import type { ApiErrorResponse, ContactSubmissionResponse } from "../../types";

export const POST: APIRoute = async ({ locals, request }) => {
  let formData: FormData;

  try {
    formData = await request.formData();
  } catch {
    const body: ApiErrorResponse = { error: { code: "INVALID_PARAMETER", message: "Invalid request body." } };
    return Response.json(body, { status: 400 });
  }

  const rawEmail = formData.get("email");
  const rawDescription = formData.get("description");
  const rawAttachment = formData.get("attachment");

  const parsed = contactSubmissionSchema.safeParse({
    email: typeof rawEmail === "string" ? rawEmail : undefined,
    description: typeof rawDescription === "string" ? rawDescription : undefined,
    attachment: rawAttachment instanceof File && rawAttachment.size > 0 ? rawAttachment : null,
  });

  if (!parsed.success) {
    const message = parsed.error.errors[0].message;
    const body: ApiErrorResponse = { error: { code: "INVALID_PARAMETER", message } };
    return Response.json(body, { status: 400 });
  }

  try {
    const result = await createContactSubmission(locals.supabase, parsed.data);
    const body: ContactSubmissionResponse = { data: result };
    return Response.json(body, { status: 201 });
  } catch (err) {
    console.error("[POST /api/contact]", err);
    const body: ApiErrorResponse = {
      error: { code: "INTERNAL_SERVER_ERROR", message: "Failed to submit contact form." },
    };
    return Response.json(body, { status: 500 });
  }
};
