"use client";

import PasswordInput from "@/components/PasswordInput";
import { PasswordStrength } from "./PasswordStrength";
import { RegisterTermsField } from "./RegisterTermsField";
import { RegisterMessages } from "./RegisterMessages";
import { RegisterSubmitButton } from "./RegisterSubmitButton";
import { useRegisterForm } from "../_hooks/useRegisterForm";

export function RegisterForm({
  form,
}: {
  form: ReturnType<typeof useRegisterForm>;
}) {
  const inputBase =
    "w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none placeholder:text-white/40 focus:border-white/25 focus:ring-4 focus:ring-white/10 transition";

  return (
    // eslint-disable-next-line react-hooks/refs -- form.* props incl. refs read in JSX
    <form onSubmit={form.handleRegister} className="mt-6 flex flex-col gap-3">
      <label className="text-sm text-white/70">Email</label>
      <input
        // eslint-disable-next-line react-hooks/refs -- form.* props incl. refs read in JSX
        ref={form.emailRef}
        type="email"
        placeholder="Email"
        className={`${inputBase} ${
          // eslint-disable-next-line react-hooks/refs -- form.* props incl. refs read in JSX
          form.emailInvalid ? "border-red-500/60 focus:ring-red-500/20" : ""
        }`}
        // eslint-disable-next-line react-hooks/refs -- form.* props incl. refs read in JSX
        value={form.email}
        // eslint-disable-next-line react-hooks/refs -- form.* props incl. refs read in JSX
        onChange={(e) => form.setEmail(e.target.value)}
        autoComplete="email"
        // eslint-disable-next-line react-hooks/refs -- form.* props incl. refs read in JSX
        disabled={form.loading}
      />

      <label className="mt-2 text-sm text-white/70">Parolă</label>
      // eslint-disable-next-line react-hooks/refs -- form.* props incl. refs read in JSX
      <div ref={form.passWrapRef}>
        <PasswordInput
          // eslint-disable-next-line react-hooks/refs -- form.* props incl. refs read in JSX
          value={form.password}
          // eslint-disable-next-line react-hooks/refs -- form.* props incl. refs read in JSX
          onChange={form.setPassword}
          placeholder="Parolă"
          className="w-full"
          inputClassName={inputBase}
          autoComplete="new-password"
          // eslint-disable-next-line react-hooks/refs -- form.* props incl. refs read in JSX
          disabled={form.loading}
        />
      </div>

      <PasswordStrength
        // eslint-disable-next-line react-hooks/refs -- form.* props incl. refs read in JSX
        password={form.password}
        // eslint-disable-next-line react-hooks/refs -- form.* props incl. refs read in JSX
        strengthLabel={form.strength.label}
        // eslint-disable-next-line react-hooks/refs -- form.* props incl. refs read in JSX
        strengthScore={form.strength.score}
        // eslint-disable-next-line react-hooks/refs -- form.* props incl. refs read in JSX
        barClass={form.barClass}
        // eslint-disable-next-line react-hooks/refs -- form.* props incl. refs read in JSX
        req={form.req}
      />

      <label className="mt-2 text-sm text-white/70">Confirmă parola</label>
      // eslint-disable-next-line react-hooks/refs -- form.* props incl. refs read in JSX
      <div ref={form.pass2WrapRef}>
        <PasswordInput
          // eslint-disable-next-line react-hooks/refs -- form.* props incl. refs read in JSX
          value={form.password2}
          // eslint-disable-next-line react-hooks/refs -- form.* props incl. refs read in JSX
          onChange={form.setPassword2}
          placeholder="Confirmă parola"
          className="w-full"
          inputClassName={inputBase}
          autoComplete="new-password"
          // eslint-disable-next-line react-hooks/refs -- form.* props incl. refs read in JSX
          disabled={form.loading}
        />
      </div>

      <RegisterTermsField
        // eslint-disable-next-line react-hooks/refs -- form.* props incl. refs read in JSX
        termsRef={form.termsRef}
        // eslint-disable-next-line react-hooks/refs -- form.* props incl. refs read in JSX
        acceptTerms={form.acceptTerms}
        // eslint-disable-next-line react-hooks/refs -- form.* props incl. refs read in JSX
        setAcceptTerms={form.setAcceptTerms}
        // eslint-disable-next-line react-hooks/refs -- form.* props incl. refs read in JSX
        loading={form.loading}
      />

      <RegisterMessages
        // eslint-disable-next-line react-hooks/refs -- form.* props incl. refs read in JSX
        errorMsg={form.errorMsg}
        // eslint-disable-next-line react-hooks/refs -- form.* props incl. refs read in JSX
        successMsg={form.successMsg}
        // eslint-disable-next-line react-hooks/refs -- form.* props incl. refs read in JSX
        goToLogin={form.goToLogin}
      />

      // eslint-disable-next-line react-hooks/refs -- form.* props incl. refs read in JSX
      <RegisterSubmitButton loading={form.loading} />
    </form>
  );
}