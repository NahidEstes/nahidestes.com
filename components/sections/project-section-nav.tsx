"use client";

import { useEffect, useState } from "react";
import styles from "./project-story.module.css";

export function ProjectSectionNav({ sections }: { sections: { id: string; label: string }[] }) {
  const [active, setActive] = useState("overview");
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const elements = sections.map((section) => document.getElementById(section.id)).filter((element): element is HTMLElement => Boolean(element));
    const observer = new IntersectionObserver(() => {
      const nearest = elements.map((element) => ({ id: element.id, rect: element.getBoundingClientRect() }))
        .filter(({ rect }) => rect.bottom > 145 && rect.top < window.innerHeight * .5)
        .sort((a, b) => Math.abs(a.rect.top - 145) - Math.abs(b.rect.top - 145))[0];
      if (nearest) setActive(nearest.id);
    }, { rootMargin: "-145px 0px -50% 0px" });
    for (const element of elements) observer.observe(element);
    return () => observer.disconnect();
  }, [sections]);

  return <nav className={styles.sectionNav} aria-label="Case study sections"><div className="container">{sections.map((section) => <a key={section.id} href={`#${section.id}`} aria-current={active === section.id ? "location" : undefined} onClick={() => setActive(section.id)}>{section.label}</a>)}</div></nav>;
}
