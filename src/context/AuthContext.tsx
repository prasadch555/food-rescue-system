import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, updateDoc } from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  logOutUser,
} from '../lib/firebase';
import {
  AccountStatus,
  UserPrivateProfile,
  UserPublicProfile,
  UserRole,
} from '../types/foodbridge';
import { registerUserProfile } from '../services/foodbridgeService';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserPublicProfile | null;
  privateProfile: UserPrivateProfile | null;
  authReady: boolean;
  isAdmin: boolean;
  needsOnboarding: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserPublicProfile | null>(null);
  const [privateProfile, setPrivateProfile] = useState<UserPrivateProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const loadUserProfiles = useCallback(async (user: User | null) => {
    if (!user) {
      setProfile(null);
      setPrivateProfile(null);
      return;
    }

    const isBootstrappedAdmin =
      user.emailVerified &&
      user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

    try {
      const pubRef = doc(db, 'users', user.uid);
      const privRef = doc(db, 'users', user.uid, 'private', 'profile');
      const [pubSnap, privSnap] = await Promise.all([getDoc(pubRef), getDoc(privRef)]);

      if (pubSnap.exists()) {
        let pubData = pubSnap.data() as UserPublicProfile;

        // If an email/password user has now verified their email, automatically advance status
        if (
          user.emailVerified &&
          pubData.accountStatus === AccountStatus.EMAIL_VERIFICATION_PENDING
        ) {
          const nextStatus =
            pubData.role === UserRole.NGO
              ? AccountStatus.PENDING_APPROVAL
              : AccountStatus.ACTIVE;
          await updateDoc(pubRef, {
            accountStatus: nextStatus,
            updatedAt: serverTimestamp(),
          });
          if (privSnap.exists()) {
            await updateDoc(privRef, {
              emailVerified: true,
              updatedAt: serverTimestamp(),
            });
          }
          pubData = { ...pubData, accountStatus: nextStatus };
        }

        setProfile(pubData);
        setPrivateProfile(privSnap.exists() ? (privSnap.data() as UserPrivateProfile) : null);
      } else if (isBootstrappedAdmin) {
        // Automatically bootstrap initial Administrator profile for verified project owner
        await registerUserProfile(
          {
            uid: user.uid,
            email: user.email || BOOTSTRAPPED_ADMIN_EMAIL,
            emailVerified: true,
            displayName: user.displayName || 'FoodBridge Administrator',
            phone: '+91-40-2200-1000',
            role: UserRole.ADMIN,
            organizationName: 'FoodBridge Operations Command',
            organizationType: 'Platform Administration',
            fullAddress: 'Central Operations Hub, Hyderabad',
            city: 'Hyderabad',
            state: 'Telangana',
            pinCode: '500001',
            latitude: 17.385,
            longitude: 78.4867,
          },
          true
        );
        const [newPub, newPriv] = await Promise.all([getDoc(pubRef), getDoc(privRef)]);
        setProfile(newPub.exists() ? (newPub.data() as UserPublicProfile) : null);
        setPrivateProfile(newPriv.exists() ? (newPriv.data() as UserPrivateProfile) : null);
      } else {
        setProfile(null);
        setPrivateProfile(null);
      }
    } catch (error) {
      console.error('Error loading user profile:', error);
      setProfile(null);
      setPrivateProfile(null);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      await loadUserProfiles(user);
      setAuthReady(true);
    });
    return unsubscribe;
  }, [loadUserProfiles]);

  const refreshProfile = useCallback(async () => {
    if (auth.currentUser) {
      await auth.currentUser.reload();
      setFirebaseUser(auth.currentUser);
      await loadUserProfiles(auth.currentUser);
    }
  }, [loadUserProfiles]);

  const handleSignOut = useCallback(async () => {
    await logOutUser();
    setProfile(null);
    setPrivateProfile(null);
  }, []);

  const isAdmin =
    Boolean(
      firebaseUser?.emailVerified &&
        firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
    ) || profile?.role === UserRole.ADMIN;

  const needsOnboarding = Boolean(firebaseUser && authReady && !profile);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        privateProfile,
        authReady,
        isAdmin,
        needsOnboarding,
        refreshProfile,
        signOut: handleSignOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
