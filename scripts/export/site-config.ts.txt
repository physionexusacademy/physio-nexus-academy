/** The product's contact details. Replace the placeholders before launch (README, "Before launch"). */
const product = require("../../product.config.json") as { name: string; supportEmail: string };

export const siteConfig = {
  academyName: product.name,
  shortName: product.name,
  contact: {
    phoneDisplay: "",
    phoneRaw: "",
    email: product.supportEmail,
    address: "",
    hours: "",
    serviceAreas: [] as string[],
  },
  medicalDisclaimer:
    "Information in this product is for general exercise support and does not replace an individual clinical assessment or emergency medical care. If you have severe, sudden or emergency symptoms, contact an appropriate emergency medical service. Final treatment decisions are made by your physiotherapist after assessment.",
  legalNotice: "This is a template and must be reviewed by a qualified professional before public launch.",
};

/** WhatsApp is off until a number is set in siteConfig.contact.phoneRaw. */
export const whatsappLink = (message?: string) => {
  const number = siteConfig.contact.phoneRaw;
  if (!number) return "#";
  const base = `https://wa.me/${number}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
};
