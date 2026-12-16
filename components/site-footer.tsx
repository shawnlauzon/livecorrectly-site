import Link from "next/link";
import Wrap from "./wrap";
import styles from "./site-footer.module.css";
import { CONTACT_EMAIL } from "@/lib/site-url";

export default function SiteFooter() {
  return (
    <Wrap as="footer" className={styles.footer}>
      <a className={styles.footerLink} href={`mailto:${CONTACT_EMAIL}`}>
        {CONTACT_EMAIL}
      </a>
      <span className={styles.sep}>&middot;</span>
      <span>Austin, TX</span>
      <span className={styles.sep}>&middot;</span>
      <Link className={styles.footerLink} href="/newsletter">
        Newsletter
      </Link>
      <span className={styles.sep}>&middot;</span>
      <Link className={styles.footerLink} href="/privacy">
        Privacy
      </Link>
    </Wrap>
  );
}
