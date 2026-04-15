import * as React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogClose } from "@/components/ui/dialog";
import { useTranslation } from "@/lib/hooks/I18nProvider";
import { Star } from "lucide-react";

interface RateAppModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RateAppModal({ open, onOpenChange }: RateAppModalProps) {
  const t = useTranslation();
  const [rating, setRating] = React.useState(5); // Default all stars marked
  const [hoveredRating, setHoveredRating] = React.useState(0);
  const [comment, setComment] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState("");
  const [success, setSuccess] = React.useState(false);

  // Reset form when modal closes
  React.useEffect(() => {
    if (!open) {
      // Wait for animation to complete before resetting
      setTimeout(() => {
        setRating(5);
        setHoveredRating(0);
        setComment("");
        setError("");
        setSuccess(false);
        setIsSubmitting(false);
      }, 200);
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/rating", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          score: rating,
          comment: comment.trim() || null,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || t("rating.submitError"));
      }

      setSuccess(true);

      // Close modal after 2 seconds
      setTimeout(() => {
        onOpenChange(false);
      }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("rating.submitError"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderStars = () => {
    return (
      <div className="flex items-center justify-center gap-2 py-4">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => setRating(star)}
            onMouseEnter={() => setHoveredRating(star)}
            onMouseLeave={() => setHoveredRating(0)}
            className="transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-primary rounded"
            disabled={isSubmitting}
          >
            <Star
              className={`h-10 w-10 transition-colors ${
                star <= (hoveredRating || rating)
                  ? "fill-yellow-400 text-yellow-400"
                  : "fill-none text-muted-foreground"
              }`}
            />
          </button>
        ))}
      </div>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-2xl">
        <DialogClose onClick={() => onOpenChange(false)} />
        <DialogHeader>
          <DialogTitle>
            <div className="flex items-center gap-2 justify-center">
              <Star className="h-5 w-5 fill-yellow-400 text-yellow-400" />
              {t("rating.title")}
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
            <p className="text-lg font-medium mb-2">{t("rating.successTitle")}</p>
            <p className="text-sm text-muted-foreground">{t("rating.successMessage")}</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Star Rating */}
            <div>
              <label className="block text-sm font-medium mb-2 text-center">{t("rating.howWouldYouRate")}</label>
              {renderStars()}
              <p className="text-center text-sm text-muted-foreground">
                {rating} {rating === 1 ? t("rating.star") : rating === 5 ? t("rating.stars5") : t("rating.stars")}
              </p>
            </div>

            {/* Comment Field (Optional) */}
            <div>
              <label htmlFor="rating-comment" className="block text-sm font-medium mb-2">
                {t("rating.comment")} <span className="text-muted-foreground">({t("rating.optional")})</span>
              </label>
              <textarea
                id="rating-comment"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={4}
                className="w-full px-3 py-2 border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary resize-none"
                placeholder={t("rating.commentPlaceholder")}
                disabled={isSubmitting}
              />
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
              {isSubmitting ? t("rating.submitting") : t("rating.submit")}
            </button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
