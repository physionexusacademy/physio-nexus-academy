/**
 * Default social preview image. A page that sets its own `openGraph` block replaces the site's one entirely (Next does not merge the images),
 * so every such block lists these images unless the page has a better one of its own (a technique photo, a poster).
 */
export const OG_CARD = "https://physionexusacademy.com/images/pna-og-card.png";
export const DEFAULT_OG_IMAGES = [
  { url: OG_CARD, width: 1200, height: 630, alt: "Physio Nexus Academy: physiotherapy learning, clinical skills and rehab care in Pakistan" },
];
export const DEFAULT_TWITTER_IMAGES = [OG_CARD];
