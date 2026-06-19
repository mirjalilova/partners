import LoginForm from "@/components/LoginForm";

export default function OwnerLogin() {
  return (
    <LoginForm
      title="Business Owner kirish"
      subtitle="Shablon tanlang, mijozga havola yuboring va tasdiqlang."
      expectedRole="owner"
      redirectTo="/app"
    />
  );
}
