import LoginForm from "@/components/LoginForm";

export default function AdminLogin() {
  return (
    <LoginForm
      titleKey="auth.adminTitle"
      subtitleKey="auth.adminSub"
      expectedRole="admin"
      redirectTo="/admin"
    />
  );
}
