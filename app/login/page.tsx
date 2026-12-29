"use client";

import { Suspense, useEffect } from "react";
import { useRouter } from "next/navigation";
import { LoginCard } from "./_components/LoginCard";
import { LoginForm } from "./_components/LoginForm";
import { useLoginForm } from "./_hooks/useLoginForm";
import { useAuth } from "@/app/context/AuthContext";

function LoginFormWrapper() {
  const {
    email,
    setEmail,
    password,
    setPassword,
    loading,
    errorMsg,
    forgotMsg,
    forgotError,
    handleLogin,
    handleForgotPassword,
  } = useLoginForm();

  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  // Dacă utilizatorul e deja autentificat, nu mai are ce căuta pe pagina de login.
  useEffect(() => {
    if (!authLoading && user) {
      router.replace("/home");
    }
  }, [authLoading, user, router]);

  if (authLoading) {
    return (
      <div className="space-bg flex h-dvh items-center justify-center overflow-hidden p-6">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cyan-400" />
      </div>
    );
  }

  if (user) {
    return null;
  }

  return (
    <div
      className="space-bg flex h-dvh items-center justify-center overflow-hidden p-6"
      data-testid="login-page"
    >
      <LoginCard>
        <LoginForm
          email={email}
          setEmail={setEmail}
          password={password}
          setPassword={setPassword}
          loading={loading}
          errorMsg={errorMsg}
          forgotMsg={forgotMsg}
          forgotError={forgotError}
          onSubmit={handleLogin}
          onForgotPassword={handleForgotPassword}
          hydrated={true}
        />
      </LoginCard>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="space-bg flex h-dvh items-center justify-center">Loading...</div>}>
      <LoginFormWrapper />
    </Suspense>
  );
}
