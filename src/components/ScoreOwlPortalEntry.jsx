import React, { useMemo } from "react";
import { getApps, getApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
} from "firebase/auth";
import HomePortal from "./HomePortal";

export default function ScoreOwlPortalEntry() {
  const { auth, googleProvider } = useMemo(() => {
    const app = getApps().length ? getApp() : null;
    const authInstance = app ? getAuth(app) : getAuth();
    const provider = new GoogleAuthProvider();
    return { auth: authInstance, googleProvider: provider };
  }, []);

  return (
    <HomePortal
      auth={auth}
      googleProvider={googleProvider}
      signInWithPopup={signInWithPopup}
      signInWithEmailAndPassword={signInWithEmailAndPassword}
      createUserWithEmailAndPassword={createUserWithEmailAndPassword}
      sendPasswordResetEmail={sendPasswordResetEmail}
    />
  );
}

