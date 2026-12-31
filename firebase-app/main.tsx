import { initializeApp, type FirebaseOptions } from "firebase/app";
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { createRoot } from "react-dom/client";
import Flybrary from "../app/flybrary";
import "../app/globals.css";
import { libraryStorage } from "./library-storage";
import { catalogStorage } from "./catalog-storage";

const root = createRoot(document.getElementById("root")!);

async function start() {
  const response = await fetch("/__/firebase/init.json");
  if (!response.ok) throw new Error("Firebase Hosting configuration is unavailable.");
  const options: FirebaseOptions = await response.json();
  if (!options.apiKey || !options.authDomain || !options.projectId) throw new Error("Firebase web app configuration is incomplete.");
  const app = initializeApp(options);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const sharedCatalog = catalogStorage(db);
  const provider = new GoogleAuthProvider();
  const signIn = () => {
    void signInWithPopup(auth, provider).catch(() => {
      window.alert("Google sign-in could not finish. Allow pop-ups for this site and try again.");
    });
  };
  const signOutUser = () => {
    void signOut(auth).catch(() => window.alert("Could not sign out. Please try again."));
  };
  onAuthStateChanged(auth, user => {
    root.render(<Flybrary key={user?.uid ?? "guest"}
      initialUser={user ? { displayName: user.displayName ?? user.email ?? "Flybrary user", email: user.email ?? "" } : null}
      provider="Google" signInPath="#sign-in" signOutPath="#sign-out" signIn={signIn} signOut={signOutUser}
      storage={user ? libraryStorage(db, user.uid) : undefined} catalogStorage={sharedCatalog} />);
  });
}

root.render(<p role="status">Loading Flybrary…</p>);
void start().catch(() => {
  root.render(<><p role="alert">Firebase sign-in is unavailable. Check the Hosting setup and reload to sync your library.</p>
    <Flybrary initialUser={null} provider="Google" signInPath="#" signOutPath="#"
      signIn={() => window.alert("Firebase sign-in is unavailable.")} /></>);
});
