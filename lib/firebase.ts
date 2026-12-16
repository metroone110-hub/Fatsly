'use client';

import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  User as FirebaseUser,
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
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { UserAddress, UserProfile } from './types';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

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

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function firebaseLogOut() {
  return signOut(auth);
}

export async function syncFirebaseUserProfile(fbUser: FirebaseUser): Promise<UserProfile> {
  const userPath = `users/${fbUser.uid}`;
  const userRef = doc(db, 'users', fbUser.uid);

  let data: Record<string, unknown> | null = null;
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      data = snap.data();
    } else {
      const payload = {
        uid: fbUser.uid,
        email: (fbUser.email || 'client@fatsly.ci').slice(0, 200),
        fullName: (fbUser.displayName || 'Client FATSLY').slice(0, 120),
        phone: '',
        zodiacSign: '',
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
    notifyDrops: typeof data?.notifyDrops === 'boolean' ? data.notifyDrops : true,
    notifyOrders: typeof data?.notifyOrders === 'boolean' ? data.notifyOrders : true,
    addresses,
    createdAt: new Date().toISOString(),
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

  return {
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
}

export async function deleteFirebaseUserAddress(uid: string, addrId: string) {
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
    await deleteDoc(doc(db, 'users', uid));
    if (auth.currentUser) {
      await auth.currentUser.delete();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, userPath);
  }
}
