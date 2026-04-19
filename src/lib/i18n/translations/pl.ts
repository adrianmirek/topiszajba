/**
 * Polish translations
 */

import type { TranslationKeys } from "./en.ts";

export const pl: TranslationKeys = {
  common: {
    appName: "topiszajba",
    welcome: "Witaj",
    loading: "Ładowanie...",
    error: "Błąd",
    success: "Sukces",
    cancel: "Anuluj",
    save: "Zapisz",
    delete: "Usuń",
    edit: "Edytuj",
    close: "Zamknij",
    back: "Wstecz",
    next: "Dalej",
    previous: "Poprzedni",
    submit: "Zapisz",
    confirm: "Potwierdź",
    search: "Szukaj",
    filter: "Filtruj",
    reset: "Resetuj",
    apply: "Zastosuj",
    viewDetails: "Zobacz Szczegóły",
  },
  nav: {
      tournaments: "Turnieje",
      noTournaments: "Brak turnieju",
      contactUsSmall: "Skontaktuj się",
      playMatch: "Zagraj Mecz",
  },
  social: {
    contactUs: "Skontaktuj się z nami",
    rateApp: "Oceń aplikację",
    thankYou: "Dziękujemy za ocenę!",
    submitRating: "Wyślij ocenę",
  },
  contact: {
    title: "Skontaktuj się z nami",
    email: "Email",
    emailPlaceholder: "twoj@email.com",
    emailRequired: "Email jest wymagany",
    emailInvalid: "Proszę podać prawidłowy adres email",
    description: "Wiadomość",
    descriptionPlaceholder: "Opisz swój problem lub opinię...",
    descriptionRequired: "Wiadomość jest wymagana",
    descriptionTooShort: "Wiadomość musi mieć co najmniej 10 znaków",
    minChars: "min. 10 znaków",
    attachment: "Załącznik (opcjonalnie)",
    chooseFile: "Wybierz plik",
    maxFileSize: "Maksymalny rozmiar pliku: 2MB",
    fileTooLarge: "Plik jest za duży. Maksymalny rozmiar to 2MB",
    send: "Wyślij",
    sending: "Wysyłanie...",
    sendError: "Nie udało się wysłać wiadomości. Spróbuj ponownie.",
    successTitle: "Wiadomość wysłana!",
    successMessage: "Odpiszemy do Ciebie tak szybko jak to możliwe.",
  },
  // Rating
  rating: {
    title: "Oceń Naszą Aplikację",
    howWouldYouRate: "Jak oceniasz naszą aplikację TopDarter?",
    star: "gwiazdka",
    stars: "gwiazdki",
    stars5: "gwiazdek",
    comment: "Powiedz nam więcej",
    optional: "opcjonalnie",
    commentPlaceholder: "Podziel się swoimi przemyśleniami o aplikacji...",
    submit: "Wyślij Ocenę",
    submitting: "Wysyłanie...",
    submitError: "Nie udało się wysłać oceny. Spróbuj ponownie.",
    successTitle: "Dziękujemy!",
    successMessage: "Cenimy Twoją opinię!",
  }
} as const;
