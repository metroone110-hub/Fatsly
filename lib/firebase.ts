'use client';

import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  User as FirebaseUser,
  UserCredential,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { CartItem, Order, ProductCategory, UserAddress, UserProfile } from './types';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function getFirebaseErrorCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err && typeof err.code === 'string') {
    return err.code;
  }
  const msg = err instanceof Error ? err.message : String(err || '');
  const match = msg.match(/auth\/[a-z0-9-]+/i);
  return match ? match[0].toLowerCase() : '';
}

export function formatFirebaseAuthError(err: unknown): {
  code: string;
  message: string;
  cancelled?: boolean;
} {
  const code = getFirebaseErrorCode(err);
  const host = typeof window !== 'undefined' ? window.location.hostname : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return {
        code,
        cancelled: true,
        message: 'Fenêtre de connexion Google fermée.',
      };
    case 'auth/unauthorized-domain':
      return {
        code,
        message: host
          ? `Domaine « ${host} » non autorisé dans Firebase Authentication (Paramètres > Domaines autorisés).`
          : 'Ce domaine doit être ajouté aux domaines autorisés dans Firebase Authentication.',
      };
    case 'auth/operation-not-allowed':
      return {
        code,
        message:
          'Ce mode de connexion est désactivé dans Firebase Authentication (Méthodes de connexion).',
      };
    case 'auth/popup-blocked':
    case 'auth/operation-not-supported-in-this-environment':
      return {
        code,
        message: 'Redirection sécurisée vers Google en cours...',
      };
    case 'auth/email-already-in-use':
      return {
        code,
        message: 'Un compte existe déjà avec cette adresse e-mail.',
      };
    case 'auth/invalid-email':
      return {
        code,
        message: 'Adresse e-mail invalide.',
      };
    case 'auth/weak-password':
      return {
        code,
        message: 'Le mot de passe doit contenir au moins 6 caractères.',
      };
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return {
        code,
        message: 'Email ou mot de passe incorrect.',
      };
    case 'auth/too-many-requests':
      return {
        code,
        message: 'Trop de tentatives. Patientez quelques instants avant de réessayer.',
      };
    case 'auth/network-request-failed':
      return {
        code,
        message: 'Connexion réseau instable. Vérifiez votre accès internet.',
      };
    default:
      return {
        code,
        message: 'Impossible de finaliser la connexion Google.',
      };
  }
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

if (typeof window !== 'undefined') {
  void testConnection();
}

export async function signInWithGoogle(): Promise<UserCredential | null> {
  try {
    return await signInWithPopup(auth, googleProvider);
  } catch (err) {
    const code = getFirebaseErrorCode(err);
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    throw err;
  }
}

export async function consumeGoogleRedirectResult(): Promise<UserCredential | null> {
  try {
    return await getRedirectResult(auth);
  } catch (err) {
    const code = getFirebaseErrorCode(err);
    if (code && code !== 'auth/no-current-user') {
      throw err;
    }
    return null;
  }
}

export async function signUpWithFirebaseEmail(params: {
  email: string;
  password: string;
  fullName: string;
}): Promise<UserCredential> {
  const credential = await createUserWithEmailAndPassword(
    auth,
    params.email.trim().toLowerCase(),
    params.password
  );
  if (params.fullName.trim()) {
    await updateProfile(credential.user, {
      displayName: params.fullName.trim().slice(0, 120),
    }).catch(() => {});
  }
  await sendEmailVerification(credential.user).catch(() => {});
  return credential;
}

export async function signInWithFirebaseEmail(
  email: string,
  password: string
): Promise<UserCredential> {
  return signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
}

export async function sendFirebasePasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim().toLowerCase());
}

export async function sendFirebaseVerificationEmail(): Promise<boolean> {
  if (!auth.currentUser || auth.currentUser.emailVerified) return false;
  await sendEmailVerification(auth.currentUser);
  return true;
}

export async function firebaseLogOut() {
  return signOut(auth);
}

export async function syncFirebaseUserProfile(
  fbUser: FirebaseUser,
  extra?: { fullName?: string; phone?: string; zodiacSign?: string }
): Promise<UserProfile> {
  // Security rules mandate email_verified == true for Firestore writes on /users/{uid}.
  // When an Email/Password user is verified via Brevo OTP but hasn't clicked Firebase's link yet,
  // avoid triggering a noisy permission-denied error and rely on the server session profile instead.
  if (!fbUser.emailVerified) {
    return {
      id: fbUser.uid,
      email: fbUser.email || '',
      fullName: extra?.fullName?.trim() || fbUser.displayName || 'Client FATSLY',
      phone: extra?.phone?.trim() || '',
      zodiacSign: extra?.zodiacSign?.trim() || undefined,
      role: 'customer',
      emailVerified: false,
      notifyDrops: true,
      notifyOrders: true,
      addresses: [],
      createdAt: fbUser.metadata.creationTime || new Date().toISOString(),
    };
  }

  const userPath = `users/${fbUser.uid}`;
  const userRef = doc(db, 'users', fbUser.uid);

  let data: Record<string, unknown> | null = null;
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      data = snap.data();
      // Backfill newly provided signup fields if missing on the existing doc
      const patch: Record<string, unknown> = {};
      if (extra?.fullName?.trim() && (!data.fullName || data.fullName === 'Client FATSLY')) {
        patch.fullName = extra.fullName.trim().slice(0, 120);
      }
      if (extra?.phone?.trim() && !data.phone) {
        patch.phone = extra.phone.trim().slice(0, 40);
      }
      if (extra?.zodiacSign?.trim() && !data.zodiacSign) {
        patch.zodiacSign = extra.zodiacSign.trim().slice(0, 40);
      }
      if (Object.keys(patch).length > 0) {
        patch.updatedAt = serverTimestamp();
        await updateDoc(userRef, patch).catch(() => {});
        data = { ...data, ...patch };
      }
    } else {
      const payload = {
        uid: fbUser.uid,
        email: (fbUser.email || 'client@fatsly.ci').slice(0, 200),
        fullName: (extra?.fullName?.trim() || fbUser.displayName || 'Client FATSLY').slice(0, 120),
        phone: (extra?.phone?.trim() || '').slice(0, 40),
        zodiacSign: (extra?.zodiacSign?.trim() || '').slice(0, 40),
        notifyDrops: true,
        notifyOrders: true,
        role: 'customer',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(userRef, payload);
      data = payload;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, userPath);
  }

  let addresses: UserAddress[] = [];
  const addrPath = `users/${fbUser.uid}/addresses`;
  try {
    const q = query(
      collection(db, addrPath),
      where('ownerId', '==', fbUser.uid),
      limit(20)
    );
    const addrSnap = await getDocs(q);
    addresses = addrSnap.docs.map((d) => {
      const ad = d.data();
      return {
        id: d.id,
        label: String(ad.label || 'Domicile'),
        fullName: String(ad.fullName || ''),
        phone: String(ad.phone || ''),
        city: String(ad.city || ''),
        commune: String(ad.commune || ''),
        street: String(ad.street || ''),
        country: String(ad.country || 'Côte d’Ivoire'),
        isDefault: Boolean(ad.isDefault),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, addrPath);
  }

  return {
    id: fbUser.uid,
    email: String(data?.email || fbUser.email || ''),
    fullName: String(data?.fullName || fbUser.displayName || 'Client FATSLY'),
    phone: typeof data?.phone === 'string' ? data.phone : '',
    zodiacSign: typeof data?.zodiacSign === 'string' ? data.zodiacSign : undefined,
    role: 'customer',
    emailVerified: fbUser.emailVerified,
    notifyDrops: typeof data?.notifyDrops === 'boolean' ? data.notifyDrops : true,
    notifyOrders: typeof data?.notifyOrders === 'boolean' ? data.notifyOrders : true,
    addresses,
    createdAt: fbUser.metadata.creationTime || new Date().toISOString(),
  };
}

export async function updateFirebaseUserProfile(
  uid: string,
  updates: {
    fullName: string;
    phone: string;
    zodiacSign: string;
    notifyDrops: boolean;
    notifyOrders: boolean;
  }
) {
  if (!auth.currentUser?.emailVerified) return;
  const userPath = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      fullName: updates.fullName.trim().slice(0, 120) || 'Client FATSLY',
      phone: updates.phone.trim().slice(0, 40),
      zodiacSign: updates.zodiacSign.trim().slice(0, 40),
      notifyDrops: Boolean(updates.notifyDrops),
      notifyOrders: Boolean(updates.notifyOrders),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, userPath);
  }
}

export async function addFirebaseUserAddress(
  uid: string,
  fullName: string,
  phone: string,
  addr: { label: string; city: string; commune: string; street: string; country: string }
): Promise<UserAddress> {
  const addrId = `addr-${Date.now()}`;
  const result: UserAddress = {
    id: addrId,
    label: addr.label || 'Domicile',
    fullName,
    phone,
    city: addr.city,
    commune: addr.commune,
    street: addr.street,
    country: addr.country || 'Côte d’Ivoire',
    isDefault: false,
  };

  if (!auth.currentUser?.emailVerified) {
    return result;
  }

  const addrPath = `users/${uid}/addresses/${addrId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'addresses', addrId), {
      ownerId: uid,
      label: (addr.label || 'Domicile').trim().slice(0, 60),
      fullName: (fullName || 'Client FATSLY').trim().slice(0, 120),
      phone: (phone || '').trim().slice(0, 40),
      city: addr.city.trim().slice(0, 80),
      commune: (addr.commune || '').trim().slice(0, 80),
      street: addr.street.trim().slice(0, 200),
      country: (addr.country || 'Côte d’Ivoire').trim().slice(0, 80),
      isDefault: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, addrPath);
  }

  return result;
}

export async function deleteFirebaseUserAddress(uid: string, addrId: string) {
  if (!auth.currentUser?.emailVerified) return;
  const addrPath = `users/${uid}/addresses/${addrId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'addresses', addrId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, addrPath);
  }
}

export async function deleteFirebaseUserAccount(uid: string) {
  const userPath = `users/${uid}`;
  try {
    if (auth.currentUser?.emailVerified) {
      await deleteDoc(doc(db, 'users', uid)).catch(() => {});
    }
    if (auth.currentUser) {
      await auth.currentUser.delete();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, userPath);
  }
}

function toSafeFirestoreId(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 120);
}

export function buildCartItemKey(productId: string, size: string, color: string): string {
  return toSafeFirestoreId(`${productId}__${size}__${color}`).slice(0, 128);
}

export function subscribeFirebaseFavorites(
  uid: string,
  onUpdate: (productIds: string[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!auth.currentUser?.emailVerified || auth.currentUser.uid !== uid) {
    return () => {};
  }
  const favPath = `users/${uid}/favorites`;
  const q = query(collection(db, favPath), where('ownerId', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const ids = snap.docs
        .map((d) => String(d.data().productId || d.id))
        .filter(Boolean);
      onUpdate(ids);
    },
    (error) => {
      if (onError) {
        onError(error instanceof Error ? error : new Error(String(error)));
      }
      try {
        handleFirestoreError(error, OperationType.LIST, favPath);
      } catch {
        // Already logged with full authInfo
      }
    }
  );
}

export async function setFirebaseFavorite(
  uid: string,
  productId: string,
  liked: boolean
): Promise<boolean> {
  if (!auth.currentUser?.emailVerified || auth.currentUser.uid !== uid) {
    return false;
  }
  const safeProdId = toSafeFirestoreId(productId);
  if (!safeProdId) return false;
  const favPath = `users/${uid}/favorites/${safeProdId}`;
  const ref = doc(db, 'users', uid, 'favorites', safeProdId);
  try {
    if (liked) {
      await setDoc(ref, {
        ownerId: uid,
        productId: safeProdId,
        userEmail: (auth.currentUser.email || '').trim().toLowerCase().slice(0, 200),
        createdAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(ref);
    }
    return true;
  } catch (err) {
    handleFirestoreError(err, liked ? OperationType.CREATE : OperationType.DELETE, favPath);
  }
}

export function subscribeFirebaseCart(
  uid: string,
  onUpdate: (items: CartItem[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!auth.currentUser?.emailVerified || auth.currentUser.uid !== uid) {
    return () => {};
  }
  const cartPath = `users/${uid}/cart`;
  const q = query(collection(db, cartPath), where('ownerId', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const items: CartItem[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          productId: String(data.productId || ''),
          slug: String(data.slug || ''),
          nameFr: String(data.nameFr || ''),
          nameEn: String(data.nameEn || data.nameFr || ''),
          priceFcfa: Number(data.priceFcfa) || 0,
          size: String(data.size || 'Unique'),
          color: String(data.color || 'Noir'),
          quantity: Math.max(1, Math.min(20, Number(data.quantity) || 1)),
          image: typeof data.image === 'string' && data.image ? data.image : undefined,
          category: (String(data.category || 't-shirts') as ProductCategory),
          signNumber: typeof data.signNumber === 'string' && data.signNumber ? data.signNumber : undefined,
          accentColor: typeof data.accentColor === 'string' && data.accentColor ? data.accentColor : undefined,
        };
      }).filter((item) => Boolean(item.productId && item.slug));
      onUpdate(items);
    },
    (error) => {
      if (onError) {
        onError(error instanceof Error ? error : new Error(String(error)));
      }
      try {
        handleFirestoreError(error, OperationType.LIST, cartPath);
      } catch {
        // Already logged with full authInfo
      }
    }
  );
}

export async function upsertFirebaseCartItem(uid: string, item: CartItem): Promise<boolean> {
  if (!auth.currentUser?.emailVerified || auth.currentUser.uid !== uid) {
    return false;
  }
  const itemKey = buildCartItemKey(item.productId, item.size, item.color);
  const safeProdId = toSafeFirestoreId(item.productId);
  if (!itemKey || !safeProdId) return false;
  const itemPath = `users/${uid}/cart/${itemKey}`;
  const ref = doc(db, 'users', uid, 'cart', itemKey);
  try {
    const existing = await getDoc(ref);
    const clampedQty = Math.max(1, Math.min(20, Math.round(item.quantity)));
    const clampedPrice = Math.max(0, Math.min(5000000, Math.round(item.priceFcfa)));
    if (existing.exists()) {
      const updates: Record<string, unknown> = {
        quantity: clampedQty,
        priceFcfa: clampedPrice,
        updatedAt: serverTimestamp(),
      };
      if (item.image) updates.image = item.image.slice(0, 500);
      await updateDoc(ref, updates);
    } else {
      const payload: Record<string, unknown> = {
        ownerId: uid,
        itemKey,
        productId: safeProdId,
        slug: item.slug.slice(0, 120),
        nameFr: item.nameFr.slice(0, 140),
        nameEn: (item.nameEn || item.nameFr).slice(0, 140),
        priceFcfa: clampedPrice,
        size: item.size.slice(0, 24),
        color: item.color.slice(0, 48),
        quantity: clampedQty,
        category: String(item.category).slice(0, 32),
        updatedAt: serverTimestamp(),
      };
      if (item.image) payload.image = item.image.slice(0, 500);
      if (item.signNumber) payload.signNumber = item.signNumber.slice(0, 12);
      if (item.accentColor) payload.accentColor = item.accentColor.slice(0, 16);
      await setDoc(ref, payload);
    }
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, itemPath);
  }
}

export async function removeFirebaseCartItem(
  uid: string,
  productId: string,
  size: string,
  color: string
): Promise<boolean> {
  if (!auth.currentUser?.emailVerified || auth.currentUser.uid !== uid) {
    return false;
  }
  const itemKey = buildCartItemKey(productId, size, color);
  if (!itemKey) return false;
  const itemPath = `users/${uid}/cart/${itemKey}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'cart', itemKey));
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, itemPath);
  }
}

export async function clearFirebaseCart(uid: string): Promise<boolean> {
  if (!auth.currentUser?.emailVerified || auth.currentUser.uid !== uid) {
    return false;
  }
  const cartPath = `users/${uid}/cart`;
  try {
    const q = query(collection(db, cartPath), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    if (snap.empty) return true;
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, cartPath);
  }
}

export async function recordFirebaseOrderSummary(order: Order): Promise<boolean> {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return false;
  const safeOrderId = toSafeFirestoreId(order.id);
  if (!safeOrderId) return false;
  const orderPath = `users/${fbUser.uid}/orders/${safeOrderId}`;
  try {
    await setDoc(doc(db, 'users', fbUser.uid, 'orders', safeOrderId), {
      ownerId: fbUser.uid,
      orderId: safeOrderId,
      trackingCode: order.trackingCode.slice(0, 64),
      customerEmail: (fbUser.email || order.customerEmail).trim().toLowerCase().slice(0, 200),
      status: order.status,
      totalFcfa: Math.max(0, Math.min(50000000, Math.round(order.totalFcfa))),
      itemCount: Math.max(
        1,
        Math.min(200, order.items.reduce((sum, i) => sum + (Number(i.quantity) || 1), 0))
      ),
      city: (order.shippingAddress?.city || 'Abidjan').slice(0, 80),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, orderPath);
  }
}

export interface FirebaseOrderSummary {
  orderId: string;
  trackingCode: string;
  customerEmail: string;
  status: string;
  totalFcfa: number;
  itemCount: number;
  city: string;
  createdAtMs: number;
}

export function subscribeFirebaseOrders(
  uid: string,
  onUpdate: (orders: FirebaseOrderSummary[]) => void
): () => void {
  if (!auth.currentUser?.emailVerified || auth.currentUser.uid !== uid) {
    return () => {};
  }
  const ordersPath = `users/${uid}/orders`;
  const q = query(collection(db, ordersPath), where('ownerId', '==', uid), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => {
        const data = d.data();
        const ts = data.createdAt as { toMillis?: () => number } | undefined;
        return {
          orderId: String(data.orderId || d.id),
          trackingCode: String(data.trackingCode || ''),
          customerEmail: String(data.customerEmail || ''),
          status: String(data.status || 'en_attente'),
          totalFcfa: Number(data.totalFcfa) || 0,
          itemCount: Number(data.itemCount) || 1,
          city: String(data.city || 'Abidjan'),
          createdAtMs: typeof ts?.toMillis === 'function' ? ts.toMillis() : 0,
        };
      });
      rows.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onUpdate(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, ordersPath);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  );
}

export interface FirebaseShipment {
  trackingCode: string;
  orderId: string;
  ownerId: string;
  status: Order['status'];
  adminValidated: boolean;
  city: string;
  commune?: string;
  totalFcfa: number;
  itemCount: number;
  clientLat?: number;
  clientLng?: number;
  courierLat?: number;
  courierLng?: number;
  etaMinutes?: number;
  statusNote?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface FirebaseUserNotification {
  id: string;
  ownerId: string;
  type: 'order_created' | 'order_validated' | 'order_status' | 'account_synced';
  message: string;
  trackingCode?: string;
  orderId?: string;
  read: boolean;
  createdAt: string;
  createdAtMs: number;
}

function normalizeTrackingId(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 64);
}

export function isFirebaseAdminUser(): boolean {
  const email = auth.currentUser?.email?.trim().toLowerCase();
  return Boolean(auth.currentUser?.emailVerified && email === 'metroone110@gmail.com');
}

function mapShipmentDoc(id: string, data: Record<string, unknown>): FirebaseShipment {
  const cTs = data.createdAt as { toMillis?: () => number } | undefined;
  const uTs = data.updatedAt as { toMillis?: () => number } | undefined;
  return {
    trackingCode: String(data.trackingCode || id),
    orderId: String(data.orderId || ''),
    ownerId: String(data.ownerId || ''),
    status: (String(data.status || 'en_attente') as Order['status']),
    adminValidated: Boolean(data.adminValidated),
    city: String(data.city || 'Abidjan'),
    commune: typeof data.commune === 'string' && data.commune ? data.commune : undefined,
    totalFcfa: Number(data.totalFcfa) || 0,
    itemCount: Number(data.itemCount) || 1,
    clientLat: typeof data.clientLat === 'number' ? data.clientLat : undefined,
    clientLng: typeof data.clientLng === 'number' ? data.clientLng : undefined,
    courierLat: typeof data.courierLat === 'number' ? data.courierLat : undefined,
    courierLng: typeof data.courierLng === 'number' ? data.courierLng : undefined,
    etaMinutes: typeof data.etaMinutes === 'number' ? data.etaMinutes : undefined,
    statusNote: typeof data.statusNote === 'string' && data.statusNote ? data.statusNote : undefined,
    createdAtMs: typeof cTs?.toMillis === 'function' ? cTs.toMillis() : Date.now(),
    updatedAtMs: typeof uTs?.toMillis === 'function' ? uTs.toMillis() : Date.now(),
  };
}

export async function createFirebaseNotification(
  targetUid: string,
  notif: {
    type: FirebaseUserNotification['type'];
    message: string;
    trackingCode?: string;
    orderId?: string;
  }
): Promise<boolean> {
  if (!auth.currentUser?.emailVerified) return false;
  const safeUid = toSafeFirestoreId(targetUid);
  if (!safeUid) return false;
  const notifId = `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `users/${safeUid}/notifications/${notifId}`;
  try {
    const payload: Record<string, unknown> = {
      ownerId: safeUid,
      type: notif.type,
      message: notif.message.trim().slice(0, 240),
      read: false,
      createdAt: serverTimestamp(),
    };
    if (notif.trackingCode) payload.trackingCode = notif.trackingCode.slice(0, 64);
    if (notif.orderId) payload.orderId = notif.orderId.slice(0, 64);
    await setDoc(doc(db, 'users', safeUid, 'notifications', notifId), payload);
    return true;
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.CREATE, path);
    } catch {
      return false;
    }
    return false;
  }
}

export function subscribeFirebaseNotifications(
  uid: string,
  onUpdate: (items: FirebaseUserNotification[]) => void,
  onLive?: () => void
): () => void {
  if (!auth.currentUser?.emailVerified || auth.currentUser.uid !== uid) {
    return () => {};
  }
  const path = `users/${uid}/notifications`;
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      onLive?.();
      const items: FirebaseUserNotification[] = snap.docs.map((d) => {
        const data = d.data();
        const ts = data.createdAt as { toMillis?: () => number } | undefined;
        const ms = typeof ts?.toMillis === 'function' ? ts.toMillis() : Date.now();
        return {
          id: d.id,
          ownerId: String(data.ownerId || uid),
          type: (String(data.type || 'order_status') as FirebaseUserNotification['type']),
          message: String(data.message || ''),
          trackingCode: typeof data.trackingCode === 'string' ? data.trackingCode : undefined,
          orderId: typeof data.orderId === 'string' ? data.orderId : undefined,
          read: Boolean(data.read),
          createdAt: new Date(ms).toISOString(),
          createdAtMs: ms,
        };
      });
      items.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onUpdate(items.slice(0, 20));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  );
}

export async function markFirebaseNotificationsRead(
  uid: string,
  unreadIds: string[]
): Promise<void> {
  if (!auth.currentUser?.emailVerified || auth.currentUser.uid !== uid) return;
  const targets = unreadIds.slice(0, 20);
  if (targets.length === 0) return;
  try {
    const batch = writeBatch(db);
    targets.forEach((id) => {
      const safeId = toSafeFirestoreId(id);
      if (safeId) {
        batch.update(doc(db, 'users', uid, 'notifications', safeId), { read: true });
      }
    });
    await batch.commit();
  } catch {
    // Non-blocking read receipt
  }
}

export async function createFirebaseShipment(order: Order): Promise<boolean> {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return false;
  const safeTracking = normalizeTrackingId(order.trackingCode);
  const safeOrderId = normalizeTrackingId(order.id);
  if (!safeTracking || !safeOrderId) return false;
  const path = `shipments/${safeTracking}`;
  const itemCount = Math.max(
    1,
    Math.min(200, order.items.reduce((sum, i) => sum + (Number(i.quantity) || 1), 0))
  );
  const safeStatus = order.status === 'payee' ? 'payee' : 'en_attente';
  const payload: Record<string, unknown> = {
    trackingCode: safeTracking,
    orderId: safeOrderId,
    ownerId: fbUser.uid,
    status: safeStatus,
    adminValidated: false,
    city: (order.shippingAddress?.city || 'Abidjan').slice(0, 80),
    totalFcfa: Math.max(0, Math.min(50000000, Math.round(order.totalFcfa))),
    itemCount,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (order.shippingAddress?.commune) {
    payload.commune = order.shippingAddress.commune.slice(0, 80);
  }
  const coords = order.shippingAddress?.coordinates;
  if (
    coords &&
    Number.isFinite(coords.lat) &&
    Number.isFinite(coords.lng) &&
    coords.lat >= -90 &&
    coords.lat <= 90 &&
    coords.lng >= -180 &&
    coords.lng <= 180
  ) {
    payload.clientLat = coords.lat;
    payload.clientLng = coords.lng;
  }

  try {
    await setDoc(doc(db, 'shipments', safeTracking), payload);
    await recordFirebaseOrderSummary(order).catch(() => false);
    await createFirebaseNotification(fbUser.uid, {
      type: 'order_created',
      message: `Commande ${safeOrderId} enregistrée · Suivi ${safeTracking} (en attente de validation).`,
      trackingCode: safeTracking,
      orderId: safeOrderId,
    });
    return true;
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.CREATE, path);
    } catch {
      return false;
    }
    return false;
  }
}

export function subscribeFirebaseShipment(
  trackingCode: string,
  onUpdate: (shipment: FirebaseShipment | null) => void,
  onLive?: () => void
): () => void {
  const safeTracking = normalizeTrackingId(trackingCode);
  if (!safeTracking || safeTracking.length < 4) {
    onUpdate(null);
    return () => {};
  }
  const path = `shipments/${safeTracking}`;
  return onSnapshot(
    doc(db, 'shipments', safeTracking),
    (snap) => {
      onLive?.();
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      onUpdate(mapShipmentDoc(snap.id, snap.data() as Record<string, unknown>));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch {
        onUpdate(null);
      }
    }
  );
}

export function subscribeAllFirebaseShipments(
  onUpdate: (shipments: FirebaseShipment[]) => void,
  onLive?: () => void
): () => void {
  if (!isFirebaseAdminUser()) {
    return () => {};
  }
  const q = query(collection(db, 'shipments'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      onLive?.();
      const rows = snap.docs.map((d) =>
        mapShipmentDoc(d.id, d.data() as Record<string, unknown>)
      );
      rows.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onUpdate(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'shipments');
      } catch {
        // Logged via handleFirestoreError
      }
    }
  );
}

export async function adminUpdateFirebaseShipment(
  shipment: FirebaseShipment,
  updates: {
    status: Order['status'];
    adminValidated: boolean;
    courierLat?: number;
    courierLng?: number;
    etaMinutes?: number;
    statusNote?: string;
  }
): Promise<boolean> {
  if (!isFirebaseAdminUser()) return false;
  const safeTracking = normalizeTrackingId(shipment.trackingCode);
  const safeOrderId = normalizeTrackingId(shipment.orderId);
  if (!safeTracking) return false;
  const path = `shipments/${safeTracking}`;
  const patch: Record<string, unknown> = {
    status: updates.status,
    adminValidated: Boolean(updates.adminValidated),
    updatedAt: serverTimestamp(),
  };
  if (
    typeof updates.courierLat === 'number' &&
    Number.isFinite(updates.courierLat) &&
    updates.courierLat >= -90 &&
    updates.courierLat <= 90
  ) {
    patch.courierLat = updates.courierLat;
  }
  if (
    typeof updates.courierLng === 'number' &&
    Number.isFinite(updates.courierLng) &&
    updates.courierLng >= -180 &&
    updates.courierLng <= 180
  ) {
    patch.courierLng = updates.courierLng;
  }
  if (
    typeof updates.etaMinutes === 'number' &&
    Number.isFinite(updates.etaMinutes) &&
    updates.etaMinutes >= 0 &&
    updates.etaMinutes <= 10080
  ) {
    patch.etaMinutes = Math.round(updates.etaMinutes);
  }
  if (typeof updates.statusNote === 'string') {
    patch.statusNote = updates.statusNote.trim().slice(0, 200);
  }

  try {
    await updateDoc(doc(db, 'shipments', safeTracking), patch);
    if (shipment.ownerId && safeOrderId) {
      await updateDoc(doc(db, 'users', shipment.ownerId, 'orders', safeOrderId), {
        status: updates.status,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
      const statusLabels: Record<string, string> = {
        en_attente: 'en attente',
        payee: 'validée et payée',
        expediee: 'expédiée (suivi GPS actif)',
        livree: 'livrée',
        annulee: 'annulée',
      };
      await createFirebaseNotification(shipment.ownerId, {
        type: updates.adminValidated && !shipment.adminValidated ? 'order_validated' : 'order_status',
        message: `Colis ${safeTracking} : commande ${statusLabels[updates.status] || updates.status}.`,
        trackingCode: safeTracking,
        orderId: safeOrderId,
      });
    }
    return true;
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } catch {
      return false;
    }
    return false;
  }
}

