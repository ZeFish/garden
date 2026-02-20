/**
 * System actions bundle for Account Module embedded in Launcher.
 */
import { signOut } from "@stnd/account/client";

const systemActions = [
    {
        trigger: "::logout",
        meta: {
            title: "Logout",
            desc: "End your session and log out",
            icon: "ph:sign-out",
        },
        action: async () => {
            try {
                await signOut();
                window.toast("Logged out successfully", "success");
                window.location.href = "/"; // Force refresh to clear state
            } catch (err) {
                console.error("Logout failed:", err);
                window.toast("Failed to logout", "error");
            }
        },
    },
];

export default systemActions;
