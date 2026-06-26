import type { DictFragment } from "./types";

export const dictClient: DictFragment = {
  // Structured client form
  "client.lastName": { uz: "Familiya", en: "Last name", ru: "Фамилия" },
  "client.firstName": { uz: "Ism", en: "First name", ru: "Имя" },
  "client.middleName": { uz: "Sharif", en: "Middle name", ru: "Отчество" },
  "client.middleNameOptional": { uz: "Sharifi (ixtiyoriy)", en: "Patronymic (optional)", ru: "Отчество (необязательно)" },
  "client.address": { uz: "Manzil", en: "Address", ru: "Адрес" },
  "client.region": { uz: "Viloyat", en: "Region", ru: "Область" },
  "client.district": { uz: "Tuman / Shahar", en: "District / City", ru: "Район / Город" },
  "client.street": { uz: "Ko'cha", en: "Street", ru: "Улица" },
  "client.streetPlaceholder": { uz: "Ko'cha nomi", en: "Street name", ru: "Название улицы" },
  "client.house": { uz: "Uy raqami", en: "House no.", ru: "Дом №" },
  "client.apartment": { uz: "Xonadon", en: "Apartment", ru: "Квартира" },
  "client.optional": { uz: "ixtiyoriy", en: "optional", ru: "необязательно" },
  "client.select": { uz: "Tanlang", en: "Select", ru: "Выберите" },
  "client.selectRegionFirst": { uz: "Avval viloyatni tanlang", en: "Select a region first", ru: "Сначала выберите область" },
  // Validation
  "client.errLastName": { uz: "Familiyani to'g'ri kiriting", en: "Enter a valid last name", ru: "Введите корректную фамилию" },
  "client.errFirstName": { uz: "Ismni to'g'ri kiriting", en: "Enter a valid first name", ru: "Введите корректное имя" },
  "client.errMiddleName": { uz: "Sharifni to'g'ri kiriting", en: "Enter a valid patronymic", ru: "Введите корректное отчество" },
  "client.errPhone": { uz: "Telefon raqamini to'liq kiriting (+998 va 9 raqam)", en: "Enter a full phone number (+998 and 9 digits)", ru: "Введите полный номер (+998 и 9 цифр)" },
  "client.errRegion": { uz: "Viloyatni tanlang", en: "Select a region", ru: "Выберите область" },
  "client.errDistrict": { uz: "Tumanni tanlang", en: "Select a district", ru: "Выберите район" },
  "client.errStreet": { uz: "Ko'cha nomini kiriting", en: "Enter the street", ru: "Введите улицу" },
  "client.errRequired": { uz: "majburiy", en: "required", ru: "обязательно" },
  "client.errPassport": { uz: "Pasport formati noto'g'ri (masalan: AB1234567)", en: "Invalid passport format (e.g. AB1234567)", ru: "Неверный формат паспорта (например: AB1234567)" },
  // Review before signing
  "client.reviewContract": { uz: "Shartnomani o'qing", en: "Review the contract", ru: "Ознакомьтесь с договором" },
  "client.reviewHint": { uz: "Quyidagi matn siz imzolaydigan shartnoma. O'qib chiqing, so'ng imzo qo'ying.", en: "Below is the contract you are about to sign. Read it, then sign.", ru: "Ниже — договор, который вы подписываете. Прочитайте, затем подпишите." },
  "client.fullscreen": { uz: "To'liq ekran", en: "Fullscreen", ru: "На весь экран" },
  "client.openFull": { uz: "Hujjatni to'liq ochish", en: "Open full document", ru: "Открыть документ полностью" },
  "client.close": { uz: "Yopish", en: "Close", ru: "Закрыть" },
  // Verification code (to view the PDF / audit on the verify page)
  "client.enterVerificationCode": { uz: "Verification Code kiriting (hujjat pastida)", en: "Enter the Verification Code (printed on the document)", ru: "Введите Verification Code (указан в документе)" },
  "client.verificationCodeHint": { uz: "PDF va audit logni ko'rish uchun hujjatdagi 4 xonali kod kerak.", en: "The 4-digit code on the document is required to view the PDF and audit log.", ru: "Для просмотра PDF и журнала нужен 4-значный код с документа." },
  // Access code gate
  "client.accessCodePrompt": { uz: "Bu shartnoma kirish kodi bilan himoyalangan. Hamkor yuborgan kodni kiriting.", en: "This contract is protected by an access code. Enter the code the partner sent you.", ru: "Этот договор защищён кодом доступа. Введите код, отправленный партнёром." },
  "client.accessCodePlaceholder": { uz: "Kirish kodi", en: "Access code", ru: "Код доступа" },
  "client.openContract": { uz: "Ochish", en: "Open", ru: "Открыть" },
  // app/sign/[token]/page.tsx — stepper
  "client.stepInfo": { uz: "Ma'lumot", en: "Details", ru: "Данные" },
  "client.stepVerify": { uz: "Tasdiqlash", en: "Verification", ru: "Подтверждение" },
  "client.stepSign": { uz: "Imzo", en: "Signature", ru: "Подпись" },

  // app/sign/[token]/page.tsx — general
  "client.signSubtitle": { uz: "Shartnomani to'ldiring va imzolang.", en: "Fill in and sign the contract.", ru: "Заполните и подпишите договор." },
  "client.contractKicker": { uz: "Shartnoma", en: "Contract", ru: "Договор" },
  "client.loading": { uz: "Yuklanmoqda...", en: "Loading...", ru: "Загрузка..." },

  // app/sign/[token]/page.tsx — form step
  "client.fullName": { uz: "F.I.O.", en: "Full name", ru: "Ф.И.О." },
  "client.fullNamePlaceholder": { uz: "Familiya Ism", en: "Last name First name", ru: "Фамилия Имя" },
  "client.phone": { uz: "Telefon raqam", en: "Phone number", ru: "Номер телефона" },
  "client.consent": { uz: "\"Elektron imzo to'g'risida\"gi qonun asosida ushbu hujjatni elektron imzolashga va ma'lumotlarim qayta ishlanishiga roziman.", en: "Under the Law \"On Electronic Signature\", I consent to electronically signing this document and to the processing of my data.", ru: "В соответствии с законом \"Об электронной подписи\" я согласен(на) на электронное подписание данного документа и на обработку моих данных." },
  "client.continueSms": { uz: "Davom etish — SMS kod", en: "Continue — SMS code", ru: "Продолжить — SMS-код" },

  // app/sign/[token]/page.tsx — otp step
  "client.otpPrompt": { uz: "raqamiga yuborilgan kodni kiriting.", en: "Enter the code sent to your number.", ru: "Введите код, отправленный на ваш номер." },
  "client.demoModeCode": { uz: "Demo rejimi — kod:", en: "Demo mode — code:", ru: "Демо-режим — код:" },
  "client.or": { uz: "yoki", en: "or", ru: "или" },
  "client.back": { uz: "Orqaga", en: "Back", ru: "Назад" },
  "client.confirm": { uz: "Tasdiqlash", en: "Confirm", ru: "Подтвердить" },

  // app/sign/[token]/page.tsx — sign step
  "client.drawSignature": { uz: "Imzoingizni chizing", en: "Draw your signature", ru: "Нарисуйте свою подпись" },
  "client.signAndSend": { uz: "Imzolash va yuborish", en: "Sign and send", ru: "Подписать и отправить" },
  "client.sending": { uz: "Yuborilmoqda...", en: "Sending...", ru: "Отправка..." },

  // app/sign/[token]/page.tsx — done step
  "client.signatureAccepted": { uz: "Imzoingiz qabul qilindi", en: "Your signature has been accepted", ru: "Ваша подпись принята" },
  "client.donePartnerConfirm": { uz: "Endi hamkor shartnomani tasdiqlaydi. Yakuniy PDF tayyor bo'lgach sizga yuboriladi.", en: "The partner will now confirm the contract. The final PDF will be sent to you once it is ready.", ru: "Теперь партнёр подтвердит договор. Итоговый PDF будет отправлен вам, как только будет готов." },
  "client.botCta": { uz: "📲 Telegramda kuzating", en: "📲 Track in Telegram", ru: "📲 Следить в Telegram" },
  "client.botHint": { uz: "Botda raqamingizni tasdiqlab, shartnomangizni va PDF'ni olishingiz mumkin.", en: "In the bot, confirm your number to get your contract and the PDF.", ru: "В боте подтвердите номер, чтобы получить договор и PDF." },

  // app/sign/[token]/page.tsx — errors
  "client.errNamePhoneRequired": { uz: "Ism va telefon majburiy", en: "Name and phone are required", ru: "Имя и телефон обязательны" },
  "client.errConsentFirst": { uz: "Avval elektron imzo kelishuvini tasdiqlang", en: "Please accept the electronic signature agreement first", ru: "Сначала примите соглашение об электронной подписи" },
  "client.errSignatureRequired": { uz: "Iltimos, imzo qo'ying", en: "Please provide your signature", ru: "Пожалуйста, поставьте подпись" },

  // app/sign/[token]/page.tsx — shell footer
  "client.footerProtected": { uz: "Contract Flow orqali himoyalangan · ma'lumotlaringiz shifrlanadi", en: "Protected by Contract Flow · your data is encrypted", ru: "Защищено Contract Flow · ваши данные шифруются" },
  "client.secure": { uz: "Xavfsiz", en: "Secure", ru: "Безопасно" },

  // app/verify/[publicId]/page.tsx
  "client.verification": { uz: "Verifikatsiya", en: "Verification", ru: "Верификация" },
  "client.checking": { uz: "Tekshirilmoqda...", en: "Checking...", ru: "Проверка..." },
  "client.documentAuthentic": { uz: "HUJJAT HAQIQIY", en: "DOCUMENT IS AUTHENTIC", ru: "ДОКУМЕНТ ПОДЛИННЫЙ" },
  "client.registeredConfirmed": { uz: "Tizimda ro'yxatdan o'tgan va tasdiqlangan", en: "Registered and verified in the system", ru: "Зарегистрирован и подтверждён в системе" },
  "client.company": { uz: "Kompaniya", en: "Company", ru: "Компания" },
  "client.approvedDate": { uz: "Tasdiqlangan sana", en: "Approval date", ru: "Дата подтверждения" },
  "client.statusLabel": { uz: "Holati", en: "Status", ru: "Статус" },
  "client.clientSignature": { uz: "Mijoz imzosi", en: "Client signature", ru: "Подпись клиента" },
  "client.hashMatch": { uz: "Hash mosligi", en: "Hash match", ru: "Совпадение хеша" },
  "client.present": { uz: "Mavjud", en: "Present", ru: "Имеется" },
  "client.absent": { uz: "Yo'q", en: "None", ru: "Нет" },
  "client.matches": { uz: "✓ Mos", en: "✓ Match", ru: "✓ Совпадает" },
  "client.viewPdf": { uz: "PDF ko'rish", en: "View PDF", ru: "Просмотр PDF" },
  "client.auditReport": { uz: "Audit Report", en: "Audit Report", ru: "Журнал аудита" },
  "client.verificationFailed": { uz: "VERIFICATION FAILED", en: "VERIFICATION FAILED", ru: "ПРОВЕРКА НЕ ПРОЙДЕНА" },
  "client.couldNotVerify": { uz: "Hujjat haqiqiyligini tasdiqlab bo'lmadi", en: "The document's authenticity could not be verified", ru: "Не удалось подтвердить подлинность документа" },
  "client.reason": { uz: "Sabab:", en: "Reason:", ru: "Причина:" },
  "client.statusColon": { uz: "Holat:", en: "Status:", ru: "Статус:" },

  // app/verify/[publicId]/audit/page.tsx
  "client.auditTrail": { uz: "Audit Trail", en: "Audit Trail", ru: "Журнал аудита" },
  "client.immutableLogs": { uz: "o'zgartirib bo'lmaydigan loglar", en: "immutable logs", ru: "неизменяемые журналы" },
  "client.colAction": { uz: "Harakat", en: "Action", ru: "Действие" },
  "client.colIp": { uz: "IP", en: "IP", ru: "IP" },
  "client.colDevice": { uz: "Qurilma", en: "Device", ru: "Устройство" },
  "client.colDateTime": { uz: "Sana va vaqt", en: "Date and time", ru: "Дата и время" },
  "client.backToVerification": { uz: "Verifikatsiya", en: "Verification", ru: "Верификация" },

  // app/verify/[publicId]/audit/page.tsx — ACTION_LABEL map
  "client.action.contract_created": { uz: "Shartnoma yaratildi", en: "Contract created", ru: "Договор создан" },
  "client.action.viewed": { uz: "Mijoz havolani ochdi", en: "Client opened the link", ru: "Клиент открыл ссылку" },
  "client.action.client_signed": { uz: "Mijoz imzoladi", en: "Client signed", ru: "Клиент подписал" },
  "client.action.owner_approved": { uz: "Kompaniya tasdiqladi", en: "Company confirmed", ru: "Компания подтвердила" },
  "client.action.owner_confirmed": { uz: "Kompaniya tasdiqladi", en: "Company confirmed", ru: "Компания подтвердила" },
  "client.action.pdf_downloaded": { uz: "PDF yuklandi", en: "PDF downloaded", ru: "PDF загружен" },
  "client.action.qr_verified": { uz: "QR tekshirildi", en: "QR verified", ru: "QR проверен" },
  "client.action.contract_revoked": { uz: "Shartnoma bekor qilindi", en: "Contract revoked", ru: "Договор отозван" },

  // components/StatusBadge.tsx
  "client.status.draft": { uz: "Qoralama", en: "Draft", ru: "Черновик" },
  "client.status.sent": { uz: "Yuborilgan", en: "Sent", ru: "Отправлено" },
  "client.status.viewed": { uz: "Ochilgan", en: "Opened", ru: "Открыто" },
  "client.status.client_signed": { uz: "Mijoz imzoladi", en: "Client signed", ru: "Клиент подписал" },
  "client.status.owner_confirmed": { uz: "Tasdiqlandi", en: "Confirmed", ru: "Подтверждено" },
  "client.status.completed": { uz: "Tasdiqlandi (ACTIVE)", en: "Confirmed (ACTIVE)", ru: "Подтверждено (ACTIVE)" },
  "client.status.revoked": { uz: "Bekor qilingan", en: "Revoked", ru: "Отозвано" },
};
