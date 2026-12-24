import {
  aesDecryptAsync,
  aesEncryptAsync,
  AESEncryptionKey,
  AESSealedData,
} from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import type { LocalStore } from '@dunari/core/runtime';
import { fromBase64, toBase64 } from './base64';
import { type Cipher, type Files, sealedStore } from './sealedStore';

const KEY_NAME = 'dunari.localKey';
const FOLDER = 'ledger';
const DRAFT = '.tmp';

async function loadKey(): Promise<AESEncryptionKey> {
  const stored = await SecureStore.getItemAsync(KEY_NAME);
  if (stored) return AESEncryptionKey.import(stored, 'base64');
  const fresh = await AESEncryptionKey.generate();
  await SecureStore.setItemAsync(KEY_NAME, await fresh.encoded('base64'));
  return fresh;
}

function deviceCipher(): Cipher {
  let key: Promise<AESEncryptionKey> | null = null;
  const ready = () =>
    (key ??= loadKey().catch((error: unknown) => {
      key = null;
      throw error;
    }));
  return {
    seal: async (text) => {
      const sealed = await aesEncryptAsync(toBase64(text), await ready());
      return sealed.combined('base64');
    },
    open: async (sealed) =>
      fromBase64(
        await aesDecryptAsync(
          AESSealedData.fromCombined(sealed),
          await ready(),
          {
            output: 'base64',
          },
        ),
      ),
  };
}

function deviceFiles(): Files {
  const folder = () => new Directory(Paths.document, FOLDER);
  return {
    read: async (name) => {
      const file = new File(folder(), name);
      return file.exists ? file.text() : null;
    },
    write: async (name, content) => {
      folder().create({ intermediates: true, idempotent: true });
      const draft = new File(folder(), `${name}${DRAFT}`);
      draft.create({ overwrite: true });
      draft.write(content);
      draft.move(new File(folder(), name), { overwrite: true });
    },
    remove: async (name) => {
      const file = new File(folder(), name);
      if (file.exists) file.delete();
    },
    clear: async () => {
      if (folder().exists) folder().delete();
    },
  };
}

export function createLocalStore(): LocalStore {
  return sealedStore(deviceFiles(), deviceCipher());
}
