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

export async function syncFirebaseUserProfile(fbUser: FirebaseUser): Promise<UserProfile> {
  // Security rules mandate email_verified == true for Firestore writes on /users/{uid}.
  // When an Email/Password user is verified via Brevo OTP but hasn't clicked Firebase's link yet,
  // avoid triggering a noisy permission-denied error and rely on the server session profile instead.
  if (!fbUser.emailVerified) {
    return {
      id: fbUser.uid,
      email: fbUser.email || '',
      fullName: fbUser.displayName || 'Client FATSLY',
      phone: '',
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
