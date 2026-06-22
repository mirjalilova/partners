import LoginForm from "@/components/LoginForm";

export default function OwnerLogin() {
  return (
    <LoginForm
      titleKey="auth.ownerTitle"
      subtitleKey="auth.ownerSub"
      expectedRole="owner"
      redirectTo="/app"
      registerHref="/app/register"
    />
  );
}
