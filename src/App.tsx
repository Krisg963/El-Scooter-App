/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Bluetooth,
  BluetoothOff,
  BookOpen,
  Cpu,
  Gauge,
  Menu,
  Moon,
  ScrollText,
  Sliders,
  Sun,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { FlasherPage } from './components/FlasherPage';
import { GuidesPage } from './components/GuidesPage';
import { LogsPage } from './components/LogsPage';
import { OverviewPage } from './components/OverviewPage';
import { ProfilesPage } from './components/ProfilesPage';
import { DEFAULT_PROFILES, REGION_OPTIONS, SCOOTER_MODELS } from './data/presets';
import type {
  BleDeviceSummary,
  ConnectionMode,
  LogCategory,
  LogEntry,
  NavPage,
  ProfileId,
  RegionCode,
  ScooterProfile,
} from './types/scooter';
import {
  connectViaWebBluetooth,
  disconnectWebBluetooth,
  formatTimeNow,
} from './utils/bluetooth';

const STORAGE_KEYS = {
  theme: 'voltlab_theme_v1',
  profiles: 'voltlab_profiles_v1',
  modelId: 'voltlab_model_v1',
};

const NAV_ITEMS: Array<{ id: NavPage; label: string; icon: typeof Gauge }> = [
  { id: 'overview', label: 'Oversikt', icon: Gauge },
  { id: 'profiles', label: 'Profiler', icon: Sliders },
  { id: 'flasher', label: 'Flasher', icon: Cpu },
  { id: 'logs', label: 'Logg', icon: ScrollText },
  { id: 'guides', label: 'Guider', icon: BookOpen },
];

const INITIAL_LOGS: LogEntry[] = [
  {
    id: 'init-1',
    timestamp: formatTimeNow(),
    category: 'BLE',
    message: 'VoltLab klar i Demo-modus',
    detail: 'Ninebot Max G30 (Gen 2)',
  },
  {
    id: 'init-2',
    timestamp: formatTimeNow(),
    category: 'Konfig',
    message: 'Lastet standardprofiler (Eco / Drive / Sport / Egendefinert)',
    detail: 'Region EU',
  },
];

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.theme);
      return saved ? saved === 'dark' : true;
    } catch {
      return true;
    }
  });

  const [activePage, setActivePage] = useState<NavPage>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [connectionMode, setConnectionMode] = useState<ConnectionMode>('demo');
  const [bleDevice, setBleDevice] = useState<BleDeviceSummary | null>(null);
  const [bleBusy, setBleBusy] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);

  const [selectedModelId, setSelectedModelId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.modelId);
      if (saved && SCOOTER_MODELS.some((m) => m.id === saved)) return saved;
    } catch {
      // ignore storage errors
    }
    return SCOOTER_MODELS[0].id;
  });

  const activeModel =
    SCOOTER_MODELS.find((m) => m.id === selectedModelId) ?? SCOOTER_MODELS[0];

  const [profiles, setProfiles] = useState<Record<ProfileId, ScooterProfile>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.profiles);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<ProfileId, ScooterProfile>;
        if (parsed.eco && parsed.drive && parsed.sport && parsed.custom) {
          return parsed;
        }
      }
    } catch {
      // ignore parse errors
    }
    return DEFAULT_PROFILES;
  });

  const [activeProfileId, setActiveProfileId] = useState<ProfileId>('drive');
  const [region, setRegion] = useState<RegionCode>(activeModel.region);
  const [isLocked, setIsLocked] = useState(false);
  const [cruiseControl, setCruiseControl] = useState(true);
  const [tailLightAlwaysOn, setTailLightAlwaysOn] = useState(true);
  const [throttlePct, setThrottlePct] = useState(0);
  const [speedHistory, setSpeedHistory] = useState<number[]>([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const [logs, setLogs] = useState<LogEntry[]>(INITIAL_LOGS);

  const activeProfile = profiles[activeProfileId];

  // Sync Tailwind v4 `.dark` class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_KEYS.theme, darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  // Persist profiles & model
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.profiles, JSON.stringify(profiles));
    } catch {
      // ignore
    }
  }, [profiles]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.modelId, selectedModelId);
    } catch {
      // ignore
    }
  }, [selectedModelId]);

  const addLog = (category: LogCategory, message: string, detail?: string) => {
    setLogs((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: formatTimeNow(),
        category,
        message,
        detail,
      },
      ...prev.slice(0, 149),
    ]);
  };

  // Update speed history sparkline when throttle changes
  useEffect(() => {
    const regionLimit = REGION_OPTIONS.find((r) => r.code === region)?.limitKmh ?? 25;
    const effectiveMax = Math.min(
      activeProfile.maxSpeedKmh,
      regionLimit + (activeProfile.fieldWeakening ? 6 : 0)
    );
    const speed = isLocked ? 0 : Number(((throttlePct / 100) * effectiveMax).toFixed(1));
    const id = window.setInterval(() => {
      setSpeedHistory((prev) => [...prev.slice(1), speed]);
    }, 600);
    return () => window.clearInterval(id);
  }, [throttlePct, region, activeProfile.maxSpeedKmh, activeProfile.fieldWeakening, isLocked]);

  const handleConnectBle = async () => {
    setConnectionError(null);
    setBleBusy(true);
    addLog('BLE', 'Starter Web Bluetooth-søk…');
    const result = await connectViaWebBluetooth(() => {
      setConnectionMode('disconnected');
      setBleDevice(null);
      addLog('Advarsel', 'Bluetooth-enhet ble frakoblet');
    });
    setBleBusy(false);

    if (result.ok) {
      setBleDevice(result.device);
      setConnectionMode('ble');
      addLog(
        'BLE',
        `Tilkoblet ${result.device.name}`,
        result.device.characteristicFound
          ? 'Fant Nordic UART (TX/RX)'
          : 'Tilkoblet uten NUS-karakteristikk'
      );
    } else {
      setConnectionError(result.error);
      addLog('Advarsel', result.error);
    }
  };

  const handleDisconnect = () => {
    if (connectionMode === 'ble') {
      disconnectWebBluetooth();
      setBleDevice(null);
    }
    setConnectionMode('disconnected');
    setThrottlePct(0);
    addLog('BLE', 'Koblet fra aktiv økt');
  };

  const handleStartDemo = () => {
    setConnectionError(null);
    setConnectionMode('demo');
    addLog('BLE', 'Aktiverte Demo-modus', activeModel.name);
  };

  const handleSelectModel = (modelId: string) => {
    const model = SCOOTER_MODELS.find((m) => m.id === modelId);
    if (!model) return;
    setSelectedModelId(model.id);
    setRegion(model.region);
    setThrottlePct(0);
    addLog('Konfig', `Byttet modell til ${model.name}`, `Kontroller: ${model.controller}`);
  };

  const handleNavigate = (page: NavPage) => {
    setActivePage(page);
    setMobileMenuOpen(false);
  };

  const currentNavLabel = NAV_ITEMS.find((n) => n.id === activePage)?.label ?? 'Oversikt';

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between p-4">
      <div className="space-y-6">
        {/* Brand */}
        <div className="flex items-center justify-between px-2 pt-1">
          <button
            type="button"
            onClick={() => handleNavigate('overview')}
            className="text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            VoltLab
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Lukk meny"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="space-y-1" aria-label="Hovednavigasjon">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-sky-500/12 text-sky-700 dark:text-sky-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Sidebar Bottom: Connection summary + Theme Switch */}
      <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
        <div className="px-2 space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400">Status</span>
            <span
              className={`font-semibold ${
                connectionMode === 'ble'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : connectionMode === 'demo'
                    ? 'text-sky-600 dark:text-sky-400'
                    : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {connectionMode === 'ble'
                ? 'BLE tilkoblet'
                : connectionMode === 'demo'
                  ? 'Demo-modus'
                  : 'Frakoblet'}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {connectionMode === 'ble' && bleDevice ? bleDevice.name : activeModel.name}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setDarkMode((prev) => !prev)}
          className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1120] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
        >
          <span>{darkMode ? 'Mørkt tema' : 'Lyst tema'}</span>
          {darkMode ? <Moon className="w-3.5 h-3.5 text-sky-400" /> : <Sun className="w-3.5 h-3.5 text-amber-500" />}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F4F6F9] dark:bg-[#090D16] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1320] sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full bg-white dark:bg-[#0D1320] border-r border-slate-200 dark:border-slate-800">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb on left, primary connection action on right */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 lg:px-8 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#090D16]/95 backdrop-blur-sm flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              aria-label="Åpne meny"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 whitespace-nowrap">
              <span className="text-slate-500 dark:text-slate-400 font-medium hidden sm:inline">
                VoltLab
              </span>
              <span className="text-slate-400 dark:text-slate-600 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 dark:text-white truncate">
                {currentNavLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
              aria-label={darkMode ? 'Bytt til lyst tema' : 'Bytt til mørkt tema'}
              title={darkMode ? 'Bytt til lyst tema' : 'Bytt til mørkt tema'}
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </button>

            {connectionMode === 'disconnected' ? (
              <button
                type="button"
                disabled={bleBusy}
                onClick={() => void handleConnectBle()}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-sky-600 dark:bg-sky-500 text-white dark:text-slate-950 hover:bg-sky-500 dark:hover:bg-sky-400 disabled:opacity-60 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Bluetooth className="w-3.5 h-3.5" />
                <span>{bleBusy ? 'Søker…' : 'Koble til via BLE'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleDisconnect}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <BluetoothOff className="w-3.5 h-3.5" />
                <span>Koble fra</span>
              </button>
            )}
          </div>
        </header>

        {/* Connection Error Banner */}
        {connectionError && (
          <div className="mx-4 sm:mx-6 lg:mx-8 mt-4 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 flex items-start justify-between gap-3 text-xs text-amber-800 dark:text-amber-200">
            <span>{connectionError}</span>
            <button
              type="button"
              onClick={() => setConnectionError(null)}
              className="text-amber-700 dark:text-amber-300 hover:underline shrink-0 cursor-pointer"
            >
              Lukk
            </button>
          </div>
        )}

        {/* Active View */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {activePage === 'overview' && (
            <OverviewPage
              connectionMode={connectionMode}
              bleDevice={bleDevice}
              activeModel={activeModel}
              allModels={SCOOTER_MODELS}
              onSelectModel={handleSelectModel}
              onStartDemo={handleStartDemo}
              onConnectBle={() => void handleConnectBle()}
              activeProfile={activeProfile}
              region={region}
              onRegionChange={(next) => {
                setRegion(next);
                addLog('Konfig', `Endret regiongrense til ${next}`);
              }}
              isLocked={isLocked}
              onToggleLock={() => {
                setIsLocked((prev) => {
                  const next = !prev;
                  if (next) setThrottlePct(0);
                  addLog('Konfig', next ? 'Sparkesykkel låst' : 'Sparkesykkel låst opp');
                  return next;
                });
              }}
              cruiseControl={cruiseControl}
              onToggleCruiseControl={() => {
                setCruiseControl((prev) => {
                  const next = !prev;
                  addLog('Konfig', `Cruise control ${next ? 'aktivert' : 'deaktivert'}`);
                  return next;
                });
              }}
              tailLightAlwaysOn={tailLightAlwaysOn}
              onToggleTailLight={() => {
                setTailLightAlwaysOn((prev) => {
                  const next = !prev;
                  addLog('Konfig', `Baklys satt til ${next ? 'alltid på' : 'auto'}`);
                  return next;
                });
              }}
              throttlePct={throttlePct}
              onThrottleChange={setThrottlePct}
              speedHistory={speedHistory}
              onLog={addLog}
              onGoToPage={(p) => handleNavigate(p)}
            />
          )}

          {activePage === 'profiles' && (
            <ProfilesPage
              profiles={profiles}
              activeProfileId={activeProfileId}
              activeModel={activeModel}
              onSelectProfile={(id) => setActiveProfileId(id)}
              onUpdateProfile={(id, next) =>
                setProfiles((prev) => ({ ...prev, [id]: next }))
              }
              onResetProfiles={() => {
                setProfiles(DEFAULT_PROFILES);
                addLog('Konfig', 'Tilbakestilte alle profiler til standardverdier');
              }}
              onImportProfiles={(next) => setProfiles(next)}
              onLog={addLog}
            />
          )}

          {activePage === 'flasher' && (
            <FlasherPage
              connectionMode={connectionMode}
              activeModel={activeModel}
              onLog={addLog}
            />
          )}

          {activePage === 'logs' && (
            <LogsPage
              logs={logs}
              onClearLogs={() => setLogs([])}
              onLog={addLog}
            />
          )}

          {activePage === 'guides' && (
            <GuidesPage
              models={SCOOTER_MODELS}
              onSelectModelAndOpen={(modelId) => {
                handleSelectModel(modelId);
                handleNavigate('overview');
              }}
            />
          )}
        </main>

        {/* Quiet Footer */}
        <footer className="px-4 sm:px-6 lg:px-8 py-5 border-t border-slate-200 dark:border-slate-800/80 text-xs text-slate-500 dark:text-slate-400 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span>VoltLab · Selvstendig Web Bluetooth-verktøy for elsparkesykkel</span>
          <span>All filanalyse og konfigurasjon lagres lokalt i nettleseren</span>
        </footer>
      </div>
    </div>
  );
}
