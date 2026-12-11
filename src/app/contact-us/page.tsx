import type { Metadata } from "next";

import { PhoneIcon } from "@/components/ui/icons";
import { ContactForm } from "@/features/contact/components/contact-form";
import { shopPhones } from "@/features/layout/lib/shop-phones";
import { findFacebookLink } from "@/features/layout/lib/social-links";
import { getDictionary } from "@/i18n/get-dictionary";
import { getSiteSettings } from "@/server/services/site-settings.service";

// Rendered per request like the other pages: the layout reads categories and
// site settings from the backend, which is not reachable while CI builds the image.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getDictionary();
  return {
    title: t.contactPage.title,
    description: t.contactPage.intro,
    alternates: { canonical: "/contact-us" },
  };
}

/**
 * お問い合わせ. The form is the client island; the shop's own contact details
 * sit beside it for shoppers who would rather call.
 */
export default async function ContactUsPage() {
  const [t, settings] = await Promise.all([getDictionary(), getSiteSettings()]);
  const c = t.contactPage;
  const phones = shopPhones(settings);
  // Admin-managed social link; the block is simply absent until the shop adds one.
  const facebook = findFacebookLink(settings.socialLinks);

  return (
    <div className="shell max-w-[1040px] py-8 md:py-12">
      <header className="mb-8 max-w-[640px]">
        <h1 className="mb-3 text-[22px] leading-[1.3] font-black md:text-[28px]">{c.title}</h1>
        <p className="text-[14px] leading-7 text-ink-muted">{c.intro}</p>
      </header>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-12">
        <section className="rounded-2xl border border-line-soft bg-white px-5 py-6 md:px-8 md:py-8">
          <ContactForm />
        </section>

        <aside className="rounded-2xl border border-line-soft bg-mist-soft px-5 py-6">
          <h2 className="mb-4 text-[15px] font-black">{c.shopHeading}</h2>
          <p className="mb-1 text-[14px] font-bold text-ink-strong">{settings.companyName}</p>
          {settings.address ? (
            <p className="mb-4 text-[13px] leading-6 text-ink-muted">{settings.address}</p>
          ) : null}
          <ul className="flex flex-col gap-2.5">
            {phones.map((phone) => (
              <li key={phone.kind}>
                <a
                  href={phone.href}
                  className="flex items-center gap-2 text-[14px] font-bold text-ink-strong transition-colors hover:text-accent"
                >
                  <PhoneIcon />
                  <span className="text-[12px] font-semibold text-ink-muted">
                    {t.phoneLabels[phone.kind]}
                  </span>
                  {phone.number}
                </a>
              </li>
            ))}
          </ul>
          {facebook ? (
            // For shoppers who would rather chat than fill in a form or call:
            // opens the shop's Facebook page, where Messenger is one tap away.
            <div className="mt-5 border-t border-line pt-4">
              <h2 className="mb-1.5 text-[15px] font-black">{c.facebookHeading}</h2>
              <p className="mb-3 text-[12.5px] leading-6 text-ink-muted">{c.facebookNote}</p>
              <a
                href={facebook.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 rounded-lg border border-line bg-white px-4 py-2.5 text-[13px] font-bold text-ink-body transition-colors hover:border-[#1877f2] hover:text-[#1877f2]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- admin-managed logo URL, arbitrary domain */}
                <img
                  src={facebook.logoUrl}
                  alt=""
                  className="size-5 flex-none rounded-full object-cover"
                />
                {t.contactByFacebook}
                <span aria-hidden className="text-ink-faint">
                  ↗
                </span>
              </a>
            </div>
          ) : null}
          <p className="mt-5 border-t border-line pt-4 text-[12.5px] leading-6 text-ink-muted">
            {c.replyNote}
          </p>
        </aside>
      </div>
    </div>
  );
}
