import './Footer.css';
import { translate, localizedPath } from "../i18n/messages.js";

function Footer({ locale = "es" }) {
  return (
    <footer className="footer">
      <div className="footer-content">
        <p>© 2026 Café del <span className="aurora-text2">L</span> — PP1</p>
        <a href={localizedPath("/ubicacion", locale)} className="footer-link">{translate(locale, "whereToFindUs")}</a>
      </div>
    </footer>
  );
}

export default Footer;