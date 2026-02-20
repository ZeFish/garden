import { createAuthClient } from "better-auth/svelte";
import { passkeyClient } from "@better-auth/passkey/client";
import { magicLinkClient } from "better-auth/client/plugins";

/**
 * Creates a configured BetterAuth client tailored for the Standard framework.
 * 
 * Includes the Passkeys plugin per requirements.
 */
export const accountClient = createAuthClient({
    plugins: [
        passkeyClient(),
        magicLinkClient()
    ]
});

// Re-export common client capabilities
export const { signIn, signUp, useSession, signOut } = accountClient;
