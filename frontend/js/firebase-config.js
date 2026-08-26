/**
 * JARVIS Firebase Cloud Firestore Integration Service
 * Handles Firebase App initialization, anonymous authentication,
 * Savage Mode preferences persistence, and cloud chat history logging.
 */
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { 
    getAuth, 
    GoogleAuthProvider, 
    signInWithPopup, 
    createUserWithEmailAndPassword, 
    signInWithEmailAndPassword, 
    signOut, 
    onAuthStateChanged 
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { 
    getFirestore, 
    doc, 
    getDoc, 
    setDoc, 
    addDoc, 
    collection, 
    serverTimestamp,
    deleteDoc 
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const currentHost = (typeof window !== "undefined" && window.location && window.location.hostname) ? window.location.hostname : "";
const isLocalhost = !currentHost || currentHost === "localhost" || currentHost === "127.0.0.1";

const firebaseConfig = {
  apiKey: "AIzaSyAyq1Mzgw-igZj_R8HRRqhqTYgeT8sGETI",
  authDomain: "jarvis-95ca0.firebaseapp.com",
  projectId: "jarvis-95ca0",
  storageBucket: "jarvis-95ca0.firebasestorage.app",
  messagingSenderId: "256950232852",
  appId: "1:256950232852:web:d112b8fa051d0ab49b4401"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
const provider = new GoogleAuthProvider();

export function signInWithGoogle() {
  signInWithPopup(auth, provider)
    .then((result) => {
      const user = result.user;
      console.log("Signed in:", user.displayName, user.email);
    })
    .catch((error) => {
      console.error("Google sign-in error:", error.message);
    });
}
if (typeof window !== "undefined") {
    window.signInWithGoogle = signInWithGoogle;
}

class FirebaseService {
    constructor() {
        this.app = app;
        this.db = null;
        this.auth = auth;
        this.userId = null;
        this.isInitialized = false;
        this.initPromise = null;
    }

    async init() {
        if (this.initPromise) return this.initPromise;

        this.initPromise = (async () => {
            try {
                this.db = getFirestore(this.app);
                this.isInitialized = true;
                
                if (this.auth.currentUser) {
                    this.userId = this.auth.currentUser.uid;
                }
                console.log("Firebase initialized successfully.");
            } catch (err) {
                console.warn("Firebase initialization warning (JARVIS operating in client standalone mode):", err);
                let localId = localStorage.getItem("jarvis_user_id");
                if (!localId) {
                    localId = "user_" + Date.now() + "_" + Math.random().toString(36).substr(2, 6);
                    localStorage.setItem("jarvis_user_id", localId);
                }
                this.userId = localId;
            }
            return this.userId;
        })();

        return this.initPromise;
    }

    onAuthChange(callback) {
        this.init().then(() => {
            if (!this.auth) return;
            onAuthStateChanged(this.auth, (user) => {
                if (user) {
                    this.userId = user.uid;
                    console.log("Authenticated user detected. UID:", user.uid);
                } else {
                    this.userId = null;
                    console.log("User signed out / unauthenticated.");
                }
                if (callback) callback(user);
            });
        });
    }

    async loginWithGoogle() {
        await this.init();
        if (!this.auth) throw new Error("Firebase Auth not initialized.");
        const provider = new GoogleAuthProvider();
        const result = await signInWithPopup(this.auth, provider);
        this.userId = result.user.uid;
        return result.user;
    }

    async signUpWithEmail(email, password) {
        await this.init();
        if (!this.auth) throw new Error("Firebase Auth not initialized.");
        const userCred = await createUserWithEmailAndPassword(this.auth, email, password);
        this.userId = userCred.user.uid;
        return userCred.user;
    }

    async loginWithEmail(email, password) {
        await this.init();
        if (!this.auth) throw new Error("Firebase Auth not initialized.");
        const userCred = await signInWithEmailAndPassword(this.auth, email, password);
        this.userId = userCred.user.uid;
        return userCred.user;
    }

    async logout() {
        await this.init();
        if (!this.auth) return;
        await signOut(this.auth);
        this.userId = null;
    }

    getCurrentUser() {
        return this.auth ? this.auth.currentUser : null;
    }

    async saveSavageMode(isEnabled) {
        try {
            await this.init();
            if (!this.db || !this.userId) return;

            const settingsRef = doc(this.db, "users", this.userId, "settings", "preferences");
            await setDoc(settingsRef, {
                savageMode: Boolean(isEnabled),
                updatedAt: serverTimestamp()
            }, { merge: true });

            console.log("Savage Mode state saved to Firestore for user:", this.userId);
        } catch (err) {
            console.warn("Firebase saveSavageMode error:", err);
        }
    }

    async loadSavageMode() {
        try {
            await this.init();
            if (!this.db || !this.userId) return null;

            const settingsRef = doc(this.db, "users", this.userId, "settings", "preferences");
            const docSnap = await getDoc(settingsRef);

            if (docSnap.exists() && docSnap.data().savageMode !== undefined) {
                return Boolean(docSnap.data().savageMode);
            }
        } catch (err) {
            console.warn("Firebase loadSavageMode error:", err);
        }
        return null;
    }

    async saveChatMessage(userMessage, jarvisResponse, inputMode = "text", chatId = null) {
        try {
            await this.init();
            if (!this.db || !this.userId) return;

            const chatsRef = collection(this.db, "users", this.userId, "chats");
            await addDoc(chatsRef, {
                userMessage: userMessage,
                jarvisResponse: jarvisResponse,
                inputMode: inputMode || "text",
                chatId: chatId || "default",
                timestamp: serverTimestamp()
            });

            console.log("Chat conversation saved to Firestore for user:", this.userId);
        } catch (err) {
            console.warn("Firebase saveChatMessage error:", err);
        }
    }

    async saveUserMemory(key, value) {
        try {
            await this.init();
            if (!this.db || !this.userId) return;

            const memRef = doc(this.db, "users", this.userId, "memory", key.replace(/\s+/g, "_").toLowerCase());
            await setDoc(memRef, {
                key: key,
                value: value,
                updatedAt: serverTimestamp()
            }, { merge: true });

            console.log("User memory saved to Firestore:", key, "=", value);
        } catch (err) {
            console.warn("Firebase saveUserMemory error:", err);
        }
    }

    async testConnection() {
        try {
            await this.init();
            if (!this.db || !this.userId) return false;

            const testDocRef = doc(this.db, "users", this.userId, "settings", "connection_test");
            await setDoc(testDocRef, {
                status: "connected",
                timestamp: serverTimestamp()
            });

            const docSnap = await getDoc(testDocRef);
            const success = docSnap.exists() && docSnap.data().status === "connected";

            // Clean up test document
            await deleteDoc(testDocRef);

            console.log("🔥 Firestore connection test passed successfully for user:", this.userId);
            return success;
        } catch (err) {
            console.warn("Firestore connection test notice:", err);
            return false;
        }
    }
}

window.firebaseService = new FirebaseService();

