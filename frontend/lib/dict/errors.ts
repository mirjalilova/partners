import type { DictFragment } from "./types";

// Keyed by the EXACT backend (Uzbek) HTTPException detail string, so t(e.message)
// returns the message in the current language. Unknown messages fall back to the original.
export const dictErrors: DictFragment = {
  "Email yoki parol noto'g'ri": { uz: "Email yoki parol noto'g'ri", en: "Wrong email or password", ru: "Неверная почта или пароль" },
  "Kirish kodi noto'g'ri": { uz: "Kirish kodi noto'g'ri", en: "Wrong access code", ru: "Неверный код доступа" },
  "Kod noto'g'ri": { uz: "Kod noto'g'ri", en: "Wrong code", ru: "Неверный код" },
  "Verification Code noto'g'ri": { uz: "Verification Code noto'g'ri", en: "Wrong Verification Code", ru: "Неверный Verification Code" },
  "Parol noto'g'ri": { uz: "Parol noto'g'ri", en: "Wrong password", ru: "Неверный пароль" },
  "Joriy parol noto'g'ri": { uz: "Joriy parol noto'g'ri", en: "Current password is wrong", ru: "Неверный текущий пароль" },
  "Yangi parol kamida 4 belgi bo'lsin": { uz: "Yangi parol kamida 4 belgi bo'lsin", en: "New password must be at least 4 characters", ru: "Новый пароль не менее 4 символов" },
  "Parol kamida 4 belgi bo'lsin": { uz: "Parol kamida 4 belgi bo'lsin", en: "Password must be at least 4 characters", ru: "Пароль не менее 4 символов" },
  "Havola noto'g'ri yoki eskirgan": { uz: "Havola noto'g'ri yoki eskirgan", en: "The link is invalid or expired", ru: "Ссылка неверна или устарела" },
  "Shartnoma allaqachon imzolangan": { uz: "Shartnoma allaqachon imzolangan", en: "The contract is already signed", ru: "Договор уже подписан" },
  "Bu email allaqachon ro'yxatdan o'tgan": { uz: "Bu email allaqachon ro'yxatdan o'tgan", en: "This email is already registered", ru: "Эта почта уже зарегистрирована" },
  "Bu email allaqachon band": { uz: "Bu email allaqachon band", en: "This email is already taken", ru: "Эта почта уже занята" },
  "Bu email allaqachon mavjud": { uz: "Bu email allaqachon mavjud", en: "This email already exists", ru: "Эта почта уже существует" },
  "Mijoz hali imzolamagan": { uz: "Mijoz hali imzolamagan", en: "The client has not signed yet", ru: "Клиент ещё не подписал" },
  "Shartnoma topilmadi": { uz: "Shartnoma topilmadi", en: "Contract not found", ru: "Договор не найден" },
  "Shablon topilmadi": { uz: "Shablon topilmadi", en: "Template not found", ru: "Шаблон не найден" },
  "Hamkor topilmadi": { uz: "Hamkor topilmadi", en: "Partner not found", ru: "Партнёр не найден" },
  "Bunday Contract ID topilmadi": { uz: "Bunday Contract ID topilmadi", en: "No such Contract ID", ru: "Такой Contract ID не найден" },
  "Shartnoma bekor qilingan": { uz: "Shartnoma bekor qilingan", en: "The contract has been revoked", ru: "Договор аннулирован" },
  "Shartnoma hali tasdiqlanmagan": { uz: "Shartnoma hali tasdiqlanmagan", en: "The contract is not approved yet", ru: "Договор ещё не подтверждён" },
  "Hujjat hash mos kelmadi (o'zgartirilgan)": { uz: "Hujjat hash mos kelmadi (o'zgartirilgan)", en: "Document hash mismatch (altered)", ru: "Хеш документа не совпадает (изменён)" },
  "PDF topilmadi": { uz: "PDF topilmadi", en: "PDF not found", ru: "PDF не найден" },
  "Avtorizatsiya talab qilinadi": { uz: "Avtorizatsiya talab qilinadi", en: "Authorization required", ru: "Требуется авторизация" },
  "Ruxsat yo'q": { uz: "Ruxsat yo'q", en: "Access denied", ru: "Доступ запрещён" },
  "Faqat .docx yoki .pdf qo'llab-quvvatlanadi": { uz: "Faqat .docx yoki .pdf qo'llab-quvvatlanadi", en: "Only .docx or .pdf is supported", ru: "Поддерживаются только .docx или .pdf" },
  "Bu sahifa boshqa rol uchun mo'ljallangan": { uz: "Bu sahifa boshqa rol uchun mo'ljallangan", en: "This page is for a different role", ru: "Эта страница для другой роли" },
};
