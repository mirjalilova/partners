import type { DictFragment } from "./types";

export const dictAdmin: DictFragment = {
  // Overview
  "admin.overview.title": { uz: "Boshqaruv paneli", en: "Dashboard", ru: "Панель управления" },
  "admin.overview.subtitle": { uz: "Tizimning umumiy holati va so'nggi faollik.", en: "System overview and recent activity.", ru: "Общее состояние системы и последняя активность." },
  "admin.overview.recentContracts": { uz: "So'nggi shartnomalar", en: "Recent contracts", ru: "Последние договоры" },

  // Stat cards
  "admin.stat.partners": { uz: "Hamkorlar", en: "Partners", ru: "Партнёры" },
  "admin.stat.templates": { uz: "Shablonlar", en: "Templates", ru: "Шаблоны" },
  "admin.stat.totalContracts": { uz: "Jami shartnomalar", en: "Total contracts", ru: "Всего договоров" },
  "admin.stat.completed": { uz: "Yakunlangan", en: "Completed", ru: "Завершённые" },

  // Contracts list
  "admin.contracts.title": { uz: "Barcha shartnomalar", en: "All contracts", ru: "Все договоры" },
  "admin.contracts.subtitle": { uz: "Real vaqt rejimida monitoring.", en: "Real-time monitoring.", ru: "Мониторинг в реальном времени." },
  "admin.contracts.empty": { uz: "Shartnomalar yo'q", en: "No contracts", ru: "Нет договоров" },
  "admin.contracts.emptySub": { uz: "Hamkor shartnoma yaratganda shu yerda ko'rinadi.", en: "Contracts appear here once a partner creates one.", ru: "Договоры появятся здесь, как только партнёр их создаст." },
  "admin.contracts.partnerHeading": { uz: "Shu hamkorning shartnomalari", en: "This partner's contracts", ru: "Договоры этого партнёра" },

  // Contracts table
  "admin.table.contractId": { uz: "Contract ID", en: "Contract ID", ru: "ID договора" },
  "admin.table.client": { uz: "Mijoz", en: "Client", ru: "Клиент" },
  "admin.table.partner": { uz: "Hamkor", en: "Partner", ru: "Партнёр" },
  "admin.partners.search": { uz: "Hamkorni qidirish...", en: "Search partners...", ru: "Поиск партнёров..." },
  "admin.partners.noResults": { uz: "Hech narsa topilmadi", en: "No results", ru: "Ничего не найдено" },
  "admin.partners.sortBy": { uz: "Saralash", en: "Sort by", ru: "Сортировка" },
  "admin.partners.sortAz": { uz: "Nomi (A–Z)", en: "Name (A–Z)", ru: "Имя (А–Я)" },
  "admin.partners.sortCreated": { uz: "Yaratilgan sana", en: "Date created", ru: "По дате создания" },
  "admin.partners.sortTemplates": { uz: "Shablonlar soni", en: "Templates count", ru: "По числу шаблонов" },
  "admin.partners.sortContracts": { uz: "Shartnomalar soni", en: "Contracts count", ru: "По числу договоров" },
  // Tariffs (plans) management
  "admin.tariffs.title": { uz: "Tariflar", en: "Plans", ru: "Тарифы" },
  "admin.tariffs.subtitle": { uz: "Obuna rejalarini qo'shing, tahrirlang yoki o'chiring", en: "Add, edit or delete subscription plans", ru: "Добавляйте, редактируйте или удаляйте тарифы" },
  "admin.tariffs.new": { uz: "Yangi tarif", en: "New plan", ru: "Новый тариф" },
  "admin.tariffs.edit": { uz: "Tarifni tahrirlash", en: "Edit plan", ru: "Редактировать тариф" },
  "admin.tariffs.empty": { uz: "Hali tarif yo'q", en: "No plans yet", ru: "Тарифов пока нет" },
  "admin.tariffs.emptySub": { uz: "Birinchi tarifni qo'shing.", en: "Add your first plan.", ru: "Добавьте первый тариф." },
  "admin.tariffs.name": { uz: "Nomi", en: "Name", ru: "Название" },
  "admin.tariffs.months": { uz: "Oylar", en: "Months", ru: "Месяцы" },
  "admin.tariffs.price": { uz: "Narx (so'm)", en: "Price (UZS)", ru: "Цена (сум)" },
  "admin.tariffs.discount": { uz: "Chegirma %", en: "Discount %", ru: "Скидка %" },
  "admin.tariffs.featuresLabel": { uz: "Imkoniyatlar (har qatorda bittadan)", en: "Features (one per line)", ru: "Возможности (по одной в строке)" },
  "admin.tariffs.featuresHint": { uz: "Cheksiz shartnomalar\nQR tekshiruv\n...", en: "Unlimited contracts\nQR verification\n...", ru: "Безлимитные договоры\nQR-проверка\n..." },
  "admin.tariffs.popular": { uz: "Ommabop (ajratiladi)", en: "Popular (highlighted)", ru: "Популярный (выделен)" },
  "admin.tariffs.active": { uz: "Faol (ko'rinadi)", en: "Active (visible)", ru: "Активен (виден)" },
  "admin.tariffs.inactive": { uz: "Nofaol", en: "Inactive", ru: "Неактивен" },
  "admin.tariffs.order": { uz: "Tartib", en: "Order", ru: "Порядок" },
  "admin.tariffs.features": { uz: "imkoniyat", en: "features", ru: "возможностей" },
  "admin.tariffs.errName": { uz: "Tarif nomini kiriting", en: "Enter a plan name", ru: "Введите название тарифа" },
  "admin.tariffs.created": { uz: "Tarif qo'shildi.", en: "Plan created.", ru: "Тариф создан." },
  "admin.tariffs.updated": { uz: "Tarif yangilandi.", en: "Plan updated.", ru: "Тариф обновлён." },
  "admin.tariffs.deleted": { uz: "Tarif o'chirildi.", en: "Plan deleted.", ru: "Тариф удалён." },
  "admin.tariffs.deleteConfirm": { uz: "Bu tarifni o'chirasizmi?", en: "Delete this plan?", ru: "Удалить этот тариф?" },
  "admin.tariffs.i18nHint": { uz: "Har til uchun nom va imkoniyatlarni alohida yozing. RU/EN bo'sh bo'lsa — UZ ishlatiladi.", en: "Write the name and features for each language. If RU/EN is empty, UZ is used.", ru: "Заполните название и возможности для каждого языка. Если RU/EN пусто — берётся UZ." },
  "admin.table.phone": { uz: "Telefon", en: "Phone", ru: "Телефон" },
  "admin.table.status": { uz: "Holat", en: "Status", ru: "Статус" },
  "admin.table.details": { uz: "Batafsil →", en: "Details →", ru: "Подробнее →" },

  // Contract steps (timeline)
  "admin.step.draft": { uz: "Yaratildi", en: "Created", ru: "Создан" },
  "admin.step.sent": { uz: "Yuborildi", en: "Sent", ru: "Отправлен" },
  "admin.step.viewed": { uz: "Ko'rildi", en: "Viewed", ru: "Просмотрен" },
  "admin.step.clientSigned": { uz: "Mijoz imzoladi", en: "Client signed", ru: "Клиент подписал" },
  "admin.step.ownerConfirmed": { uz: "Tasdiqlandi", en: "Confirmed", ru: "Подтверждён" },
  "admin.step.completed": { uz: "Yakunlandi", en: "Completed", ru: "Завершён" },

  // Audit actions
  "admin.audit.contractCreated": { uz: "Shartnoma yaratildi", en: "Contract created", ru: "Договор создан" },
  "admin.audit.viewed": { uz: "Mijoz havolani ochdi", en: "Client opened the link", ru: "Клиент открыл ссылку" },
  "admin.audit.clientSigned": { uz: "Mijoz imzoladi", en: "Client signed", ru: "Клиент подписал" },
  "admin.audit.ownerApproved": { uz: "Hamkor tasdiqladi", en: "Partner approved", ru: "Партнёр подтвердил" },
  "admin.audit.ownerConfirmed": { uz: "Hamkor tasdiqladi", en: "Partner approved", ru: "Партнёр подтвердил" },
  "admin.audit.pdfDownloaded": { uz: "PDF yuklandi", en: "PDF downloaded", ru: "PDF загружен" },
  "admin.audit.qrVerified": { uz: "QR tekshirildi", en: "QR verified", ru: "QR проверен" },
  "admin.audit.contractRevoked": { uz: "Shartnoma bekor qilindi", en: "Contract revoked", ru: "Договор отозван" },

  // Contract detail modal
  "admin.detail.loading": { uz: "Yuklanmoqda...", en: "Loading...", ru: "Загрузка..." },
  "admin.detail.revokedPre": { uz: "Shartnoma", en: "The contract is", ru: "Договор" },
  "admin.detail.revokedBold": { uz: "bekor qilingan", en: "revoked", ru: "отозван" },
  "admin.detail.revokedPost": { uz: "Verifikatsiyada FAILED ko'rsatiladi.", en: "Verification will show FAILED.", ru: "При проверке будет показано FAILED." },
  "admin.detail.verification": { uz: "Verifikatsiya", en: "Verification", ru: "Проверка" },
  "admin.detail.auditLog": { uz: "Audit log", en: "Audit log", ru: "Журнал аудита" },
  "admin.detail.ownerEntered": { uz: "Hamkor kiritgan", en: "Entered by partner", ru: "Введено партнёром" },
  "admin.detail.client": { uz: "Mijoz", en: "Client", ru: "Клиент" },
  "admin.detail.fio": { uz: "F.I.O.", en: "Full name", ru: "Ф.И.О." },
  "admin.detail.phone": { uz: "Telefon", en: "Phone", ru: "Телефон" },
  "admin.detail.noData": { uz: "Ma'lumot yo'q", en: "No data", ru: "Нет данных" },
  "admin.detail.signatures": { uz: "Imzolar", en: "Signatures", ru: "Подписи" },
  "admin.detail.clientSignature": { uz: "Mijoz imzosi", en: "Client signature", ru: "Подпись клиента" },
  "admin.detail.ownerSignature": { uz: "Hamkor imzosi", en: "Partner signature", ru: "Подпись партнёра" },
  "admin.detail.seal": { uz: "Muhr", en: "Seal", ru: "Печать" },
  "admin.detail.authenticity": { uz: "Haqiqiylik", en: "Authenticity", ru: "Подлинность" },
  "admin.detail.contractIdLabel": { uz: "Contract ID", en: "Contract ID", ru: "ID договора" },
  "admin.detail.verificationCode": { uz: "Verification Code", en: "Verification Code", ru: "Код проверки" },
  "admin.detail.approved": { uz: "Tasdiqlangan", en: "Approved", ru: "Подтверждён" },
  "admin.detail.copy": { uz: "Nusxalash", en: "Copy", ru: "Копировать" },
  "admin.detail.auditTrail": { uz: "Audit trail", en: "Audit trail", ru: "История аудита" },
  "admin.detail.action": { uz: "Harakat", en: "Action", ru: "Действие" },
  "admin.detail.ip": { uz: "IP", en: "IP", ru: "IP" },
  "admin.detail.date": { uz: "Sana", en: "Date", ru: "Дата" },
  "admin.detail.noLog": { uz: "Log yo'q", en: "No log", ru: "Нет записей" },
  "admin.detail.backToPartners": { uz: "← Hamkorlar", en: "← Partners", ru: "← Партнёры" },

  // Toasts
  "admin.toast.hashCopied": { uz: "Hash nusxalandi.", en: "Hash copied.", ru: "Хеш скопирован." },
  "admin.toast.copyFailed": { uz: "Nusxalab bo'lmadi", en: "Couldn't copy", ru: "Не удалось скопировать" },
  "admin.toast.copiedSuffix": { uz: "nusxalandi.", en: "copied.", ru: "скопирован." },
  "admin.toast.partnerCreated": { uz: "Hamkor yaratildi.", en: "Partner created.", ru: "Партнёр создан." },
  "admin.toast.partnerUpdated": { uz: "Hamkor yangilandi.", en: "Partner updated.", ru: "Партнёр обновлён." },
  "admin.toast.statusUpdated": { uz: "Status o'zgartirildi.", en: "Status changed.", ru: "Статус изменён." },
  "admin.status.title": { uz: "Holat", en: "Status", ru: "Статус" },
  "admin.status.active": { uz: "Faol", en: "Active", ru: "Активен" },
  "admin.status.suspended": { uz: "To'xtatilgan", en: "Suspended", ru: "Приостановлен" },
  "admin.status.blocked": { uz: "Bloklangan", en: "Blocked", ru: "Заблокирован" },
  "admin.status.blockedHint": { uz: "Bu hamkor egasi tizimga kira olmaydi va shartnoma yubora olmaydi.", en: "This partner owner cannot log in or send contracts.", ru: "Этот владелец партнёра не может войти и отправлять договоры." },

  // Copy labels (used in "<label> copied." toast)
  "admin.copyLabel.name": { uz: "Ism", en: "Name", ru: "Имя" },
  "admin.copyLabel.email": { uz: "Email", en: "Email", ru: "Эл. почта" },
  "admin.copyLabel.phone": { uz: "Telefon", en: "Phone", ru: "Телефон" },
  "admin.copyLabel.password": { uz: "Parol", en: "Password", ru: "Пароль" },

  // Partners list
  "admin.partners.title": { uz: "Hamkorlar", en: "Partners", ru: "Партнёры" },
  "admin.partners.subtitle": { uz: "Har bir hamkor uchun profil va kirish hisobini yarating. Ichiga kirib shablon va shartnomalarini boshqaring.", en: "Create a profile and login account for each partner. Open one to manage its templates and contracts.", ru: "Создайте профиль и учётную запись для каждого партнёра. Откройте его, чтобы управлять шаблонами и договорами." },
  "admin.partners.new": { uz: "Yangi hamkor", en: "New partner", ru: "Новый партнёр" },
  "admin.partners.empty": { uz: "Hali hamkor yo'q", en: "No partners yet", ru: "Партнёров пока нет" },
  "admin.partners.emptySub": { uz: "Birinchi hamkor profilini yarating.", en: "Create your first partner profile.", ru: "Создайте первый профиль партнёра." },
  "admin.partners.enter": { uz: "Ichiga kirish →", en: "Open →", ru: "Открыть →" },

  // Units (count + unit)
  "admin.unit.templates": { uz: "shablon", en: "templates", ru: "шаблонов" },
  "admin.unit.contracts": { uz: "shartnoma", en: "contracts", ru: "договоров" },

  // Forms (create / edit partner)
  "admin.form.partnerName": { uz: "Hamkor nomi", en: "Partner name", ru: "Название партнёра" },
  "admin.form.ownerFio": { uz: "Egasi F.I.O.", en: "Owner full name", ru: "Ф.И.О. владельца" },
  "admin.form.ownerEmail": { uz: "Egasi email", en: "Owner email", ru: "Эл. почта владельца" },
  "admin.form.phone": { uz: "Telefon", en: "Phone", ru: "Телефон" },
  "admin.form.ownerPassword": { uz: "Egasi paroli", en: "Owner password", ru: "Пароль владельца" },
  "admin.form.position": { uz: "Lavozim", en: "Position", ru: "Должность" },
  "admin.form.positionPlaceholder": { uz: "masalan: Direktor", en: "e.g. Director", ru: "например: Директор" },
  "admin.form.newPassword": { uz: "Yangi parol (bo'sh qoldirsangiz o'zgarmaydi)", en: "New password (leave blank to keep current)", ru: "Новый пароль (оставьте пустым, чтобы не менять)" },
  "admin.form.cancel": { uz: "Bekor", en: "Cancel", ru: "Отмена" },
  "admin.form.create": { uz: "Yaratish", en: "Create", ru: "Создать" },
  "admin.form.save": { uz: "Saqlash", en: "Save", ru: "Сохранить" },
  "admin.form.edit": { uz: "Tahrirlash", en: "Edit", ru: "Изменить" },
  "admin.form.close": { uz: "Yopish", en: "Close", ru: "Закрыть" },

  // Partner edit modal
  "admin.editPartner.title": { uz: "Hamkorni tahrirlash", en: "Edit partner", ru: "Изменить партнёра" },

  // Access account block
  "admin.account.title": { uz: "Kirish hisobi (hamkor egasiga bering)", en: "Login account (give to the partner owner)", ru: "Учётная запись (передайте владельцу партнёра)" },
  "admin.account.fio": { uz: "F.I.O.", en: "Full name", ru: "Ф.И.О." },
  "admin.account.email": { uz: "Email", en: "Email", ru: "Эл. почта" },
  "admin.account.phone": { uz: "Telefon", en: "Phone", ru: "Телефон" },
  "admin.account.position": { uz: "Lavozim", en: "Position", ru: "Должность" },
  "admin.account.password": { uz: "Parol", en: "Password", ru: "Пароль" },
  "admin.account.loading": { uz: "Hisob ma'lumotlari yuklanmoqda...", en: "Loading account details...", ru: "Загрузка данных учётной записи..." },

  // Subtabs
  "admin.subtab.templates": { uz: "Shablonlar", en: "Templates", ru: "Шаблоны" },
  "admin.subtab.contracts": { uz: "Shartnomalar", en: "Contracts", ru: "Договоры" },

  // Templates subtab
  "admin.templates.heading": { uz: "Shu hamkorning shablonlari", en: "This partner's templates", ru: "Шаблоны этого партнёра" },
  "admin.templates.new": { uz: "Yangi shablon", en: "New template", ru: "Новый шаблон" },
  "admin.templates.empty": { uz: "Shablon yo'q", en: "No templates", ru: "Нет шаблонов" },
  "admin.templates.emptySub": { uz: "«Yangi shablon» bosib shu hamkor uchun shablon yarating.", en: "Click \"New template\" to create one for this partner.", ru: "Нажмите «Новый шаблон», чтобы создать его для этого партнёра." },
  "admin.templates.noVars": { uz: "O'zgaruvchi yo'q", en: "No variables", ru: "Нет переменных" },
  "admin.templates.open": { uz: "Ochib ko'rish →", en: "Open →", ru: "Открыть →" },

  // Roles (variable chips)
  "admin.role.client": { uz: "mijoz", en: "client", ru: "клиент" },
  "admin.role.owner": { uz: "egasi", en: "owner", ru: "владелец" },

  // Template preview modal
  "admin.preview.docxNoPreview": { uz: "Bu shablon .docx fayldan yuklangan — matn preview mavjud emas.", en: "This template was uploaded from a .docx file — text preview is not available.", ru: "Этот шаблон загружен из файла .docx — предпросмотр текста недоступен." },

  // Template builder
  "admin.builder.title": { uz: "Shablon konstruktori", en: "Template builder", ru: "Конструктор шаблонов" },
  "admin.builder.editTitle": { uz: "Shablonni tahrirlash", en: "Edit template", ru: "Изменить шаблон" },
  "admin.builder.subtitle": { uz: "Matnni yozing va o'ng tomondan o'zgaruvchilarni bosib qo'shing.", en: "Write the text and click the variables on the right to insert them.", ru: "Напишите текст и добавляйте переменные, нажимая на них справа." },
};
