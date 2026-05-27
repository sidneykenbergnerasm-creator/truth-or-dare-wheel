import { initializeApp } from "firebase/app";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  onSnapshot,
  serverTimestamp,
  arrayUnion,
  collection,
  addDoc,
  query,
  orderBy,
  limit,
  deleteDoc,
  getDocs
} from "firebase/firestore";

/**
 * Firebase 配置说明：
 * 1. 在 Firebase 控制台创建 Web App。
 * 2. 复制 firebaseConfig。
 * 3. 建议新建 .env.local，把下面这些 VITE_FIREBASE_xxx 填进去。
 *
 * .env.local 示例：
 * VITE_FIREBASE_API_KEY=你的apiKey
 * VITE_FIREBASE_AUTH_DOMAIN=你的项目.firebaseapp.com
 * VITE_FIREBASE_PROJECT_ID=你的项目id
 * VITE_FIREBASE_STORAGE_BUCKET=你的项目.appspot.com
 * VITE_FIREBASE_MESSAGING_SENDER_ID=你的senderId
 * VITE_FIREBASE_APP_ID=你的appId
 */
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "PASTE_YOUR_API_KEY",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "PASTE_YOUR_AUTH_DOMAIN",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "PASTE_YOUR_PROJECT_ID",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "PASTE_YOUR_STORAGE_BUCKET",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "PASTE_YOUR_SENDER_ID",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "PASTE_YOUR_APP_ID"
};

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

export {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  onSnapshot,
  serverTimestamp,
  arrayUnion,
  collection,
  addDoc,
  query,
  orderBy,
  limit,
  deleteDoc,
  getDocs
};
