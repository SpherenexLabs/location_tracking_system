import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getStorage } from "firebase/storage";
import { getDatabase } from "firebase/database";

const firebaseConfig = {
  apiKey: "AIzaSyC4ZJdYQSAaK0lLR8xsTRfiWNCi-EtV5k4",
  authDomain: "home-automation-385a6.firebaseapp.com",
  databaseURL: "https://home-automation-385a6-default-rtdb.firebaseio.com",
  projectId: "home-automation-385a6",
  storageBucket: "home-automation-385a6.appspot.com",
  messagingSenderId: "1057234954780",
  appId: "1:1057234954780:web:c09257b8d7a653443f0dd9",
  measurementId: "G-ZPWLDD8891"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const storage = getStorage(app);
const database = getDatabase(app);

export { auth, storage, database };