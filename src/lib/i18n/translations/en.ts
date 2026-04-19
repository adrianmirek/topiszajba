/**
 * English translations
 */

export const en = {
    common: {
      appName: "topiszajba",
      welcome: "Welcome",
      loading: "Loading...",
      error: "Error",
      success: "Success",
      cancel: "Cancel",
      save: "Save",
      delete: "Delete",
      edit: "Edit",
      close: "Close",
      back: "Back",
      next: "Next",
      previous: "Previous",
      submit: "Submit",
      confirm: "Confirm",
      search: "Search",
      filter: "Filter",
      reset: "Reset",
      apply: "Apply",
      viewDetails: "View Details",
    },
    nav: {
      tournaments: "Tournaments",
      noTournaments: "No tournament",
      contactUsSmall: "Contact us",
      playMatch: "Play Match",
    },
    social: {
      contactUs: "Contact Us",
      rateApp: "Rate App",
      thankYou: "Thank you for your rating!",
      submitRating: "Submit Rating",
    },
    contact: {
      title: "Contact Us",
      email: "Email",
      emailPlaceholder: "your@email.com",
      emailRequired: "Email is required",
      emailInvalid: "Please enter a valid email address",
      description: "Message",
      descriptionPlaceholder: "Describe your issue or feedback...",
      descriptionRequired: "Message is required",
      descriptionTooShort: "Message must be at least 10 characters",
      minChars: "min. 10 characters",
      attachment: "Attachment (optional)",
      chooseFile: "Choose file",
      maxFileSize: "Max file size: 2MB",
      fileTooLarge: "File is too large. Maximum size is 2MB",
      send: "Send",
      sending: "Sending...",
      sendError: "Failed to send message. Please try again.",
      successTitle: "Message sent!",
      successMessage: "We'll get back to you as soon as possible.",
    },
     // Rating
    rating: {
      title: "Rate Our App",
      howWouldYouRate: "How would you rate your experience?",
      star: "star",
      stars: "stars",
      stars5: "stars",
      comment: "Tell us more",
      optional: "optional",
      commentPlaceholder: "Share your thoughts about the app...",
      submit: "Submit Rating",
      submitting: "Submitting...",
      submitError: "Failed to submit rating. Please try again.",
      successTitle: "Thank You!",
      successMessage: "We appreciate your feedback!",
    }
  } as const;
  
  // Extract the structure type without literal values
  type DeepStringify<T> = T extends string ? string : T extends object ? { [K in keyof T]: DeepStringify<T[K]> } : T;
  
  export type TranslationKeys = DeepStringify<typeof en>;
  