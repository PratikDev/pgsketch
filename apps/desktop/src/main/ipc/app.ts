import { newerRelease } from '../services/update-check';
import type { IpcDeps } from './deps';
import { registerIpc, type IpcRegistry } from './register';

export function registerApp(ipc: IpcRegistry, { appVersion }: IpcDeps): void {
  registerIpc(ipc, 'app.ping', ({ message }) => ({ message }));
  registerIpc(ipc, 'app.newerRelease', () => newerRelease(appVersion));
}
