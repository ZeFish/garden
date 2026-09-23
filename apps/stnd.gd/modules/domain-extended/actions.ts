/**
 * Domain Extended Actions
 */
import { defineAction } from "astro:actions";
import { z } from "zod";
import Author, { type AuthorData } from "@modules/core/models/Author";
import Log from "@stnd/log";

const log = Log({ scope: "domain-actions" });

interface CloudflareConfig {
  apiToken: string;
  zoneId: string;
}

/**
 * Perform a real DNS TXT query using Cloudflare DNS-over-HTTPS (DoH).
 */
async function verifyDnsTxtRecord(domain: string, expectedToken: string): Promise<boolean> {
  try {
    const queryUrl = `https://cloudflare-dns.com/dns-query?name=stnd-verify.${encodeURIComponent(domain)}&type=TXT`;
    const response = await fetch(queryUrl, {
      headers: {
        accept: "application/dns-json",
      },
    });

    if (!response.ok) {
      log.error(`DNS DoH fetch failed with status ${response.status}`);
      return false;
    }

    const data = (await response.json()) as any;
    if (!data.Answer || !Array.isArray(data.Answer)) {
      return false;
    }

    for (const answer of data.Answer) {
      if (answer.type === 16) { // TXT record
        const txtValue = String(answer.data).replace(/^"|"$/g, "").trim();
        if (txtValue === expectedToken.trim()) {
          return true;
        }
      }
    }
    return false;
  } catch (err) {
    log.error("DNS DoH verification error:", err);
    return false;
  }
}

/**
 * Register a custom hostname in Cloudflare (Cloudflare for SaaS).
 */
export async function addCloudflareCustomHostname(config: CloudflareConfig, domain: string): Promise<void> {
  const url = `https://api.cloudflare.com/client/v4/zones/${config.zoneId}/custom_hostnames`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${config.apiToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      hostname: domain,
      ssl: {
        method: "txt",
        type: "dv",
      },
    }),
  });

  const data = (await response.json()) as any;
  if (!response.ok || !data.success) {
    const errorMsg = data.errors?.map((e: any) => e.message).join(", ") || "Unknown Cloudflare error";
    throw new Error(`Cloudflare API error: ${errorMsg}`);
  }
}

/**
 * Delete a custom hostname from Cloudflare.
 */
export async function removeCloudflareCustomHostname(config: CloudflareConfig, domain: string): Promise<void> {
  // 1. Find the hostname ID
  const listUrl = `https://api.cloudflare.com/client/v4/zones/${config.zoneId}/custom_hostnames?hostname=${encodeURIComponent(domain)}`;
  const listRes = await fetch(listUrl, {
    headers: {
      "Authorization": `Bearer ${config.apiToken}`,
    },
  });

  if (!listRes.ok) {
    throw new Error(`Cloudflare Hostname search failed with status ${listRes.status}`);
  }

  const listData = (await listRes.json()) as any;
  if (!listData.success || !listData.result || listData.result.length === 0) {
    log.warn(`Hostname ${domain} not found on Cloudflare. Skipping deletion.`);
    return;
  }

  const hostnameId = listData.result[0].id;

  // 2. Perform the delete request
  const deleteUrl = `https://api.cloudflare.com/client/v4/zones/${config.zoneId}/custom_hostnames/${hostnameId}`;
  const deleteRes = await fetch(deleteUrl, {
    method: "DELETE",
    headers: {
      "Authorization": `Bearer ${config.apiToken}`,
    },
  });

  const deleteData = (await deleteRes.json()) as any;
  if (!deleteRes.ok || !deleteData.success) {
    const errorMsg = deleteData.errors?.map((e: any) => e.message).join(", ") || "Unknown Cloudflare error";
    throw new Error(`Cloudflare Hostname delete failed: ${errorMsg}`);
  }
}

export const actions = {
  // --- CUSTOM DOMAINS ---
  getCustomDomain: defineAction({
    accept: "json",
    handler: async (_, context) => {
      const { root } = context.locals;
      if (!root?.user || !root.user.raw.isAuthenticated)
        throw new Error("Auth required");
      const author = new Author(root, root.user.raw as AuthorData);
      const isVerified = !!author.raw.custom_domain_verified;
      return {
        success: true,
        data: {
          domain: author.raw.custom_domain,
          verified: isVerified,
          verificationToken: isVerified
            ? null
            : author.raw.custom_domain_verification_token,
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
      if (!root?.user || !root.user.raw.isAuthenticated)
        throw new Error("Auth required");
      const author = new Author(root, root.user.raw as AuthorData);
      if (!author.raw.isPaying) throw new Error("Paid feature only");

      const result = await author.setCustomDomain(input.domain);
      if (!result.success) {
        throw new Error(result.error);
      }

      // Synchronize root note frontmatter so Obsidian sync reflects the domain
      try {
        const { syncRootNoteFrontmatter } = await import("@modules/core/models/actions");
        await syncRootNoteFrontmatter(root, author.raw.id, {
          "garden-domain": input.domain,
          domain: null,
          garden_domain: null,
        });
      } catch (syncErr) {
        log.warn("Failed to sync root note frontmatter for domain:", syncErr);
      }

      log.info("Custom domain set", {
        userId: author.raw.id,
        domain: input.domain,
      });
      return { success: true, data: result };
    },
  }),

  verifyCustomDomain: defineAction({
    accept: "json",
    handler: async (_, context) => {
      const { root } = context.locals;
      if (!root?.user || !root.user.raw.isAuthenticated)
        throw new Error("Auth required");
      const user = root.user.raw as AuthorData;
      if (!user.custom_domain || !user.custom_domain_verification_token)
        throw new Error("No domain pending");
      if (user.custom_domain_verified)
        return { success: true, message: "Already verified" };

      const author = new Author(root, user);
      
      const cfToken = root.env.CLOUDFLARE_API_TOKEN;
      const isDev = process.env.NODE_ENV === "development" || !cfToken;

      if (isDev) {
        log.info("Skipping real DNS verification in development mode.");
      } else {
        const isVerified = await verifyDnsTxtRecord(user.custom_domain, user.custom_domain_verification_token);
        if (!isVerified) {
          throw new Error(`DNS verification failed: TXT record at stnd-verify.${user.custom_domain} not found or incorrect.`);
        }
      }

      await author.verifyCustomDomain();
      return {
        success: true,
        data: { domain: user.custom_domain, verified: true },
      };
    },
  }),

  removeCustomDomain: defineAction({
    accept: "json",
    handler: async (_, context) => {
      const { root } = context.locals;
      if (!root?.user || !root.user.raw.isAuthenticated)
        throw new Error("Auth required");
      const author = new Author(root, root.user.raw as AuthorData);

      const cfToken = root.env.CLOUDFLARE_API_TOKEN;
      const cfZoneId = root.env.CLOUDFLARE_ZONE_ID;
      const domain = author.raw.custom_domain;

      if (domain && cfToken && cfZoneId) {
        try {
          await removeCloudflareCustomHostname({ apiToken: cfToken, zoneId: cfZoneId }, domain);
        } catch (cfErr: any) {
          log.error("Failed to remove custom hostname from Cloudflare:", cfErr);
          // Keep going to remove from database anyway so user isn't stuck
        }
      }

      await author.removeCustomDomain();

      // Synchronize root note frontmatter so Obsidian sync drops the domain key
      try {
        const { syncRootNoteFrontmatter } = await import("@modules/core/models/actions");
        await syncRootNoteFrontmatter(root, author.raw.id, {
          "garden-domain": null,
          domain: null,
          garden_domain: null,
        });
      } catch (syncErr) {
        log.warn("Failed to sync root note frontmatter for domain removal:", syncErr);
      }

      return { success: true };
    },
  }),

  // --- EMAIL ADDRESS ---
  getEmailAddress: defineAction({
    accept: "json",
    handler: async (_, context) => {
      const { root } = context.locals;
      if (!root?.user || !root.user.raw.isAuthenticated)
        throw new Error("Auth required");
      const author = new Author(root, root.user.raw as AuthorData);
      const result = await author.getOrCreateEmailAddress();
      return { success: true, data: { email_address: result.emailAddress } };
    },
  }),

  regenerateEmailAddress: defineAction({
    accept: "json",
    handler: async (_, context) => {
      const { root } = context.locals;
      if (!root?.user || !root.user.raw.isAuthenticated)
        throw new Error("Auth required");
      const author = new Author(root, root.user.raw as AuthorData);
      const result = await author.regenerateEmailAddress();
      return { success: true, data: { email_address: result.emailAddress } };
    },
  }),
};

export default actions;
