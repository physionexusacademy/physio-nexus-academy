"use client";
import dynamic from "next/dynamic";
/** The interactive demo is loaded in the browser only, so none of it adds to the Cloudflare Worker. */
const Journey = dynamic(() => import("./Journey"), { ssr: false, loading: () => <div className="hc-journey" style={{ minHeight: 520 }} aria-busy="true" /> });
export function JourneyLoader() { return <Journey />; }
