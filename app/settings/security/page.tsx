"use client";

import { SecurityCard } from "./_components/SecurityCard";
import { MfaStatus } from "./_components/MfaStatus";
import { MfaEnroll } from "./_components/MfaEnroll";
import { MfaFactorList } from "./_components/MfaFactorList";
import { MfaEnableSection } from "./_components/MfaEnableSection";
import { useMfaSettings } from "./_hooks/useMfaSettings";
import { useResetMfa } from "./_hooks/useResetMfa";
import { useAuth } from "@/app/context/useAuth";

export default function SecuritySettingsPage() {
  const { user, role } = useAuth();
  const mfa = useMfaSettings();
  const { resetMfa } = useResetMfa();
  const displayName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split("@")[0] ||
    "Utilizator";

  return (
    <div className="space-bg min-h-dvh text-white">
      <div className="mx-auto max-w-4xl px-4 py-10">
        <div>
          <div>
            <h1 className="text-3xl font-bold">Profilul meu</h1>
            <p className="mt-2 text-white/70">
              Gestionează informațiile contului și setările de securitate.
            </p>
          </div>
        </div>

        <div className="mt-8 space-y-6">
          <SecurityCard title="Datele contului">
            <dl className="grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-sm text-white/60">Nume</dt>
                <dd className="mt-1 font-medium">{displayName}</dd>
              </div>
              <div>
                <dt className="text-sm text-white/60">Email</dt>
                <dd className="mt-1 break-all font-medium">{user?.email}</dd>
              </div>
              <div>
                <dt className="text-sm text-white/60">Tip cont</dt>
                <dd className="mt-1 font-medium">{role === "admin" ? "Administrator" : "Utilizator"}</dd>
              </div>
            </dl>
          </SecurityCard>

          <SecurityCard title="Securitate și autentificare în 2 pași (2FA)">
            <MfaStatus
              loading={mfa.loading}
              error={mfa.error}
              hasTotpFactor={mfa.hasTotpFactor}
              aalLabel={mfa.aalLabel}
            />

            <MfaEnableSection
              loading={mfa.loading}
              qrCode={mfa.qrCode}
              actionLoading={mfa.actionLoading}
              hasTotpFactor={mfa.hasTotpFactor}
              onStartEnroll={mfa.startEnroll}
            />

            <MfaEnroll
              qrCode={mfa.qrCode}
              secret={mfa.secret}
              code={mfa.code}
              setCode={mfa.setCode}
              loading={mfa.actionLoading}
              onVerify={mfa.verifyEnroll}
            />

            <MfaFactorList
              factors={mfa.totpFactors}
              loading={mfa.actionLoading}
              onDisable={mfa.disableFactor}
            />
          </SecurityCard>
        </div>
      </div>
    </div>
  );
}