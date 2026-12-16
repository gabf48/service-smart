"use client";

import { PricingSchema } from "./_components/PricingSchema";

export default function Pricing() {
  return (
    <main className="min-h-screen space-bg py-16 px-4">
      <PricingSchema />
      <div className="mx-auto max-w-4xl">
        <h1 className="text-4xl font-bold text-white mb-8 text-center">
          Prețuri Reparații Laptop & PC
        </h1>
        <p className="text-lg text-gray-300 mb-12 text-center max-w-2xl mx-auto">
          Prețurile de mai jos sunt orientative. Costul final se confirmă <strong className="text-white">după diagnostic gratuit</strong>, înainte de a începe orice lucrare. Fără costuri ascunse.
        </p>

        <div className="space-y-6">
          {[
            {
              title: "Diagnostic & Evaluare",
              price: "Gratuit",
              description: "Verificare completă hardware & software, identificare problemă, estimare timp & cost.",
            },
            {
              title: "Instalare Windows + Optimizare",
              price: "80–150 RON",
              description: "Instalare curată Windows 10/11, drivere, actualizări, setări performanță, antivirus.",
            },
            {
              title: "Curățare Virusuri / Malware",
              price: "80–150 RON",
              description: "Scanare completă, eliminare infecții, reparare fișiere de sistem corupte, protecție viitoare.",
            },
            {
              title: "Reparații Hardware (ecran, tastatură, bac, sursă, etc.)",
              price: "150–400 RON + piese",
              description: "Înlocuire componente defecte. Costul pieselor se comunică înainte. Muncă cu garanție.",
            },
            {
              title: "Upgrade SSD / RAM",
              price: "100–200 RON + componente",
              description: "Clonare date pe SSD nou, instalare RAM compatibilă, optimizare BIOS.",
            },
            {
              title: "Configurare Rețea / Wi-Fi / Router",
              price: "80–150 RON",
              description: "Setare router, mesh Wi-Fi, extindere semnal, port forwarding, securitate rețea.",
            },
            {
              title: "Recuperare Date",
              price: "150–500 RON",
              description: "Depinde de gravitatea defectului (soft/logic vs. fizic). Evaluare gratuită a șanselor.",
            },
          ].map((service, i) => (
            <article key={i} className="bg-gray-900/50 border border-gray-800 rounded-xl p-6 hover:border-blue-500/50 transition-colors">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h3 className="text-xl font-semibold text-white">{service.title}</h3>
                  <p className="text-gray-400 mt-1">{service.description}</p>
                </div>
                <div className="text-right sm:text-left">
                  <span className="text-2xl font-bold text-blue-400">{service.price}</span>
                </div>
              </div>
            </article>
          ))}
        </div>

        <div className="mt-16 text-center">
          <p className="text-gray-400 mb-6 max-w-2xl mx-auto">
            Nu găsești serviciul căutat? <strong className="text-white">Sună-ne sau scrie-ne</strong> și îți spunem exact ce costă și cât durează, după o discuție scurtă.
          </p>
          <a
            href="tel:+40757180250"
            className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-500 rounded-lg font-semibold text-white transition-colors"
          >
            📞 <span>Sună acum: +40 757 180 250</span>
          </a>
        </div>
      </div>
    </main>
  );
}