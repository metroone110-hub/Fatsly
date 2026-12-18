/**
 * Zero-dependency SSR stub for `firebase/firestore` on Cloudflare Workers.
 *
 * The Node build of `@firebase/firestore` imports `@grpc/grpc-js` and
 * `@grpc/proto-loader`, which depend on `protobufjs` (`new Function(...)`).
 * Cloudflare Workers disallow dynamic code generation (`EvalError`), causing
 * every App Router SSR page that imports `StoreProvider` -> `lib/firebase.ts`
 * to crash with HTTP 500.
 *
 * This stub is ONLY aliased for the Next.js server bundle (`isServer === true`).
 * Browser bundles continue to load the real `firebase/firestore` web SDK.
 */

const noop = () => undefined;
const asyncNoop = async () => undefined;
const emptySnapshot = {
  exists: () => false,
  data: () => undefined,
  docs: [],
  empty: true,
  size: 0,
  forEach: noop,
};

export function getFirestore() {
  return {};
}

export function collection(...args: unknown[]) {
  return { __stub: 'collection', args };
}

export function doc(...args: unknown[]) {
  return { __stub: 'doc', args };
}

export function query(...args: unknown[]) {
  return { __stub: 'query', args };
}

export function where(...args: unknown[]) {
  return { __stub: 'where', args };
}

export function limit(...args: unknown[]) {
  return { __stub: 'limit', args };
}

export function serverTimestamp() {
  return null;
}

export async function getDoc() {
  return emptySnapshot;
}

export async function getDocFromServer() {
  return emptySnapshot;
}

export async function getDocs() {
  return emptySnapshot;
}

export async function setDoc() {
  return undefined;
}

export async function updateDoc() {
  return undefined;
}

export async function deleteDoc() {
  return undefined;
}

export function onSnapshot() {
  return noop;
}

export function writeBatch() {
  return {
    set: noop,
    update: noop,
    delete: noop,
    commit: asyncNoop,
  };
}
