import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  onAuthStateChanged, signInWithEmailAndPassword, signOut, createUserWithEmailAndPassword,
} from 'firebase/auth';
import { doc, onSnapshot, writeBatch, serverTimestamp } from 'firebase/firestore';
import { auth, db, withSecondaryApp } from '../lib/firebase';
import { buildKeywords, normalizeSearch } from '../lib/utils';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(!!auth);
  const [authError, setAuthError] = useState(null);

  useEffect(() => {
    if (!auth) return undefined;
    let unsubProfile = null;
    const unsubAuth = onAuthStateChanged(auth, (u) => {
      if (unsubProfile) { unsubProfile(); unsubProfile = null; }
      if (!u) {
        setUser(null);
        setProfile(null);
        setLoading(false);
        return;
      }
      // Live-listen to the profile so deactivation / role changes apply immediately
      unsubProfile = onSnapshot(
        doc(db, 'users', u.uid),
        (snap) => {
          if (!snap.exists()) {
            setAuthError({ i18nKey: 'err.notRegistered' });
            signOut(auth);
            return;
          }
          const p = { id: snap.id, ...snap.data() };
          if (!p.active) {
            setAuthError({ i18nKey: 'err.deactivated' });
            signOut(auth);
            return;
          }
          setUser(u);
          setProfile(p);
          setLoading(false);
        },
        (err) => {
          setAuthError(err);
          signOut(auth);
        },
      );
    });
    return () => {
      unsubAuth();
      if (unsubProfile) unsubProfile();
    };
  }, []);

  const login = useCallback(async (email, password) => {
    setAuthError(null);
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const logout = useCallback(() => signOut(auth), []);

  /**
   * First-run only: creates the very first admin account.
   * Firestore rules only allow this while `meta/setup` does not exist.
   */
  const bootstrapAdmin = useCallback(async ({ name, email, password }) => {
    setAuthError(null);
    await withSecondaryApp(async ({ auth: secAuth, db: secDb }) => {
      const cred = await createUserWithEmailAndPassword(secAuth, email.trim(), password);
      const uid = cred.user.uid;
      const batch = writeBatch(secDb);
      batch.set(doc(secDb, 'meta', 'setup'), { adminUid: uid, createdAt: serverTimestamp() });
      batch.set(doc(secDb, 'users', uid), {
        name: name.trim(),
        nameLower: normalizeSearch(name),
        email: email.trim().toLowerCase(),
        keywords: buildKeywords(name, email),
        role: 'admin',
        active: true,
        createdAt: serverTimestamp(),
        createdBy: uid,
      });
      await batch.commit();
    });
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const value = {
    user, profile, loading, authError, setAuthError,
    isAdmin: profile?.role === 'admin',
    login, logout, bootstrapAdmin,
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}
