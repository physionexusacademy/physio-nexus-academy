/**
 * The pages of the study area. A signed-in participant must never reach the public "Ask Physio Nexus AI" assistant from inside it, in either group: Group A gets only the
 * study AI layer (gated, logged, frozen), and Group B gets no AI at all. So the assistant's button is not drawn on any RehabVerse page.
 */
export function publicAiHiddenFor(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return pathname === "/rehabverse" || pathname.startsWith("/rehabverse/");
}
