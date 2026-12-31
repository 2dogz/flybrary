import Flybrary from "./flybrary";
import { getChatGPTUser, chatGPTSignInPath, chatGPTSignOutPath } from "./chatgpt-auth";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await getChatGPTUser();
  return <Flybrary
    initialUser={user ? { displayName: user.displayName, email: user.email } : null}
    signInPath={chatGPTSignInPath("/")}
    signOutPath={chatGPTSignOutPath("/")}
  />;
}
