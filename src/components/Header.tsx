import { motion, useMotionValueEvent, useScroll } from "framer-motion";
import { useState } from "react";
import { site } from "../content";
import { ease } from "../lib/motion";
import { useRevealed } from "../reveal";
import { LiveClock } from "./LiveClock";
import { RollText } from "./RollText";

// Fixed header that steps out of the way while reading down the page and
// slides back the moment the visitor scrolls up, which is when they usually
// want to get back to the top. It blends with "difference" so it reads on both the dark
// stages and the light cards without a background plate.
export function Header() {
  const revealed = useRevealed();
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { scrollY } = useScroll();

  useMotionValueEvent(scrollY, "change", (current) => {
    const previous = scrollY.getPrevious() ?? 0;
    const delta = current - previous;
    setScrolled(current > 40);
    if (Math.abs(delta) < 6) return;
    setHidden(delta > 0 && current > 240);
  });

  const shown = revealed && !hidden;

  return (
    <motion.header
      className={`site-header${scrolled ? " is-scrolled" : ""}`}
      initial={{ y: "-130%" }}
      animate={{ y: shown ? "0%" : "-130%" }}
      transition={{
        duration: 0.85,
        ease: ease.out,
        delay: revealed && !scrolled ? 0.55 : 0,
      }}
    >
      <a
        className="wordmark"
        href="#top"
        aria-label={`${site.name}, back to top`}
        data-cursor="Top"
      >
        {/* A wax seal pressed with the initials. */}
        <span className="wordmark-mark" aria-hidden="true">
          <span className="seal-wax" />
          <span className="seal-ring" />
          <span className="seal-letters">
            R<span>K</span>
          </span>
        </span>
        <span className="wordmark-name">
          <RollText>{site.name}</RollText>
        </span>
      </a>

      {/* Embossed label tape, punched out on a label maker. */}
      <div className="availability">
        <i aria-hidden="true" />
        <span>{site.availability}</span>
      </div>

      <div className="header-end">
        <span className="header-time">
          <LiveClock flaps />
        </span>
      </div>
    </motion.header>
  );
}
