import {
  NORDIC_UART_RX_UUID,
  NORDIC_UART_SERVICE_UUID,
  NORDIC_UART_TX_UUID,
} from '../data/presets';
import type { BleDeviceSummary, FirmwareComponent, LocalFirmwareInfo } from '../types/scooter';

interface NavigatorWithBluetooth extends Navigator {
  bluetooth?: {
    requestDevice: (options: {
      filters?: Array<{ namePrefix?: string; services?: string[] }>;
      acceptAllDevices?: boolean;
      optionalServices?: string[];
    }) => Promise<BluetoothDeviceLike>;
  };
}

interface BluetoothDeviceLike {
  id: string;
  name?: string;
  gatt?: {
    connected: boolean;
    connect: () => Promise<BluetoothGattServerLike>;
    disconnect: () => void;
  };
  addEventListener: (event: string, listener: () => void) => void;
}

interface BluetoothGattServerLike {
  getPrimaryService: (uuid: string) => Promise<{
    getCharacteristic: (uuid: string) => Promise<unknown>;
  }>;
}

export function isWebBluetoothSupported(): boolean {
  if (typeof navigator === 'undefined') return false;
  return Boolean((navigator as NavigatorWithBluetooth).bluetooth);
}

export function getBrowserPlatformHint(): {
  browser: string;
  supported: boolean;
  advice: string;
} {
  if (typeof navigator === 'undefined') {
    return { browser: 'Ukjent', supported: false, advice: 'Web Bluetooth krever en moderne nettleser.' };
  }
  const ua = navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(ua);
  const isBluefy = /Bluefy/i.test(ua);
  const supported = isWebBluetoothSupported();

  if (isIOS && isBluefy) {
    return {
      browser: 'Bluefy (iOS)',
      supported,
      advice: 'Bluefy støtter Web Bluetooth på iPhone og iPad. Hold sparkesykkelen påslått innen 2 meter.',
    };
  }
  if (isIOS) {
    return {
      browser: 'Safari / iOS-nettleser',
      supported: false,
      advice: 'iOS Safari mangler Web Bluetooth. Bruk appen Bluefy på iPhone/iPad, eller Chrome/Edge på PC og Android.',
    };
  }
  if (/Edg\//.test(ua)) {
    return {
      browser: 'Microsoft Edge',
      supported,
      advice: supported
        ? 'Nettleseren støtter Web Bluetooth direkte.'
        : 'Aktiver Bluetooth på enheten og prøv over HTTPS.',
    };
  }
  if (/Chrome\//.test(ua)) {
    return {
      browser: 'Google Chrome',
      supported,
      advice: supported
        ? 'Nettleseren støtter Web Bluetooth direkte.'
        : 'Kontroller at siden kjører over HTTPS med Bluetooth aktivert.',
    };
  }
  return {
    browser: /Firefox/.test(ua) ? 'Mozilla Firefox' : 'Annen nettleser',
    supported,
    advice: supported
      ? 'Web Bluetooth er tilgjengelig.'
      : 'Firefox og eldre nettlesere støtter ikke Web Bluetooth. Bruk Chrome, Edge eller Bluefy (iOS).',
  };
}

let activeDevice: BluetoothDeviceLike | null = null;

export async function connectViaWebBluetooth(
  onDisconnected?: () => void
): Promise<{ ok: true; device: BleDeviceSummary } | { ok: false; error: string }> {
  const nav = navigator as NavigatorWithBluetooth;
  if (!nav.bluetooth) {
    return {
      ok: false,
      error: 'Web Bluetooth støttes ikke i denne nettleseren. Bruk Chrome, Edge eller Bluefy (iOS) — eller start Demo-modus.',
    };
  }

  try {
    const device = await nav.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: [NORDIC_UART_SERVICE_UUID],
    });

    activeDevice = device;
    if (onDisconnected) {
      device.addEventListener('gattserverdisconnected', onDisconnected);
    }

    let characteristicFound = false;
    if (device.gatt) {
      const server = await device.gatt.connect();
      try {
        const service = await server.getPrimaryService(NORDIC_UART_SERVICE_UUID);
        await Promise.all([
          service.getCharacteristic(NORDIC_UART_TX_UUID),
          service.getCharacteristic(NORDIC_UART_RX_UUID),
        ]);
        characteristicFound = true;
      } catch {
        characteristicFound = false;
      }
    }

    return {
      ok: true,
      device: {
        name: device.name || 'Ukjent BLE-enhet',
        id: device.id,
        serviceUuid: NORDIC_UART_SERVICE_UUID,
        characteristicFound,
        connectedAt: new Date().toLocaleTimeString('nb-NO', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Kunne ikke koble til enheten.';
    if (/cancel|abort/i.test(message)) {
      return { ok: false, error: 'Bluetooth-søk ble avbrutt av brukeren.' };
    }
    return { ok: false, error: `Bluetooth-tilkobling feilet: ${message}` };
  }
}

export function disconnectWebBluetooth(): void {
  if (activeDevice?.gatt?.connected) {
    try {
      activeDevice.gatt.disconnect();
    } catch {
      // ignore disconnect errors
    }
  }
  activeDevice = null;
}

function detectFirmwareType(filename: string): FirmwareComponent | 'PACK' | 'UKJENT' {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.zip')) return 'PACK';
  if (lower.includes('drv') || lower.includes('shfw') || lower.includes('cfw')) return 'DRV';
  if (lower.includes('ble')) return 'BLE';
  if (lower.includes('bms')) return 'BMS';
  return 'UKJENT';
}

export async function inspectLocalFirmwareFile(file: File): Promise<LocalFirmwareInfo> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  // Real SHA-256 hash using Web Crypto API
  let sha256 = 'Ikke tilgjengelig';
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    sha256 = Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  // First 64 bytes formatted as hex lines
  const slice = bytes.slice(0, 64);
  const lines: string[] = [];
  for (let i = 0; i < slice.length; i += 16) {
    const offset = i.toString(16).padStart(4, '0').toUpperCase();
    const row = Array.from(slice.slice(i, i + 16))
      .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
      .join(' ');
    lines.push(`${offset}  ${row}`);
  }

  const parts = file.name.split('.');
  const extension = parts.length > 1 ? `.${parts[parts.length - 1].toLowerCase()}` : 'ukjent';

  return {
    name: file.name,
    sizeBytes: file.size,
    lastModified: file.lastModified,
    extension,
    sha256,
    hexPreview: lines.length > 0 ? lines.join('\n') : '0000  (tom fil)',
    detectedType: detectFirmwareType(file.name),
    source: 'local',
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatTimeNow(): string {
  return new Date().toLocaleTimeString('nb-NO', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function downloadTextFile(filename: string, content: string, mime = 'application/json'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
