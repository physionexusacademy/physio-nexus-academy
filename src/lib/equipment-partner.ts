/** PNA's recommended equipment supplier (owner's choice). Shown in the footer's "Buy physiotherapy equipment" box. */
export const EQUIPMENT_PARTNER = {
  name: "Darman Technology",
  site: "https://www.darmantech.com",
  siteLabel: "darmantech.com",
  phoneDisplay: "+92 335 3455270",
  phoneTel: "+923353455270",
  whatsapp: "923353455270",
};

export const equipmentPartnerWhatsapp = () =>
  `https://wa.me/${EQUIPMENT_PARTNER.whatsapp}?text=${encodeURIComponent("Assalam-o-alaikum, I found Darman Technology on Physio Nexus Academy and would like to ask about physiotherapy equipment.")}`;
