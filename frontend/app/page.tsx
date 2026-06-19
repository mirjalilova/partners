import Link from "next/link";

import Logo from "@/components/Logo";
import {
  IconArrowRight,
  IconBuilding,
  IconCheckCircle,
  IconFile,
  IconLink,
  IconScale,
  IconShield,
  IconSignature,
  IconStamp,
  IconUpload,
} from "@/components/icons";

const FEATURES = [
  { Icon: IconUpload, title: "Dinamik shablonlar", text: "Tayyor .docx blankaga {{o'zgaruvchi}} qo'ying — har safar qaytadan yozmang." },
  { Icon: IconSignature, title: "Elektron imzo", text: "Mijoz telefon yoki kompyuterda barmoq bilan imzo chizadi." },
  { Icon: IconStamp, title: "Ikki tomonlama tasdiq", text: "Mijoz imzolaydi, biznes egasi imzo va muhrini qo'yib tasdiqlaydi." },
  { Icon: IconShield, title: "Yuridik himoya", text: "Audit log (IP, vaqt, qurilma) va shifrlangan ma'lumotlar." },
];

const STEPS = [
  { n: "01", Icon: IconFile, title: "Shablon", text: "Yurist biznes uchun shartnoma shablonini tayyorlaydi." },
  { n: "02", Icon: IconLink, title: "Havola", text: "Biznes egasi shartlarni kiritib mijozga havola yuboradi." },
  { n: "03", Icon: IconSignature, title: "Imzo", text: "Mijoz ma'lumot kiritadi, o'qiydi va imzolaydi." },
  { n: "04", Icon: IconCheckCircle, title: "PDF", text: "Tizim yakuniy PDF yaratib ikkala tomonga yuboradi." },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-white">
      {/* Nav */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Logo />
        <div className="flex items-center gap-2">
          <Link href="/admin/login" className="btn-ghost hidden sm:inline-flex">Admin</Link>
          <Link href="/app/login" className="btn-primary">Kirish <IconArrowRight width={16} height={16} /></Link>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-brand-50 to-white" />
        <div className="mx-auto max-w-4xl px-6 py-20 text-center">
          <span className="badge mb-5 border border-brand-100 bg-white text-brand">
            <IconScale width={14} height={14} /> Legal-tech platforma
          </span>
          <h1 className="text-4xl font-extrabold leading-tight text-brand-900 sm:text-5xl">
            Shartnomalarni soniyalarda <span className="text-accent">imzolang</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-600">
            Contract Flow — xizmat ko'rsatishdagi ishonchsizlik va pul yo'qotishni kamaytiruvchi
            tizim. Tayyor shablonga ma'lumotni avtomatik joylashtirib, mijoz bilan elektron
            imzolangan PDF shartnoma yarating.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/app/login" className="btn-primary px-6 py-3 text-base">
              Boshlash <IconArrowRight width={18} height={18} />
            </Link>
            <Link href="/admin/login" className="btn-outline px-6 py-3 text-base">
              Admin paneli
            </Link>
          </div>
          <p className="mt-4 text-xs text-slate-400">3 daqiqadan kam vaqtda — qog'ozsiz, kelishmovchiliksiz.</p>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-6xl px-6 py-14">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <div key={f.title} className="card transition hover:shadow-lift">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand/10 text-brand">
                <f.Icon width={22} height={22} />
              </span>
              <h3 className="mt-4 font-semibold text-brand-900">{f.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="bg-brand-900 py-16 text-white">
        <div className="mx-auto max-w-6xl px-6">
          <p className="kicker text-accent">Qanday ishlaydi</p>
          <h2 className="mt-2 text-3xl font-bold">To'rt qadamlik oqim</h2>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s) => (
              <div key={s.n} className="relative rounded-2xl border border-white/10 bg-white/5 p-6">
                <span className="text-sm font-bold text-accent">{s.n}</span>
                <span className="mt-3 flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-white">
                  <s.Icon width={20} height={20} />
                </span>
                <h3 className="mt-4 font-semibold">{s.title}</h3>
                <p className="mt-1 text-sm text-slate-300">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Roles CTA */}
      <section className="mx-auto max-w-6xl px-6 py-16">
        <div className="grid gap-5 md:grid-cols-3">
          <RoleCard Icon={IconScale} title="Admin (Yurist)" text="Biznes profillari, shablonlar va monitoring." href="/admin/login" cta="Admin kirish" />
          <RoleCard Icon={IconBuilding} title="Business Owner" text="Shablon tanlang, havola yuboring, tasdiqlang." href="/app/login" cta="Owner kirish" featured />
          <RoleCard Icon={IconSignature} title="Mijoz" text="Ro'yxatdan o'tmaydi — havola orqali imzolaydi." cta="Havola orqali" />
        </div>
      </section>

      <footer className="border-t border-slate-200 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-6 text-sm text-slate-400 sm:flex-row">
          <Logo />
          <p>© 2026 Contract Flow — MVP</p>
        </div>
      </footer>
    </div>
  );
}

function RoleCard({ Icon, title, text, href, cta, featured }: any) {
  const inner = (
    <div className={`card h-full transition ${featured ? "ring-2 ring-brand" : "hover:shadow-lift"}`}>
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand/10 text-brand">
        <Icon width={22} height={22} />
      </span>
      <h3 className="mt-4 text-lg font-semibold text-brand-900">{title}</h3>
      <p className="mt-1.5 text-sm text-slate-500">{text}</p>
      <span className={`mt-4 inline-flex items-center gap-1.5 text-sm font-semibold ${href ? "text-brand" : "text-slate-400"}`}>
        {cta} {href && <IconArrowRight width={15} height={15} />}
      </span>
    </div>
  );
  return href ? <Link href={href}>{inner}</Link> : <div>{inner}</div>;
}
