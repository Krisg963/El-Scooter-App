import { Check, Copy, Download, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { GATT_REFERENCE } from '../data/presets';
import type { LogCategory, LogEntry } from '../types/scooter';
import { downloadTextFile } from '../utils/bluetooth';

interface LogsPageProps {
  logs: LogEntry[];
  onClearLogs: () => void;
  onLog: (category: LogCategory, message: string, detail?: string) => void;
}

const CATEGORY_TEXT_COLOR: Record<LogCategory, string> = {
  BLE: 'text-sky-600 dark:text-sky-400',
  Konfig: 'text-emerald-600 dark:text-emerald-400',
  Flash: 'text-indigo-600 dark:text-indigo-400',
  Advarsel: 'text-amber-600 dark:text-amber-400',
};

export function LogsPage({ logs, onClearLogs, onLog }: LogsPageProps) {
  const [filter, setFilter] = useState<'ALL' | LogCategory>('ALL');
  const [query, setQuery] = useState('');
  const [copiedUuid, setCopiedUuid] = useState<string | null>(null);

  const normalizedQuery = query.trim().toLowerCase();
  const filteredLogs = logs.filter((entry) => {
    const matchCategory = filter === 'ALL' || entry.category === filter;
    const matchQuery =
      !normalizedQuery ||
      entry.message.toLowerCase().includes(normalizedQuery) ||
      (entry.detail?.toLowerCase().includes(normalizedQuery) ?? false);
    return matchCategory && matchQuery;
  });

  const handleCopy = async (uuid: string) => {
    try {
      await navigator.clipboard.writeText(uuid);
      setCopiedUuid(uuid);
      window.setTimeout(() => setCopiedUuid(null), 1800);
    } catch {
      onLog('Advarsel', 'Kunne ikke kopiere UUID til utklippstavle');
    }
  };

  const handleExportLogs = () => {
    const text = logs
      .map((l) => `[${l.timestamp}] [${l.category}] ${l.message}${l.detail ? ` — ${l.detail}` : ''}`)
      .join('\n');
    downloadTextFile('voltlab-logg.txt', text, 'text/plain;charset=utf-8');
    onLog('Konfig', 'Eksporterte hendelseslogg', `${logs.length} linjer`);
  };

  return (
    <div className="space-y-6">
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-white tracking-tight">
            Aktivitetslogg og GATT-referanse
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Full oversikt over BLE-hendelser, profilendringer og lokale filanalyser.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportLogs}
            disabled={logs.length === 0}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Eksporter .txt</span>
          </button>
          <button
            type="button"
            onClick={onClearLogs}
            disabled={logs.length === 0}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Tøm logg</span>
          </button>
        </div>
      </section>

      {/* Log Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
        <div className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0B1120] overflow-x-auto">
            {(['ALL', 'BLE', 'Konfig', 'Flash', 'Advarsel'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  filter === cat
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {cat === 'ALL' ? 'Alle' : cat}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Søk i logg…"
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
            />
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            Ingen loggoppføringer matcher gjeldende filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-medium">
                  <th className="py-2.5 px-5 w-24">Tid</th>
                  <th className="py-2.5 px-4 w-24">Kategori</th>
                  <th className="py-2.5 px-5">Hendelse</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredLogs.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/35">
                    <td className="py-3 px-5 font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {entry.timestamp}
                    </td>
                    <td className={`py-3 px-4 font-semibold whitespace-nowrap ${CATEGORY_TEXT_COLOR[entry.category]}`}>
                      {entry.category}
                    </td>
                    <td className="py-3 px-5">
                      <span className="text-slate-800 dark:text-slate-100 font-medium">
                        {entry.message}
                      </span>
                      {entry.detail && (
                        <span className="text-slate-500 dark:text-slate-400 font-mono ml-2">
                          · {entry.detail}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Nordic UART GATT Reference */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
        <div className="p-5 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Web Bluetooth GATT-tjenester (Nordic UART)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Standard UUID-er brukt for seriell kommunikasjon med Ninebot og Xiaomi-sparkesykler.
          </p>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {GATT_REFERENCE.map((item) => {
            const copied = copiedUuid === item.uuid;
            return (
              <div
                key={item.uuid}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5 min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {item.label}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{item.role}</p>
                  <p className="text-xs font-mono text-sky-600 dark:text-sky-400 break-all pt-0.5">
                    {item.uuid}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopy(item.uuid)}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5 self-start sm:self-center shrink-0 cursor-pointer whitespace-nowrap"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Kopiert' : 'Kopier UUID'}</span>
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
