import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyDBtmoDCWwwT4-muFiz2Ukith6DMr3mLSo",
  authDomain: "garanttrackerdiplom.firebaseapp.com",
  databaseURL: "https://garanttrackerdiplom-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "garanttrackerdiplom",
  storageBucket: "garanttrackerdiplom.firebasestorage.app",
  messagingSenderId: "818063144371",
  appId: "1:818063144371:web:7831ba6117659e130d07c6"
};


const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const storage = getStorage(app);

export { db, storage };