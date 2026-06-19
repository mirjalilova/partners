import LoginForm from "@/components/LoginForm";

export default function AdminLogin() {
  return (
    <LoginForm
      title="Admin paneliga kirish"
      subtitle="Yurist sifatida biznes profillari va shablonlarni boshqaring."
      expectedRole="admin"
      redirectTo="/admin"
    />
  );
}
