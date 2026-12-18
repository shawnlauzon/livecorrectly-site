import Image from "next/image";
import Link from "next/link";
import logo from "./site-logo.png";
import styles from "./site-logo.module.css";

/**
 * The site's logo: the mark, then "Live Correctly", linking home. Every
 * header uses this; nothing else draws the wordmark.
 */
export default function SiteLogo() {
  return (
    <Link className={styles.logo} href="/" data-site-logo>
      {/* Decorative: the link already says "Live Correctly" */}
      <Image className={styles.mark} src={logo} alt="" width={36} height={36} priority />
      <span>
        Live <em className={styles.accent}>Correctly</em>
      </span>
    </Link>
  );
}
