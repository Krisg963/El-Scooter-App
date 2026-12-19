import {
  BatteryCharging,
  Download,
  Lock,
  LockOpen,
  RotateCcw,
  Thermometer,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { REGION_OPTIONS } from '../data/presets';
import type {
  BleDeviceSummary,
  ConnectionMode,
  RegionCode,
  ScooterModelPreset,
  ScooterProfile,
} from '../types/scooter';
import { downloadTextFile } from '../utils/bluetooth';

interface OverviewPageProps {
  connectionMode: ConnectionMode;
  bleDevice: BleDeviceSummary | null;
  activeModel: ScooterModelPreset;
  allModels: ScooterModelPreset[];
  onSelectModel: (modelId: string) => void;
  onStartDemo: () => void;
  onConnectBle: () => void;
  activeProfile: ScooterProfile;
  region: RegionCode;
  onRegionChange: (region: RegionCode) => void;
  isLocked: boolean;
  onToggleLock: () => void;
  cruiseControl: boolean;
  onToggleCruiseControl: () => void;
  tailLightAlwaysOn: boolean;
  onToggleTailLight: () => void;
  throttlePct: number;
  onThrottleChange: (val: number) => void;
  speedHistory: number[];
  onLog: (category: 'BLE' | 'Konfig' | 'Flash' | 'Advarsel', message: string, detail?: string) => void;
  onGoToPage: (page: 'profiles' | 'flasher') => void;
}

const HERO_IMAGE = '/src/assets/images/scooter_unit_clean_1797653471905.jpg';

export function OverviewPage({
  connectionMode,
  bleDevice,
  activeModel,
  allModels,
  onSelectModel,
  onStartDemo,
  onConnectBle,
  activeProfile,
  region,
  onRegionChange,
  isLocked,
  onToggleLock,
  cruiseControl,
  onToggleCruiseControl,
  tailLightAlwaysOn,
  onToggleTailLight,
  throttlePct,
  onThrottleChange,
  speedHistory,
  onLog,
  onGoToPage,
}: OverviewPageProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  // Derived simulated live metrics from throttle input & active profile
  const regionLimit = REGION_OPTIONS.find((r) => r.code === region)?.limitKmh ?? 25;
  const effectiveMaxSpeed = Math.min(activeProfile.maxSpeedKmh, regionLimit + (activeProfile.fieldWeakening ? 6 : 0));
  const liveSpeedKmh = isLocked ? 0 : Number(((throttlePct / 100) * effectiveMaxSpeed).toFixed(1));
  const liveCurrentA = isLocked
    ? 0
    : Number(((throttlePct / 100) * activeProfile.motorCurrentA * 0.92).toFixed(1));
  const livePowerW = Math.round(liveCurrentA * activeModel.voltageV);
  const sagV = Number((liveCurrentA * 0.048).toFixed(2));
  const liveVoltageV = Number((activeModel.voltageV - sagV).toFixed(2));

  // Battery cell statistics
  const cells = activeModel.cellVoltagesMv;
  const minCell = Math.min(...cells);
  const maxCell = Math.max(...cells);
  const cellDelta = maxCell - minCell;
  const cellBalanced = cellDelta <= 25;

  // Sparkline polyline points
  const chartW = 560;
  const chartH = 120;
  const maxHistoryVal = Math.max(effectiveMaxSpeed, 35);
  const points = speedHistory
    .map((val, i) => {
      const x = speedHistory.length > 1 ? (i / (speedHistory.length - 1)) * chartW : chartW;
      const y = chartH - (Math.min(val, maxHistoryVal) / maxHistoryVal) * (chartH - 16) - 8;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const areaPoints = `0,${chartH} ${points} ${chartW},${chartH}`;

  const handleExportDiagnostics = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      mode: connectionMode,
      model: activeModel.name,
      serialNumber: activeModel.serialNumber,
      region,
      firmware: {
        drv: activeModel.drvVersion,
        ble: activeModel.bleVersion,
        bms: activeModel.bmsVersion,
      },
      battery: {
        percent: activeModel.batteryPercent,
        voltageV: activeModel.voltageV,
        cellVoltagesMv: cells,
        deltaMv: cellDelta,
      },
      activeProfile,
      odometerKm: activeModel.odometerKm,
    };
    downloadTextFile(
      `voltlab-diagnostikk-${activeModel.id}.json`,
      JSON.stringify(payload, null, 2)
    );
    onLog('Konfig', 'Eksporterte diagnostikkrapport', `${activeModel.name} (${activeModel.serialNumber})`);
  };

  return (
    <div className="space-y-6">
      {/* Device Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 relative overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-[#0D1320] min-h-[260px] lg:min-h-[300px]">
          {!heroImgFailed ? (
            <img
              src={HERO_IMAGE}
              alt={`Studiofotografi av ${activeModel.name}`}
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="w-full h-full object-cover object-center lg:absolute lg:inset-0"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-slate-900 text-slate-400 p-8">
              <div className="text-center space-y-2">
                <Zap className="w-8 h-8 mx-auto text-sky-400" />
                <p className="text-sm font-medium text-slate-200">{activeModel.name}</p>
              </div>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#090D16]/95 via-[#090D16]/35 to-transparent flex flex-col justify-end p-6">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-300 font-medium mb-1.5">
              <span>{activeModel.manufacturer}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{activeModel.serialNumber}</span>
              <span aria-hidden="true">·</span>
              <span>{activeModel.batteryConfig}</span>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                  {connectionMode === 'ble' && bleDevice ? bleDevice.name : activeModel.name}
                </h1>
                <p className="text-xs sm:text-sm text-slate-300 mt-1 font-mono tabular-nums">
                  DRV {activeModel.drvVersion} · BLE {activeModel.bleVersion} · BMS {activeModel.bmsVersion}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onGoToPage('profiles')}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Konfigurer profiler
                </button>
                <button
                  type="button"
                  onClick={() => onGoToPage('flasher')}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Åpne flasher
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Model Selector & Quick Actions */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Enhet og region
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {connectionMode === 'ble'
                    ? 'Tilkoblet fysisk Bluetooth-enhet'
                    : connectionMode === 'demo'
                      ? 'Demo-modus aktiv — velg modell for å teste oppsett'
                      : 'Ingen aktiv tilkobling — velg Demo eller Web Bluetooth'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportDiagnostics}
                title="Eksporter diagnostikk som JSON"
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
              >
                <Download className="w-4 h-4" />
                <span className="sr-only">Eksporter diagnostikk</span>
              </button>
            </div>

            {connectionMode === 'disconnected' && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onConnectBle}
                  className="flex-1 px-4 py-2 text-xs font-semibold rounded-lg bg-sky-600 dark:bg-sky-500 text-white dark:text-slate-950 hover:bg-sky-500 dark:hover:bg-sky-400 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Koble til via BLE
                </button>
                <button
                  type="button"
                  onClick={onStartDemo}
                  className="flex-1 px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Start Demo-modus
                </button>
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="model-select"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Sparkesykkelmodell
              </label>
              <select
                id="model-select"
                value={activeModel.id}
                onChange={(e) => onSelectModel(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
              >
                {allModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.ratedPowerW} W · {m.nominalVoltageV} V)
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Aktiv regiongrense
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0B1120]">
                {REGION_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => onRegionChange(opt.code)}
                    className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      region === opt.code
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {opt.code} · {opt.limitKmh}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={onToggleLock}
              className={`px-3 py-2 text-xs font-medium rounded-lg border flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                isLocked
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {isLocked ? <Lock className="w-3.5 h-3.5" /> : <LockOpen className="w-3.5 h-3.5" />}
              <span>{isLocked ? 'Låst' : 'Ulåst'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleCruiseControl}
              className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                cruiseControl
                  ? 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              Cruise: {cruiseControl ? 'På' : 'Av'}
            </button>
            <button
              type="button"
              onClick={onToggleTailLight}
              className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                tailLightAlwaysOn
                  ? 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              Baklys: {tailLightAlwaysOn ? 'På' : 'Auto'}
            </button>
          </div>
        </div>
      </section>

      {/* 4-Column Tabular Telemetry Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Batterinivå</span>
            <BatteryCharging className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-semibold text-slate-900 dark:text-white mt-2 font-mono tabular-nums">
            {activeModel.batteryPercent} %
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            Estimert rekkevidde {activeModel.remainingRangeKm.toFixed(1)} km
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Pakkespenning</span>
            <Zap className="w-4 h-4 text-sky-500" />
          </div>
          <p className="text-2xl font-semibold text-slate-900 dark:text-white mt-2 font-mono tabular-nums">
            {liveVoltageV.toFixed(2)} V
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
            Hvile {activeModel.voltageV.toFixed(2)} V · Spenningsfall {sagV.toFixed(2)} V
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Temperatur (ESC / BMS)</span>
            <Thermometer className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-semibold text-slate-900 dark:text-white mt-2 font-mono tabular-nums">
            {activeModel.controllerTempC} °C / {activeModel.batteryTempC} °C
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Normal driftstemperatur
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Kilometerteller</span>
            <span className="text-xs font-mono text-slate-400">ODO</span>
          </div>
          <p className="text-2xl font-semibold text-slate-900 dark:text-white mt-2 font-mono tabular-nums">
            {activeModel.odometerKm.toFixed(1)} km
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Aktiv profil: {activeProfile.label}
          </p>
        </div>
      </section>

      {/* Interactive Test Bench + BMS Cell Balance */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Live Telemetry Test Bench */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Testbenk og hastighetsrespons
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Simuler gasspådrag med aktiv profil ({activeProfile.label} · {activeProfile.motorCurrentA} A · maks {effectiveMaxSpeed} km/t)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onThrottleChange(0)}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Nullstill gass</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-4 py-3 border-y border-slate-100 dark:border-slate-800">
            <div>
              <span className="block text-xs text-slate-500 dark:text-slate-400">Hastighet</span>
              <span className="text-2xl font-semibold text-slate-900 dark:text-white font-mono tabular-nums">
                {liveSpeedKmh.toFixed(1)}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 ml-1">km/t</span>
            </div>
            <div>
              <span className="block text-xs text-slate-500 dark:text-slate-400">Motorstrøm</span>
              <span className="text-2xl font-semibold text-slate-900 dark:text-white font-mono tabular-nums">
                {liveCurrentA.toFixed(1)}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 ml-1">A</span>
            </div>
            <div>
              <span className="block text-xs text-slate-500 dark:text-slate-400">Effekt</span>
              <span className="text-2xl font-semibold text-slate-900 dark:text-white font-mono tabular-nums">
                {livePowerW}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 ml-1">W</span>
            </div>
          </div>

          {/* Sparkline Chart */}
          <div className="rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-100 dark:border-slate-800/80 p-3">
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono mb-2">
              <span>Hastighetshistorikk (km/t)</span>
              <span className="tabular-nums">Topp: {maxHistoryVal} km/t</span>
            </div>
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full h-[120px] overflow-visible"
              role="img"
              aria-label="Sanntids graf for simulert hastighet"
            >
              <defs>
                <linearGradient id="speedFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
                </linearGradient>
              </defs>
              <line x1="0" y1={chartH * 0.25} x2={chartW} y2={chartH * 0.25} stroke="currentColor" className="text-slate-200 dark:text-slate-800" strokeDasharray="4 4" />
              <line x1="0" y1={chartH * 0.5} x2={chartW} y2={chartH * 0.5} stroke="currentColor" className="text-slate-200 dark:text-slate-800" strokeDasharray="4 4" />
              <line x1="0" y1={chartH * 0.75} x2={chartW} y2={chartH * 0.75} stroke="currentColor" className="text-slate-200 dark:text-slate-800" strokeDasharray="4 4" />
              <polygon points={areaPoints} fill="url(#speedFill)" />
              <polyline
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={points}
              />
            </svg>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="throttle-slider" className="font-medium text-slate-700 dark:text-slate-300">
                Simulert gasshåndtak
              </label>
              <span className="font-mono tabular-nums text-sky-600 dark:text-sky-400 font-semibold">
                {isLocked ? 'Sperret (Låst)' : `${throttlePct} %`}
              </span>
            </div>
            <input
              id="throttle-slider"
              type="range"
              min={0}
              max={100}
              value={throttlePct}
              disabled={isLocked}
              onChange={(e) => onThrottleChange(Number(e.target.value))}
              className="w-full disabled:opacity-40 cursor-pointer"
            />
          </div>
        </div>

        {/* BMS Cell Voltages */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Battericeller (BMS · 10S)
              </h2>
              <span
                className={`text-xs font-medium font-mono tabular-nums ${
                  cellBalanced ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {cellBalanced ? 'Balansert' : 'Sjekk balanse'} · Δ {cellDelta} mV
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Laveste celle: {minCell} mV · Høyeste celle: {maxCell} mV
            </p>
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-10 gap-2 items-end h-[170px] pt-4">
            {cells.map((mv, idx) => {
              const pct = Math.max(18, Math.min(100, ((mv - 3200) / (4200 - 3200)) * 100));
              const isLow = mv === minCell;
              const isHigh = mv === maxCell;
              return (
                <div key={idx} className="flex flex-col items-center gap-1.5 h-full justify-end">
                  <span className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {(mv / 1000).toFixed(2)}
                  </span>
                  <div className="w-full max-w-[28px] h-[118px] bg-slate-100 dark:bg-[#0B1120] rounded-md overflow-hidden flex items-end border border-slate-200/70 dark:border-slate-800">
                    <div
                      className={`w-full transition-all duration-200 rounded-t-sm ${
                        isLow
                          ? 'bg-amber-500/85'
                          : isHigh
                            ? 'bg-sky-400'
                            : 'bg-sky-600/80 dark:bg-sky-500/75'
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                    C{idx + 1}
                  </span>
                </div>
              );
            })}
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 pt-3 border-t border-slate-100 dark:border-slate-800">
            {activeModel.notes}
          </p>
        </div>
      </section>
    </div>
  );
}
