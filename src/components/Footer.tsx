import Image from "next/image";
import { ExternalLink, Instagram, Mail, MapPin, MessageCircle, Phone, ShoppingBag, Star } from "lucide-react";
import { EQUIPMENT_PARTNER, equipmentPartnerWhatsapp } from "@/lib/equipment-partner";
import { footerLinks, siteConfig, whatsappLink } from "@/lib/site-config";
import { atlasPublished } from "@/lib/clinical-visual-atlas";
import { visibleWings } from "@/lib/academy-map";
import { BackToTop } from "@/components/BackToTop";
import { FxToggle } from "@/components/PerfGovernor";
import { MotionToggle } from "@/components/MotionGovernor";
import { FooterWings } from "@/components/FooterWings";
import { Ur } from "@/components/Ur";
import { SHELL_TEXT } from "@/lib/shell-ur";

/** The campus directory: every wing of the academy, contact and trust details. */
export function Footer() {
  const wings = visibleWings(atlasPublished);

  return (
    <footer className="nx-sky nx-grid nx-stars nx-footer">
      <div className="container-content pb-8 pt-14 sm:pt-16">
        <div className="grid gap-10 lg:grid-cols-[1.25fr_repeat(4,minmax(0,1fr))]">
          <div>
            <a href="/" className="nx-brand">
              <Image src="/images/pna-logo.png" alt="Physio Nexus Academy logo" width={44} height={44} className="nx-brand-logo !h-11 !w-11" />
              <span>
                <span className="nx-brand-name !text-lg">Physio Nexus Academy</span>
                <span className="nx-brand-sub"><Ur en={SHELL_TEXT.footerTagline.en} ur={SHELL_TEXT.footerTagline.ur} /></span>
              </span>
            </a>
            <p className="mt-5 max-w-sm text-sm leading-7 text-[var(--nx-mute)]">
              <Ur en={SHELL_TEXT.footerAbout.en} ur={SHELL_TEXT.footerAbout.ur} />
            </p>
            <div className="mt-5 space-y-2.5 text-sm">
              <a href={whatsappLink("Hello Physio Nexus Academy, I'd like to know more.")} className="flex items-center gap-2.5">
                <MessageCircle className="h-4 w-4 text-[var(--nx-aqua)]" aria-hidden="true" /> {siteConfig.contact.phoneDisplay}
              </a>
              <a href={`mailto:${siteConfig.contact.email}`} className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 text-[var(--nx-aqua)]" aria-hidden="true" /> {siteConfig.contact.email}
              </a>
              <p className="flex items-start gap-2.5 text-[#c4d6e8]">
                <MapPin className="mt-0.5 h-4 w-4 flex-none text-[var(--nx-aqua)]" aria-hidden="true" /> {siteConfig.contact.address}
              </p>
              <a href="/locations" className="flex items-center gap-2.5">
                <MapPin className="h-4 w-4 text-[var(--nx-aqua)]" aria-hidden="true" /> Home-visit cities
              </a>
              <a href={siteConfig.contact.social.instagram} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2.5">
                <Instagram className="h-4 w-4 text-[var(--nx-aqua)]" aria-hidden="true" /> @physionexusacademy
              </a>
              <a href={siteConfig.contact.googleReviewUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2.5 font-semibold !text-[var(--nx-amber)]">
                <Star className="h-4 w-4" aria-hidden="true" /> <Ur en={SHELL_TEXT.googleReview.en} ur={SHELL_TEXT.googleReview.ur} />
              </a>
            </div>
          </div>

          <FooterWings wings={wings} />
        </div>

        <div className="mt-12 flex flex-col gap-4 rounded-3xl border border-[var(--nx-line)] bg-white/[0.04] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <span className="nx-icon-tile nx-icon-tile-ghost !h-12 !w-12 text-xs font-black">CPD</span>
            <div>
              <p className="nx-kicker">Approved CPD Provider</p>
              <p className="mt-1.5 text-sm font-semibold text-white">Officially approved · The CPD Group · #791052</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href="https://thecpdregister.com" target="_blank" rel="noopener noreferrer" className="nx-btn nx-btn-ghost !min-h-[40px] !text-[0.85rem]">
              <Ur en={SHELL_TEXT.verifyProvider.en} ur={SHELL_TEXT.verifyProvider.ur} />
            </a>
            <a href="/verify" className="nx-btn nx-btn-ghost !min-h-[40px] !text-[0.85rem]">
              <Ur en={SHELL_TEXT.verifyCertificate.en} ur={SHELL_TEXT.verifyCertificate.ur} />
            </a>
          </div>
        </div>

        <section aria-label="Buy physiotherapy equipment" data-pna-equipment="darman-technology" className="mt-4 flex flex-col gap-4 rounded-3xl border border-[var(--nx-line)] bg-white/[0.04] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <span className="nx-icon-tile nx-icon-tile-ghost !h-12 !w-12" aria-hidden="true"><ShoppingBag className="h-5 w-5" /></span>
            <div>
              <p className="nx-kicker"><Ur en="Buy physiotherapy equipment" ur="Physiotherapy equipment khareedein" /></p>
              <p className="mt-1.5 text-sm font-semibold text-white">
                <Ur en={`Recommended supplier: ${EQUIPMENT_PARTNER.name}`} ur={`Recommended supplier: ${EQUIPMENT_PARTNER.name}`} />
              </p>
              <p className="mt-1 text-xs text-[var(--nx-dim)]">
                <Ur en="For your clinic or home. Sold and delivered by Darman Technology." ur="Clinic ya ghar ke liye. Saman Darman Technology bechti aur deliver karti hai." />
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={EQUIPMENT_PARTNER.site} target="_blank" rel="noopener sponsored" className="nx-btn nx-btn-ghost !min-h-[44px] !text-[0.85rem]">
              <ExternalLink className="h-4 w-4" aria-hidden="true" /> {EQUIPMENT_PARTNER.siteLabel}
            </a>
            <a href={`tel:${EQUIPMENT_PARTNER.phoneTel}`} className="nx-btn nx-btn-ghost !min-h-[44px] !text-[0.85rem]" aria-label={`Call Darman Technology: ${EQUIPMENT_PARTNER.phoneDisplay}`}>
              <Phone className="h-4 w-4" aria-hidden="true" /> <Ur en="Call" ur="Call" />
            </a>
            <a href={equipmentPartnerWhatsapp()} target="_blank" rel="noopener" className="nx-btn nx-btn-ghost !min-h-[44px] !text-[0.85rem]" aria-label="WhatsApp Darman Technology">
              <MessageCircle className="h-4 w-4" aria-hidden="true" /> WhatsApp
            </a>
          </div>
        </section>

        <div className="mt-8 flex flex-col gap-4 border-t border-[var(--nx-line)] pt-6 text-xs text-[var(--nx-dim)] sm:flex-row sm:items-center sm:justify-between">
          <p><a href="/feedback" className="underline-offset-2 hover:underline"><Ur en="Share your experience" ur="Apna tajurba batayein" /></a></p>
          <p data-pna-reviewed="footer"><Ur en="Clinical content reviewed by Dr. Sajjad Raza PT." ur="Clinical content ka review Dr. Sajjad Raza PT ne kiya hai." /></p>
          <p>© {new Date().getFullYear()} Physio Nexus Academy. <Ur en={SHELL_TEXT.rights.en} ur={SHELL_TEXT.rights.ur} /></p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {footerLinks.legal.map((link) => (
              <a key={link.href} href={link.href} className="!text-[var(--nx-dim)] hover:!text-white">
                {link.label}
              </a>
            ))}
            <FxToggle />
            <MotionToggle />
            <BackToTop />
          </div>
        </div>
      </div>
    </footer>
  );
}
