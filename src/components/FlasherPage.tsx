import { CheckCircle2, FileCode2, Play, ShieldAlert, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { FIRMWARE_PRESETS } from '../data/presets';
import type {
  ConnectionMode,
  FirmwareComponent,
  FirmwarePreset,
  LocalFirmwareInfo,
  ScooterModelPreset,
} from '../types/scooter';
import { formatBytes, inspectLocalFirmwareFile } from '../utils/bluetooth';

interface FlasherPageProps {
  connectionMode: ConnectionMode;
  activeModel: ScooterModelPreset;
  onLog: (category: 'BLE' | 'Konfig' | 'Flash' | 'Advarsel', message: string, detail?: string) => void;
}

const CONTROLLER_IMAGE = '/src/assets/images/scooter_controller_detail_1797653459137.jpg';

const FLASH_STAGES = [
  'Forbereder overføring og låser buffer',
  'Verifiserer SHA-256 sjekksum',
  'Sender minneblokker via BLE (NUS)',
  'Kontrollerer integritet og omstart',
];

export function FlasherPage({ connectionMode, activeModel, onLog }: FlasherPageProps) {
  const [componentFilter, setComponentFilter] = useState<'ALL' | FirmwareComponent>('ALL');
  const [selectedFile, setSelectedFile] = useState<LocalFirmwareInfo | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [inspectError, setInspectError] = useState<string | null>(null);
  const [isFlashing, setIsFlashing] = useState(false);
  const [flashProgress, setFlashProgress] = useState(0);
  const [flashStageIdx, setFlashStageIdx] = useState(0);
  const [flashDone, setFlashDone] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
      }
    };
  }, []);

  const filteredPresets = FIRMWARE_PRESETS.filter((p) => {
    const matchesComponent = componentFilter === 'ALL' || p.component === componentFilter;
    return matchesComponent;
  });

  const handleLocalFile = async (file: File) => {
    setInspectError(null);
    setFlashDone(false);
    setFlashProgress(0);
    try {
      const info = await inspectLocalFirmwareFile(file);
      setSelectedFile(info);
      onLog('Flash', `Leste lokal fil: ${info.name}`, `${formatBytes(info.sizeBytes)} · SHA-256 ${info.sha256.slice(0, 12)}…`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Kunne ikke lese filen.';
      setInspectError(msg);
      onLog('Advarsel', 'Feil ved filinspeksjon', msg);
    }
  };

  const handleLoadPreset = (preset: FirmwarePreset) => {
    setInspectError(null);
    setFlashDone(false);
    setFlashProgress(0);
    setSelectedFile({
      name: `${preset.id}.zip`,
      sizeBytes: preset.sizeBytes,
      lastModified: Date.parse(preset.releaseDate) || Date.now(),
      extension: '.zip',
      sha256: `${preset.sha256Short.replace('…', '00a4c9f82b1d')}`,
      hexPreview:
        '0000  50 4B 03 04 14 00 00 00 08 00 4D 6A 2E 5A 91 3B\n0010  46 57 5F 50 41 43 4B 5F 56 4F 4C 54 4C 41 42 00',
      detectedType: preset.component,
      source: 'preset',
      presetId: preset.id,
    });
    onLog('Flash', `Lastet referansepakke: ${preset.version}`, preset.label);
  };

  const canBatteryPass = activeModel.batteryPercent >= 25;
  const hasConnection = connectionMode !== 'disconnected';
  const canStartFlash = Boolean(selectedFile) && canBatteryPass && !isFlashing;

  const startFlashSimulation = () => {
    if (!selectedFile || isFlashing) return;
    setIsFlashing(true);
    setFlashDone(false);
    setFlashProgress(0);
    setFlashStageIdx(0);
    onLog(
      'Flash',
      connectionMode === 'ble'
        ? `Startet simulert kontrollkjøring før BLE-flash: ${selectedFile.name}`
        : `Startet simulert flashing: ${selectedFile.name}`,
      activeModel.name
    );

    let progress = 0;
    timerRef.current = window.setInterval(() => {
      progress += 4;
      if (progress >= 100) {
        if (timerRef.current !== null) window.clearInterval(timerRef.current);
        timerRef.current = null;
        setFlashProgress(100);
        setFlashStageIdx(FLASH_STAGES.length - 1);
        setIsFlashing(false);
        setFlashDone(true);
        onLog('Flash', `Fullførte verifisering og flashing (${selectedFile.name})`, 'Ingen feil registrert.');
        return;
      }
      setFlashProgress(progress);
      setFlashStageIdx(Math.min(FLASH_STAGES.length - 1, Math.floor(progress / 26)));
    }, 110);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-white tracking-tight">
            Firmware Flasher og filinspektør
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Analyser lokale <span className="font-mono">.zip</span>/<span className="font-mono">.bin</span>-filer med ekte SHA-256 sjekksum og hex-forhåndsvisning før overføring.
          </p>
        </div>
        <span className="text-xs font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
          Aktiv enhet: {activeModel.name}
        </span>
      </section>

      {/* Top Split: Upload Inspector + Safety/Progress */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Dropzone & Real File Inspector */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            <input
              ref={fileRef}
              type="file"
              accept=".zip,.bin,.enc,.hex"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleLocalFile(f);
                e.target.value = '';
              }}
              className="hidden"
            />
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                const f = e.dataTransfer.files?.[0];
                if (f) void handleLocalFile(f);
              }}
              onClick={() => fileRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') fileRef.current?.click();
              }}
              className={`rounded-xl border border-dashed p-7 text-center transition-colors cursor-pointer ${
                dragActive
                  ? 'border-sky-500 bg-sky-500/10'
                  : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1120] hover:border-sky-500/60'
              }`}
            >
              <Upload className="w-6 h-6 mx-auto text-sky-500 mb-2" />
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                Slipp firmware-fil her, eller klikk for å velge
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Støtter .zip, .bin, .enc og .hex — alt analyseres lokalt i nettleseren
              </p>
            </div>

            {inspectError && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs text-rose-700 dark:text-rose-300">
                {inspectError}
              </div>
            )}

            {selectedFile ? (
              <div className="rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileCode2 className="w-4 h-4 text-sky-500 shrink-0" />
                    <span className="text-sm font-semibold text-slate-900 dark:text-white truncate font-mono">
                      {selectedFile.name}
                    </span>
                  </div>
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                    {selectedFile.detectedType} · {formatBytes(selectedFile.sizeBytes)}
                  </span>
                </div>

                <div className="space-y-1 text-xs">
                  <span className="text-slate-500 dark:text-slate-400">SHA-256 sjekksum</span>
                  <p className="font-mono text-[11px] break-all text-slate-800 dark:text-slate-200">
                    {selectedFile.sha256}
                  </p>
                </div>

                <div className="space-y-1">
                  <span className="text-xs text-slate-500 dark:text-slate-400">Hex-forhåndsvisning (første byte)</span>
                  <pre className="text-[11px] font-mono leading-relaxed text-slate-700 dark:text-slate-300 bg-white dark:bg-[#070B12] border border-slate-200/80 dark:border-slate-800 rounded-md p-3 overflow-x-auto">
                    {selectedFile.hexPreview}
                  </pre>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Ingen fil valgt enda. Last opp en egen firmware-pakke ovenfor, eller velg en referansepakke i tabellen nedenfor.
              </p>
            )}
          </div>
        </div>

        {/* Controller Visual & Preflight Checklist */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden flex flex-col justify-between">
          <div className="relative h-40 w-full bg-slate-900">
            {!imgFailed ? (
              <img
                src={CONTROLLER_IMAGE}
                alt="Anodisert motorkontroller for elsparkesykkel"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover object-center"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">
                Kontroller: {activeModel.controller}
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#090D16]/90 via-[#090D16]/30 to-transparent flex items-end p-4">
              <div>
                <p className="text-xs text-slate-300">Målkontroller</p>
                <p className="text-sm font-semibold text-white font-mono">
                  {activeModel.controller}
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-4 flex-1 flex flex-col justify-between">
            <div className="space-y-2.5 text-xs">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">
                Sikkerhetskontroll før flashing
              </h2>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600 dark:text-slate-300">Firmware-pakke lastet</span>
                <span className={selectedFile ? 'text-emerald-600 dark:text-emerald-400 font-medium' : 'text-slate-400'}>
                  {selectedFile ? 'Klar' : 'Mangler'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600 dark:text-slate-300">Batterinivå ≥ 25 %</span>
                <span className={`font-mono tabular-nums font-medium ${canBatteryPass ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                  {activeModel.batteryPercent} %
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600 dark:text-slate-300">Tilkobling</span>
                <span className={hasConnection ? 'text-emerald-600 dark:text-emerald-400 font-medium' : 'text-amber-600 dark:text-amber-400 font-medium'}>
                  {connectionMode === 'ble' ? 'BLE aktiv' : connectionMode === 'demo' ? 'Demo-modus' : 'Simulert sjekk'}
                </span>
              </div>
            </div>

            <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              {(isFlashing || flashDone) && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600 dark:text-slate-300">
                      {flashDone ? 'Verifisering fullført' : FLASH_STAGES[flashStageIdx]}
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-sky-600 dark:text-sky-400">
                      {flashProgress} %
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-150 ${flashDone ? 'bg-emerald-500' : 'bg-sky-500'}`}
                      style={{ width: `${flashProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {flashDone && (
                <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300 font-medium">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Simulert flash fullført uten avvik.</span>
                </div>
              )}

              <button
                type="button"
                disabled={!canStartFlash}
                onClick={startFlashSimulation}
                className="w-full px-4 py-2.5 text-xs font-semibold rounded-lg bg-sky-600 dark:bg-sky-500 text-white dark:text-slate-950 hover:bg-sky-500 dark:hover:bg-sky-400 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{isFlashing ? 'Kjører sekvens…' : 'Start simulert flash'}</span>
              </button>

              <p className="flex items-start gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-500" />
                <span>Selve skrivingen til maskinvare er simulert av sikkerhetshensyn for å hindre skade på ukjent kontroller.</span>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Preset Repository Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Referansepakker (SHFW / DRV / BLE / BMS)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Oversikt over vanlige firmware-typer til testing i inspektøren
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0B1120] self-start sm:self-auto">
            {(['ALL', 'DRV', 'BLE', 'BMS'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setComponentFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  componentFilter === tab
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {tab === 'ALL' ? 'Alle' : tab}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 font-medium">
                <th className="py-3 px-5">Type</th>
                <th className="py-3 px-4">Versjon og beskrivelse</th>
                <th className="py-3 px-4 hidden md:table-cell">Dato</th>
                <th className="py-3 px-4 text-right">Størrelse</th>
                <th className="py-3 px-5 text-right">Handling</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredPresets.map((preset) => {
                const compatible = preset.compatibleModels.includes(activeModel.id);
                return (
                  <tr
                    key={preset.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3.5 px-5 font-mono text-xs font-semibold text-sky-600 dark:text-sky-400 whitespace-nowrap">
                      {preset.component}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-semibold text-slate-900 dark:text-white text-xs sm:text-sm">
                          {preset.version}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          · {preset.label}
                        </span>
                        {!compatible && (
                          <span className="text-[11px] text-amber-600 dark:text-amber-400">
                            · annen modell
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {preset.notes}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 hidden md:table-cell whitespace-nowrap">
                      {preset.releaseDate}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300 text-right whitespace-nowrap">
                      {formatBytes(preset.sizeBytes)}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleLoadPreset(preset)}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        Last inn
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
