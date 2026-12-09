import type { SocialLink } from "@/features/layout/api/site-settings.schema";

/**
 * The shop's Facebook page among the admin-managed social links, matched by
 * name or domain since admin enters both freely ("Facebook", "FB", fb.com…).
 */
export function findFacebookLink(socialLinks: SocialLink[]): SocialLink | undefined {
  return socialLinks.find(
    (social) => /facebook|^fb$/i.test(social.name) || /(facebook|fb)\.com/i.test(social.url),
  );
}
