import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyCoyUGTABLnmUHcXJIMd5_fmjjTUIMFmGQ',
  authDomain: 'sievpheav-luy.firebaseapp.com',
  projectId: 'sievpheav-luy',
  storageBucket: 'sievpheav-luy.firebasestorage.app',
  messagingSenderId: '129104836402',
  appId: '1:129104836402:web:f7134d5e127ed57a0e892b',
  measurementId: 'G-JB4VBM1W2W'
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager()
  })
});
