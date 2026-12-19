import { Download, RotateCcw, Save, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { CURVE_PRESETS } from '../data/presets';
import type {
  ProfileId,
  ScooterModelPreset,
  ScooterProfile,
} from '../types/scooter';
import { downloadTextFile } from '../utils/bluetooth';

interface ProfilesPageProps {
  profiles: Record<ProfileId, ScooterProfile>;
  activeProfileId: ProfileId;
  activeModel: ScooterModelPreset;
  onSelectProfile: (id: ProfileId) => void;
  onUpdateProfile: (id: ProfileId, next: ScooterProfile) => void;
  onResetProfiles: () => void;
  onImportProfiles: (next: Record<ProfileId, ScooterProfile>) => void;
  onLog: (category: 'BLE' | 'Konfig' | 'Flash' | 'Advarsel', message: string, detail?: string) => void;
}

const INPUT_POINTS = [0, 25, 50, 75, 100];

export function ProfilesPage({
  profiles,
  activeProfileId,
  activeModel,
  onSelectProfile,
  onUpdateProfile,
  onResetProfiles,
  onImportProfiles,
  onLog,
}: ProfilesPageProps) {
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const profile = profiles[activeProfileId];
  const exceedsSafeCurrent = profile.motorCurrentA > activeModel.maxSafeCurrentA;

  const updateField = <K extends keyof ScooterProfile>(key: K, value: ScooterProfile[K]) => {
    onUpdateProfile(activeProfileId, { ...profile, [key]: value });
  };

  const applyCurvePreset = (preset: 'linear' | 'quadratic' | 'flat') => {
    onUpdateProfile(activeProfileId, {
      ...profile,
      curvePreset: preset,
      throttleCurve: [...CURVE_PRESETS[preset]] as [number, number, number, number, number],
    });
  };

  const updateCurvePoint = (index: number, value: number) => {
    const clamped = Math.max(0, Math.min(100, value));
    const nextCurve = [...profile.throttleCurve] as [number, number, number, number, number];
    nextCurve[index] = clamped;
    onUpdateProfile(activeProfileId, {
      ...profile,
      curvePreset: 'custom',
      throttleCurve: nextCurve,
    });
  };

  const handleWriteToDevice = () => {
    setSaveMessage(`Lagret profil «${profile.label}» lokalt og klar til overføring.`);
    onLog(
      'Konfig',
      `Profil «${profile.label}» oppdatert`,
      `Maks ${profile.maxSpeedKmh} km/t · ${profile.motorCurrentA} A · ${profile.controlMode.toUpperCase()}`
    );
    window.setTimeout(() => setSaveMessage(null), 3500);
  };

  const handleExportJson = () => {
    downloadTextFile(
      `voltlab-profiler-${activeModel.id}.json`,
      JSON.stringify(profiles, null, 2)
    );
    onLog('Konfig', 'Eksporterte profiloppsett som JSON', `Alle 4 profiler (${activeModel.name})`);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<ProfileId, ScooterProfile>;
      if (!parsed.eco || !parsed.drive || !parsed.sport || !parsed.custom) {
        throw new Error('Filen mangler påkrevde profilnøkler (eco, drive, sport, custom).');
      }
      onImportProfiles(parsed);
      setSaveMessage(`Importerte profiler fra «${file.name}».`);
      onLog('Konfig', 'Importerte profiloppsett fra JSON', file.name);
      window.setTimeout(() => setSaveMessage(null), 3500);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Ugyldig JSON-fil.';
      setImportError(msg);
      onLog('Advarsel', 'Import av profil-JSON feilet', msg);
    } finally {
      e.target.value = '';
    }
  };

  // SVG throttle curve coordinates
  const svgW = 420;
  const svgH = 220;
  const pad = 28;
  const innerW = svgW - pad * 2;
  const innerH = svgH - pad * 2;

  const curveCoords = profile.throttleCurve.map((val, idx) => {
    const x = pad + (INPUT_POINTS[idx] / 100) * innerW;
    const y = pad + (1 - val / 100) * innerH;
    return { x, y, val, input: INPUT_POINTS[idx] };
  });

  const curvePath = curveCoords
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  return (
    <div className="space-y-6">
      {/* Header & Profile Tabs */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-white tracking-tight">
            Profilkonfigurator (SHFW)
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Tilpass hastighet, strømgrenser og gasskurve for {activeModel.name}. Anbefalt maks strøm: {activeModel.maxSafeCurrentA} A.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Importer</span>
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Eksporter</span>
          </button>
          <button
            type="button"
            onClick={onResetProfiles}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Tilbakestill</span>
          </button>
          <button
            type="button"
            onClick={handleWriteToDevice}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-sky-600 dark:bg-sky-500 text-white dark:text-slate-950 hover:bg-sky-500 dark:hover:bg-sky-400 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Lagre profil</span>
          </button>
        </div>
      </section>

      {saveMessage && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          {saveMessage}
        </div>
      )}

      {importError && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
          {importError}
        </div>
      )}

      {exceedsSafeCurrent && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs font-medium text-amber-800 dark:text-amber-200">
          Advarsel: Valgt motorstrøm ({profile.motorCurrentA} A) overstiger anbefalt grense for {activeModel.name} ({activeModel.maxSafeCurrentA} A). Høyere strøm øker varmeutvikling i kontroller og kontakter.
        </div>
      )}

      {/* Segmented Profile Selector */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-[#111827] border border-slate-200 dark:border-slate-800 max-w-xl">
        {(['eco', 'drive', 'sport', 'custom'] as ProfileId[]).map((id) => {
          const item = profiles[id];
          const active = id === activeProfileId;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectProfile(id)}
              className={`px-3 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Main Editor Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Parameters */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-6">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              {profile.label} — Ytelse og strømgrenser
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {profile.description}
            </p>
          </div>

          <div className="space-y-5">
            {/* Max Speed */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="prof-speed" className="font-medium text-slate-700 dark:text-slate-200">
                  Maks hastighet
                </label>
                <span className="font-mono tabular-nums font-semibold text-sky-600 dark:text-sky-400">
                  {profile.maxSpeedKmh} km/t
                </span>
              </div>
              <input
                id="prof-speed"
                type="range"
                min={6}
                max={45}
                value={profile.maxSpeedKmh}
                onChange={(e) => updateField('maxSpeedKmh', Number(e.target.value))}
                className="w-full"
              />
            </div>

            {/* Motor Current */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="prof-current" className="font-medium text-slate-700 dark:text-slate-200">
                  Maks motorstrøm
                </label>
                <span
                  className={`font-mono tabular-nums font-semibold ${
                    exceedsSafeCurrent ? 'text-amber-600 dark:text-amber-400' : 'text-sky-600 dark:text-sky-400'
                  }`}
                >
                  {profile.motorCurrentA} A
                </span>
              </div>
              <input
                id="prof-current"
                type="range"
                min={8}
                max={40}
                value={profile.motorCurrentA}
                onChange={(e) => updateField('motorCurrentA', Number(e.target.value))}
                className="w-full"
              />
            </div>

            {/* Brake Current */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="prof-brake" className="font-medium text-slate-700 dark:text-slate-200">
                  Elektronisk bremsestrøm (Regen)
                </label>
                <span className="font-mono tabular-nums font-semibold text-sky-600 dark:text-sky-400">
                  {profile.brakeCurrentA} A
                </span>
              </div>
              <input
                id="prof-brake"
                type="range"
                min={10}
                max={45}
                value={profile.brakeCurrentA}
                onChange={(e) => updateField('brakeCurrentA', Number(e.target.value))}
                className="w-full"
              />
            </div>

            {/* Start Speed */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="prof-start-speed" className="font-medium text-slate-700 dark:text-slate-300">
                    Start-hastighet (Kick-start)
                  </label>
                  <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {profile.startSpeedKmh} km/t
                  </span>
                </div>
                <input
                  id="prof-start-speed"
                  type="range"
                  min={0}
                  max={6}
                  value={profile.startSpeedKmh}
                  onChange={(e) => updateField('startSpeedKmh', Number(e.target.value))}
                  className="w-full"
                />
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Reguleringsmodus
                </span>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0B1120]">
                  <button
                    type="button"
                    onClick={() => updateField('controlMode', 'dpc')}
                    className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      profile.controlMode === 'dpc'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    DPC (Strøm)
                  </button>
                  <button
                    type="button"
                    onClick={() => updateField('controlMode', 'speed')}
                    className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      profile.controlMode === 'speed'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Hastighet
                  </button>
                </div>
              </div>
            </div>

            {/* Field Weakening */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <span className="block text-sm font-medium text-slate-800 dark:text-slate-100">
                    Field Weakening
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Øker topphastighet over nominell turtallsgrense mot høyere strømforbruk.
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={profile.fieldWeakening}
                  onClick={() => updateField('fieldWeakening', !profile.fieldWeakening)}
                  className={`relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer ${
                    profile.fieldWeakening ? 'bg-sky-500' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${
                      profile.fieldWeakening ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                  <span className="sr-only">Aktiver Field Weakening</span>
                </button>
              </div>

              {profile.fieldWeakening && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 p-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="fw-start" className="text-slate-600 dark:text-slate-300">
                        Start-hastighet
                      </label>
                      <span className="font-mono tabular-nums text-slate-900 dark:text-white">
                        {profile.fieldWeakeningStartKmh} km/t
                      </span>
                    </div>
                    <input
                      id="fw-start"
                      type="range"
                      min={18}
                      max={34}
                      value={profile.fieldWeakeningStartKmh}
                      onChange={(e) => updateField('fieldWeakeningStartKmh', Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="fw-current" className="text-slate-600 dark:text-slate-300">
                        Ekstra strøm
                      </label>
                      <span className="font-mono tabular-nums text-slate-900 dark:text-white">
                        {profile.fieldWeakeningCurrentA} A
                      </span>
                    </div>
                    <input
                      id="fw-current"
                      type="range"
                      min={0}
                      max={10}
                      value={profile.fieldWeakeningCurrentA}
                      onChange={(e) => updateField('fieldWeakeningCurrentA', Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Brake Light Behavior */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                Bremselys-mønster
              </span>
              <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0B1120]">
                {[
                  { id: 'solid' as const, label: 'Fast lys' },
                  { id: 'blink' as const, label: 'Blinkende' },
                  { id: 'off' as const, label: 'Av' },
                ].map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => updateField('brakeLightMode', mode.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      profile.brakeLightMode === mode.id
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Throttle Curve Editor */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-5">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Gasskurve (Throttle Curve)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Styr hvor kraftig motoren responderer gjennom gasshåndtakets vandring.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0B1120]">
            {[
              { id: 'quadratic' as const, label: 'Kvadratisk' },
              { id: 'linear' as const, label: 'Lineær' },
              { id: 'flat' as const, label: 'Kraftig' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyCurvePreset(p.id)}
                className={`flex-1 px-2 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  profile.curvePreset === p.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800 p-2">
            <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto" role="img" aria-label="Gasskurve-diagram">
              {[0, 25, 50, 75, 100].map((v) => {
                const y = pad + (1 - v / 100) * innerH;
                const x = pad + (v / 100) * innerW;
                return (
                  <g key={v}>
                    <line
                      x1={pad}
                      y1={y}
                      x2={svgW - pad}
                      y2={y}
                      stroke="currentColor"
                      className="text-slate-200 dark:text-slate-800"
                      strokeWidth="1"
                    />
                    <line
                      x1={x}
                      y1={pad}
                      x2={x}
                      y2={svgH - pad}
                      stroke="currentColor"
                      className="text-slate-200 dark:text-slate-800"
                      strokeWidth="1"
                    />
                    <text
                      x={pad - 6}
                      y={y + 3}
                      textAnchor="end"
                      className="fill-slate-400 text-[10px] font-mono"
                    >
                      {v}
                    </text>
                    <text
                      x={x}
                      y={svgH - 8}
                      textAnchor="middle"
                      className="fill-slate-400 text-[10px] font-mono"
                    >
                      {v}%
                    </text>
                  </g>
                );
              })}

              {/* Reference linear diagonal */}
              <line
                x1={pad}
                y1={svgH - pad}
                x2={svgW - pad}
                y2={pad}
                stroke="currentColor"
                className="text-slate-300 dark:text-slate-700"
                strokeDasharray="4 4"
                strokeWidth="1.5"
              />

              <path
                d={curvePath}
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2.8"
                strokeLinejoin="round"
                strokeLinecap="round"
              />

              {curveCoords.map((pt, i) => (
                <circle
                  key={i}
                  cx={pt.x}
                  cy={pt.y}
                  r="5.5"
                  className="fill-sky-500 stroke-white dark:stroke-[#0B1120]"
                  strokeWidth="2"
                />
              ))}
            </svg>
          </div>

          {/* Individual Node Sliders */}
          <div className="space-y-3 pt-1">
            {INPUT_POINTS.map((inputPct, idx) => (
              <div key={inputPct} className="grid grid-cols-[52px_1fr_44px] items-center gap-3">
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  Inn {inputPct}%
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={profile.throttleCurve[idx]}
                  onChange={(e) => updateCurvePoint(idx, Number(e.target.value))}
                  className="w-full"
                />
                <span className="text-xs font-mono font-semibold text-right text-slate-800 dark:text-slate-200 tabular-nums">
                  {profile.throttleCurve[idx]}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
