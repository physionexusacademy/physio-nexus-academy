import { ExternalLink, MessageCircle, Phone, ShoppingBag } from "lucide-react";
import { Ur } from "@/components/Ur";

/**
 * PNA's equipment partner, Darman Technology, in the homepage hero: where to buy physiotherapy equipment, with the website,
 * a call and a WhatsApp button. Plain links (no script), so it costs nothing to the first paint.
 */
export const EQUIPMENT_PARTNER = {
  name: "Darman Technology",
  site: "https://www.darmantech.com",
  siteLabel: "www.darmantech.com",
  phoneDisplay: "+92 335 3455270",
  phoneTel: "+923353455270",
  whatsapp: "923353455270",
};

export function HeroPartner() {
  const p = EQUIPMENT_PARTNER;
  const wa = `https://wa.me/${p.whatsapp}?text=${encodeURIComponent("Assalam-o-alaikum, I found Darman Technology on Physio Nexus Academy and would like to ask about physiotherapy equipment.")}`;
  return (
    <aside className="hero-partner" aria-label="Equipment partner: Darman Technology" data-pna-partner="darman-technology">
      <div className="hero-partner-head">
        <span className="hero-partner-icon" aria-hidden="true"><ShoppingBag className="h-5 w-5" /></span>
        <div className="min-w-0">
          <p className="hero-partner-kicker"><Ur en="Official equipment partner" ur="Official equipment partner" /></p>
          <p className="hero-partner-name">{p.name}</p>
          <p className="hero-partner-text">
            <Ur
              en="Buying physiotherapy equipment for your clinic or home? Get it from Darman Technology."
              ur="Clinic ya ghar ke liye physiotherapy equipment khareedna hai? Darman Technology se lein."
            />
          </p>
        </div>
      </div>
      <div className="hero-partner-actions">
        <a href={p.site} target="_blank" rel="noopener sponsored" className="hero-partner-btn hero-partner-btn-main">
          <ExternalLink className="h-4 w-4" aria-hidden="true" /> <Ur en="Shop equipment" ur="Equipment dekhein" />
          <span className="hero-partner-url">{p.siteLabel}</span>
        </a>
        <a href={`tel:${p.phoneTel}`} className="hero-partner-btn" aria-label={`Call Darman Technology: ${p.phoneDisplay}`}>
          <Phone className="h-4 w-4" aria-hidden="true" /> {p.phoneDisplay}
        </a>
        <a href={wa} target="_blank" rel="noopener" className="hero-partner-btn hero-partner-btn-wa" aria-label="WhatsApp Darman Technology">
          <MessageCircle className="h-4 w-4" aria-hidden="true" /> WhatsApp
        </a>
      </div>
    </aside>
  );
}
