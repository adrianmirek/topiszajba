import * as React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogClose } from "@/components/ui/dialog.tsx";
import { useTranslation } from "@/lib/hooks/I18nProvider.tsx";
import { Mail, Paperclip, X } from "lucide-react";

interface ContactUsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ContactUsModal({ open, onOpenChange }: ContactUsModalProps) {
  const t = useTranslation();
  const [email, setEmail] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [attachment, setAttachment] = React.useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState("");
  const [success, setSuccess] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // Reset form when modal closes
  React.useEffect(() => {
    if (!open) {
      // Wait for animation to complete before resetting
      setTimeout(() => {
        setEmail("");
        setDescription("");
        setAttachment(null);
        setError("");
        setSuccess(false);
        setIsSubmitting(false);
      }, 200);
    }
  }, [open]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Check file size (max 2MB)
      if (file.size > 2 * 1024 * 1024) {
        setError(t("contact.fileTooLarge"));
        return;
      }
      setAttachment(file);
      setError("");
    }
  };

  const removeAttachment = () => {
    setAttachment(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    // Validation
    if (!email.trim()) {
      setError(t("contact.emailRequired"));
      return;
    }

    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setError(t("contact.emailInvalid"));
      return;
    }

    if (!description.trim()) {
      setError(t("contact.descriptionRequired"));
      return;
    }

    if (description.trim().length < 10) {
      setError(t("contact.descriptionTooShort"));
      return;
    }

    setIsSubmitting(true);

    try {
      // Create FormData to send file
      const formData = new FormData();
      formData.append("email", email);
      formData.append("description", description);
      if (attachment) {
        formData.append("attachment", attachment);
      }

      const response = await fetch("/api/contact", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || t("contact.sendError"));
      }

      setSuccess(true);

      // Close modal after 2 seconds
      setTimeout(() => {
        onOpenChange(false);
      }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("contact.sendError"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md w-[calc(100%-2rem)]">
        <DialogClose onClick={() => onOpenChange(false)} />
        <DialogHeader>
          <DialogTitle>
            <div className="flex items-center gap-2 justify-center">
              <Mail className="h-5 w-5" />
              {t("contact.title")}
            </div>
          </DialogTitle>
        </DialogHeader>

        {success ? (
          <div className="py-8 text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-green-100 dark:bg-green-900/30 mb-4">
              <svg
                className="w-8 h-8 text-green-600 dark:text-green-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <p className="text-lg font-medium mb-2">{t("contact.successTitle")}</p>
            <p className="text-sm text-muted-foreground">{t("contact.successMessage")}</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Email Field */}
            <div>
              <label htmlFor="contact-email" className="block text-sm font-medium mb-2">
                {t("contact.email")} <span className="text-red-500">*</span>
              </label>
              <input
                id="contact-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary"
                placeholder={t("contact.emailPlaceholder")}
                disabled={isSubmitting}
              />
            </div>

            {/* Description Field */}
            <div>
              <label htmlFor="contact-description" className="block text-sm font-medium mb-2">
                {t("contact.description")} <span className="text-red-500">*</span>
              </label>
              <textarea
                id="contact-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={5}
                className="w-full px-3 py-2 border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary resize-none"
                placeholder={t("contact.descriptionPlaceholder")}
                disabled={isSubmitting}
              />
              <p className="text-xs text-muted-foreground mt-1">
                {description.length} / {t("contact.minChars")}
              </p>
            </div>

            {/* Attachment Field */}
            <div>
              <label className="block text-sm font-medium mb-2">{t("contact.attachment")}</label>
              <input
                ref={fileInputRef}
                type="file"
                onChange={handleFileChange}
                className="hidden"
                id="contact-file"
                disabled={isSubmitting}
              />

              {attachment ? (
                <div className="flex items-center gap-2 p-3 border rounded-lg bg-muted">
                  <Paperclip className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm flex-1 truncate">{attachment.name}</span>
                  <span className="text-xs text-muted-foreground">({(attachment.size / 1024).toFixed(1)} KB)</span>
                  <button
                    type="button"
                    onClick={removeAttachment}
                    className="p-1 hover:bg-background rounded"
                    disabled={isSubmitting}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-2 px-4 py-2 border rounded-lg hover:bg-accent transition-colors w-full justify-center"
                  disabled={isSubmitting}
                >
                  <Paperclip className="h-4 w-4" />
                  {t("contact.chooseFile")}
                </button>
              )}
              <p className="text-xs text-muted-foreground mt-1">{t("contact.maxFileSize")}</p>
            </div>

            {/* Error Message */}
            {error && (
              <div className="p-3 rounded-lg bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 text-sm">
                {error}
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium"
            >
              {isSubmitting ? t("contact.sending") : t("contact.send")}
            </button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
