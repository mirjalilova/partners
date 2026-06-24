import type { DictFragment } from "./types";

// Shell, navigation, auth, landing — the app "chrome".
export const dictCore: DictFragment = {
  // Nav
  "nav.overview": { uz: "Boshqaruv paneli", en: "Dashboard", ru: "Панель" },
  "nav.partners": { uz: "Hamkorlar", en: "Partners", ru: "Партнёры" },
  "nav.contracts": { uz: "Shartnomalar", en: "Contracts", ru: "Договоры" },
  "nav.tariffs": { uz: "Tariflar", en: "Plans", ru: "Тарифы" },
  "nav.myContracts": { uz: "Shartnomalarim", en: "My contracts", ru: "Мои договоры" },
  "nav.newContract": { uz: "Yangi shartnoma", en: "New contract", ru: "Новый договор" },
  "nav.signSeal": { uz: "Imzo va muhr", en: "Signature & seal", ru: "Подпись и печать" },
  "nav.subscription": { uz: "Obuna", en: "Subscription", ru: "Подписка" },
  // Roles / shell
  "role.admin": { uz: "Yurist / Admin", en: "Lawyer / Admin", ru: "Юрист / Админ" },
  "role.owner": { uz: "Hamkor", en: "Partner", ru: "Партнёр" },
  "shell.viewProfile": { uz: "Profilni ko'rish →", en: "View profile →", ru: "Открыть профиль →" },
  "shell.logout": { uz: "Chiqish", en: "Log out", ru: "Выйти" },
  "shell.logoutConfirm": { uz: "Chiqishni tasdiqlang", en: "Confirm logout", ru: "Подтвердите выход" },
  "shell.logoutQ": { uz: "Hisobingizdan rostdan chiqmoqchimisiz?", en: "Are you sure you want to log out?", ru: "Вы действительно хотите выйти?" },
  "shell.yesLogout": { uz: "Ha, chiqish", en: "Yes, log out", ru: "Да, выйти" },
  // Common
  "common.cancel": { uz: "Bekor", en: "Cancel", ru: "Отмена" },
  "common.save": { uz: "Saqlash", en: "Save", ru: "Сохранить" },
  "common.create": { uz: "Yaratish", en: "Create", ru: "Создать" },
  "common.close": { uz: "Yopish", en: "Close", ru: "Закрыть" },
  "common.edit": { uz: "Tahrirlash", en: "Edit", ru: "Изменить" },
  "common.back": { uz: "Orqaga", en: "Back", ru: "Назад" },
  "common.login": { uz: "Kirish", en: "Sign in", ru: "Войти" },
  "common.email": { uz: "Email", en: "Email", ru: "Эл. почта" },
  "common.password": { uz: "Parol", en: "Password", ru: "Пароль" },
  "common.phone": { uz: "Telefon", en: "Phone", ru: "Телефон" },
  "common.fio": { uz: "F.I.O.", en: "Full name", ru: "Ф.И.О." },
  "common.toHome": { uz: "← Bosh sahifaga", en: "← Back to home", ru: "← На главную" },
  // Auth
  "auth.adminTitle": { uz: "Admin paneliga kirish", en: "Admin sign in", ru: "Вход для админа" },
  "auth.adminSub": { uz: "Yurist sifatida hamkor profillari va shablonlarni boshqaring.", en: "Manage partner profiles and templates as a lawyer.", ru: "Управляйте профилями партнёров и шаблонами." },
  "auth.ownerTitle": { uz: "Hamkor kirish", en: "Partner sign in", ru: "Вход для партнёра" },
  "auth.ownerSub": { uz: "Shablon tanlang, mijozga havola yuboring va tasdiqlang.", en: "Pick a template, send the client a link, and approve.", ru: "Выберите шаблон, отправьте ссылку клиенту и подтвердите." },
  "auth.noAccount": { uz: "Hisobingiz yo'qmi?", en: "No account?", ru: "Нет аккаунта?" },
  "auth.haveAccount": { uz: "Hisobingiz bormi?", en: "Already have an account?", ru: "Уже есть аккаунт?" },
  "auth.register": { uz: "Ro'yxatdan o'tish", en: "Register", ru: "Регистрация" },
  "auth.registerSub": { uz: "Hamkor sifatida hisob yarating va shartnomalarni boshqaring.", en: "Create a partner account and manage contracts.", ru: "Создайте аккаунт партнёра и управляйте договорами." },
  "auth.orgName": { uz: "Tashkilot / Hamkor nomi", en: "Organization / Partner name", ru: "Организация / Название партнёра" },
  // Landing
  "landing.badge": { uz: "Legal-tech platforma", en: "Legal-tech platform", ru: "Legal-tech платформа" },
  "landing.heroA": { uz: "Shartnomalarni soniyalarda", en: "Sign contracts in", ru: "Подписывайте договоры за" },
  "landing.heroB": { uz: "imzolang", en: "seconds", ru: "секунды" },
  "landing.heroText": { uz: "Contract Flow — xizmat ko'rsatishdagi ishonchsizlik va pul yo'qotishni kamaytiruvchi tizim. Tayyor shablonga ma'lumotni avtomatik joylashtirib, mijoz bilan elektron imzolangan PDF shartnoma yarating.", en: "Contract Flow reduces distrust and money loss in services. Auto-fill a ready template and create an e-signed PDF contract with your client.", ru: "Contract Flow снижает недоверие и потери в услугах. Автозаполнение шаблона и PDF-договор с электронной подписью клиента." },
  "landing.start": { uz: "Boshlash", en: "Get started", ru: "Начать" },
  "landing.adminPanel": { uz: "Admin paneli", en: "Admin panel", ru: "Панель админа" },
};
