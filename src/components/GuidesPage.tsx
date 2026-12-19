import { Globe, Info, Search, ShieldCheck, Smartphone } from 'lucide-react';
import { useState } from 'react';
import type { ScooterModelPreset } from '../types/scooter';
import { getBrowserPlatformHint } from '../utils/bluetooth';

interface GuidesPageProps {
  models: ScooterModelPreset[];
  onSelectModelAndOpen: (modelId: string) => void;
}

export function GuidesPage({ models, onSelectModelAndOpen }: GuidesPageProps) {
  const [search, setSearch] = useState('');
  const platform = getBrowserPlatformHint();

  const normalized = search.trim().toLowerCase();
  const filteredModels = models.filter(
    (m) =>
      !normalized ||
      m.name.toLowerCase().includes(normalized) ||
      m.manufacturer.toLowerCase().includes(normalized) ||
      m.controller.toLowerCase().includes(normalized)
  );

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-white tracking-tight">
          Kompatibilitet og tilkoblingsguide
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Sjekk nettleserstøtte for Web Bluetooth og hvilke kontroller- og strømgrenser som gjelder per modell.
        </p>
      </section>

      {/* Browser Detection & Platform Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-sky-500" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Din nettleser: {platform.browser}
              </h2>
            </div>
            <span
              className={`text-xs font-semibold ${
                platform.supported
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {platform.supported ? 'Støttet' : 'Krever alternativ'}
            </span>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {platform.advice}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-sky-500" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Anbefalt oppsett på iOS og Android
            </h2>
          </div>
          <ul className="space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
            <li>• <strong>PC / Mac / Android:</strong> Bruk Google Chrome eller Microsoft Edge over HTTPS.</li>
            <li>• <strong>iPhone / iPad (iOS):</strong> Safari mangler Web Bluetooth — bruk nettleseren <strong>Bluefy</strong>.</li>
            <li>• <strong>Tips:</strong> Slå av eventuelle produsent-apper i bakgrunnen slik at BLE ikke er opptatt.</li>
          </ul>
        </div>
      </section>

      {/* Compatibility Matrix */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Støttede referansemodeller
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Klikk på «Åpne i oversikt» for å laste inn modellen i testbenken.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrer modell eller kontroller…"
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 font-medium">
                <th className="py-3 px-5">Modell</th>
                <th className="py-3 px-4">Kontroller</th>
                <th className="py-3 px-4">Batteri</th>
                <th className="py-3 px-4 text-right">Anbefalt maks</th>
                <th className="py-3 px-5 text-right">Testbenk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredModels.map((model) => (
                <tr
                  key={model.id}
                  className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="py-3.5 px-5">
                    <p className="font-semibold text-slate-900 dark:text-white text-xs sm:text-sm">
                      {model.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {model.supportedModes}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {model.controller}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {model.batteryConfig}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-right text-slate-800 dark:text-slate-200 whitespace-nowrap">
                    {model.maxSafeCurrentA} A
                  </td>
                  <td className="py-3.5 px-5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onSelectModelAndOpen(model.id)}
                      className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      Åpne i oversikt
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Transparency & Local Privacy */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-2">
          <div className="flex items-center gap-2 text-slate-900 dark:text-white font-semibold text-sm">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>Personvern og lokal kjøring</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Alle filer du laster opp i firmware-inspektøren, profilene du endrer og sjekksummer (SHA-256) beregnes 100 % lokalt i nettleseren din. Ingenting sendes til eksterne servere.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-2">
          <div className="flex items-center gap-2 text-slate-900 dark:text-white font-semibold text-sm">
            <Info className="w-4 h-4 text-sky-500" />
            <span>Om denne applikasjonen</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            VoltLab er et selvstendig webverktøy inspirert av nettleserbaserte SHFW-konfiguratorer. Kildefilene fra eksterne nettsteder kopieres eller ekstraheres ikke; all funksjonalitet er bygget fra bunnen av med åpen Web Bluetooth-teknologi.
          </p>
        </div>
      </section>
    </div>
  );
}
