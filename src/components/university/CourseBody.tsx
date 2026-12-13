"use client";

import { useState, type ReactNode } from "react";

/** A course's two tabs: the lectures (default) and "About" (outcomes, textbooks). Both stay in the HTML; the inactive one is only hidden. */
export function CourseBody({ lectures, about, topics }: { lectures: ReactNode; about: ReactNode; topics: number }) {
  const [tab, setTab] = useState<"lectures" | "about">("lectures");
  return (
    <div className="uni-cbody2">
      <div className="uni-tabs" role="tablist" aria-label="Course sections">
        <button type="button" role="tab" aria-selected={tab === "lectures"} className="uni-tab" onClick={() => setTab("lectures")}>Contents <small>{topics}</small></button>
        <button type="button" role="tab" aria-selected={tab === "about"} className="uni-tab" onClick={() => setTab("about")}>Preface &amp; reading</button>
      </div>
      <div role="tabpanel" hidden={tab !== "lectures"}>{lectures}</div>
      <div role="tabpanel" hidden={tab !== "about"}>{about}</div>
    </div>
  );
}
