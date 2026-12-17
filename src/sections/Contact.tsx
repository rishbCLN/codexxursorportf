import { AnimatePresence, motion, useInView } from 'framer-motion'
import { ArrowUp, ArrowUpRight, Check, Copy } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { contact, site } from '../content'
import { LocalTime } from '../components/LocalTime'
import { Magnetic } from '../components/Magnetic'
import { RollText } from '../components/RollText'
import { SectionLabel } from '../components/SectionLabel'
import { Spark } from '../components/Spark'
import { SplitWords } from '../components/SplitWords'
import { ease } from '../lib/motion'

export function Contact() {
  const [copied, setCopied] = useState(false)
  const wordRef = useRef<HTMLParagraphElement>(null)
  const wordInView = useInView(wordRef, { once: true, amount: 0.4 })
  const socials = site.socials.filter((link) => link.href)

  useEffect(() => {
    if (!copied) return
    const id = window.setTimeout(() => setCopied(false), 2200)
    return () => window.clearTimeout(id)
  }, [copied])

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(site.email)
      setCopied(true)
    } catch {
      window.location.href = `mailto:${site.email}`
    }
  }

  const year = new Date().getFullYear()
  const wordmark = site.name.toUpperCase()

  return (
    <footer id="contact" className="contact" aria-labelledby="contact-title">
      <div className="container contact-inner">
        <SectionLabel index="06">Contact</SectionLabel>

        <div className="contact-main">
          <h2 id="contact-title" className="contact-title">
            <SplitWords parts={contact.headline[0]} className="contact-line" />
            <SplitWords
              parts={[{ text: contact.headline[1] }, { text: contact.headlineAccent, className: 'serif gold' }]}
              className="contact-line"
              delay={0.12}
            />
          </h2>

          <Magnetic strength={0.45} className="contact-cta-wrap">
            <a className="contact-cta" href={`mailto:${site.email}`} data-cursor="Write">
              <Spark size={22} />
              <span>
                Say
                <br />
                hello
              </span>
            </a>
          </Magnetic>
        </div>

        <div className="contact-row">
          <motion.p
            className="contact-lede"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.6 }}
            transition={{ duration: 1, ease: ease.out }}
          >
            {contact.lede}
          </motion.p>

          <div className="contact-links">
            <div className="contact-email">
              <a href={`mailto:${site.email}`} className="contact-email-link">
                <RollText>{site.email}</RollText>
              </a>
              <button type="button" className="copy-button" onClick={copyEmail} aria-label="Copy email address">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={copied ? 'done' : 'copy'}
                    className="copy-button-inner"
                    initial={{ y: '100%', opacity: 0 }}
                    animate={{ y: '0%', opacity: 1 }}
                    exit={{ y: '-100%', opacity: 0 }}
                    transition={{ duration: 0.35, ease: ease.out }}
                  >
                    {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                    {copied ? 'Copied' : 'Copy'}
                  </motion.span>
                </AnimatePresence>
              </button>
              <span className="sr-only" role="status" aria-live="polite">
                {copied ? 'Email address copied' : ''}
              </span>
            </div>
            {socials.length > 0 && (
              <ul className="contact-socials">
                {socials.map((link) => (
                  <li key={link.label}>
                    <a href={link.href} target="_blank" rel="noreferrer">
                      <RollText>{link.label}</RollText>
                      <ArrowUpRight aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <p ref={wordRef} className="wordmark" aria-hidden="true">
          {Array.from(wordmark).map((letter, i) => (
            <span className="wordmark-mask" key={i}>
              <motion.span
                className="wordmark-letter"
                initial={{ y: '102%' }}
                animate={wordInView ? { y: '0%' } : { y: '102%' }}
                transition={{ duration: 1.2, ease: ease.out, delay: i * 0.04 }}
              >
                {letter === ' ' ? '\u00a0' : letter}
              </motion.span>
            </span>
          ))}
        </p>

        <div className="contact-bar">
          <span>
            © {year} {site.name}
          </span>
          <span className="contact-bar-time">
            {site.location.city} · <LocalTime />
          </span>
          <a href="#top" className="back-top" data-cursor="Top">
            <RollText>Back to top</RollText>
            <ArrowUp aria-hidden="true" />
          </a>
        </div>
      </div>
    </footer>
  )
}
