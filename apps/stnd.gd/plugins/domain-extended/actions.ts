/**
 * Domain Extended Actions
 */
import { defineAction } from "astro:actions";
import { z } from "zod";
import Author from "@plugins/models/Author";
import Log from "@stnd/log";

const log = Log({ scope: "domain-actions" });

export const actions = {
    // --- CUSTOM DOMAINS ---
    getCustomDomain: defineAction({
        accept: "json",
        handler: async (_, context) => {
            const { root } = context.locals;
            if (!root?.visitor || root.visitor.raw.isAnonymous) throw new Error("Auth required");
            const author = new Author(root, root.visitor.raw);
            const isVerified = !!author.raw.custom_domain_verified;
            return {
                success: true,
                data: {
                    domain: author.raw.custom_domain,
                    verified: isVerified,
                    verificationToken: isVerified ? null : author.raw.custom_domain_verification_token,
                    verifiedAt: author.raw.custom_domain_verified_at,
                },
            };
        },
    }),

    setCustomDomain: defineAction({
        accept: "json",
        input: z.object({ domain: z.string().min(1) }),
        handler: async (input, context) => {
            const { root } = context.locals;
            if (!root?.visitor || root.visitor.raw.isAnonymous) throw new Error("Auth required");
            const author = new Author(root, root.visitor.raw);
            if (!author.raw.isPaying) throw new Error("Paid feature only");
            const result = await author.setCustomDomain(input.domain);
            log.info("Custom domain set", { userId: author.raw.id, domain: input.domain });
            return { success: true, data: result };
        },
    }),

    verifyCustomDomain: defineAction({
        accept: "json",
        handler: async (_, context) => {
            const { root } = context.locals;
            if (!root?.visitor || root.visitor.raw.isAnonymous) throw new Error("Auth required");
            const user = root.visitor.raw;
            if (!user.custom_domain || !user.custom_domain_verification_token) throw new Error("No domain pending");
            if (user.custom_domain_verified === 1) return { success: true, message: "Already verified" };
            const author = new Author(root, user);
            await author.verifyCustomDomain();
            return { success: true, data: { domain: user.custom_domain, verified: true } };
        },
    }),

    removeCustomDomain: defineAction({
        accept: "json",
        handler: async (_, context) => {
            const { root } = context.locals;
            if (!root?.visitor || root.visitor.raw.isAnonymous) throw new Error("Auth required");
            const author = new Author(root, root.visitor.raw);
            await author.removeCustomDomain();
            return { success: true };
        },
    }),

    // --- EMAIL ADDRESS ---
    getEmailAddress: defineAction({
        accept: "json",
        handler: async (_, context) => {
            const { root } = context.locals;
            if (!root?.visitor || root.visitor.raw.isAnonymous) throw new Error("Auth required");
            const author = new Author(root, root.visitor.raw);
            const result = await author.getOrCreateEmailAddress();
            return { success: true, data: { email_address: result.emailAddress } };
        },
    }),

    regenerateEmailAddress: defineAction({
        accept: "json",
        handler: async (_, context) => {
            const { root } = context.locals;
            if (!root?.visitor || root.visitor.raw.isAnonymous) throw new Error("Auth required");
            const author = new Author(root, root.visitor.raw);
            const result = await author.regenerateEmailAddress();
            return { success: true, data: { email_address: result.emailAddress } };
        },
    }),
};

export default actions;
