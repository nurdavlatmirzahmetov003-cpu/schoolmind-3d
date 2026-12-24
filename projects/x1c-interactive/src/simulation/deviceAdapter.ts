/**
 * Device adapter boundary.
 *
 * DEMO MODE (default) is fully implemented and never touches hardware.
 * REAL DEVICE MODE is intentionally NOT implemented: connecting to a printer
 * requires a documented, supported, user-authorised API. Do not guess device
 * protocols, do not store credentials in the browser, and never route the
 * demo's Start/Pause buttons to a real machine.
 *
 * To add a real integration later, implement `PrinterAdapter` in a separate
 * module (ideally behind a small server you control that holds credentials),
 * gate it behind explicit user consent, and keep read-only telemetry separate
 * from any control commands.
 */
export type AdapterStatus = 'demo' | 'not-configured' | 'connected' | 'error';

export interface PrinterTelemetry {
  nozzleC: number;
  bedC: number;
  progress: number;
  layer: number;
  isSimulated: boolean;
}

export interface PrinterAdapter {
  readonly kind: 'demo' | 'real';
  status(): AdapterStatus;
  /** Read-only telemetry. Real adapters must set isSimulated = false. */
  readTelemetry(): Promise<PrinterTelemetry | null>;
}

export class DemoAdapter implements PrinterAdapter {
  readonly kind = 'demo' as const;
  constructor(private read: () => PrinterTelemetry) {}
  status(): AdapterStatus {
    return 'demo';
  }
  async readTelemetry() {
    return { ...this.read(), isSimulated: true };
  }
}

export class RealDeviceAdapter implements PrinterAdapter {
  readonly kind = 'real' as const;
  status(): AdapterStatus {
    return 'not-configured';
  }
  async readTelemetry(): Promise<PrinterTelemetry | null> {
    return null; // Real device integration not configured.
  }
}
