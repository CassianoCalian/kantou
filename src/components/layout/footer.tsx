import { Brand } from "@/components/brand/brand";

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <Brand />
        <p>A noite. A voz. O espetáculo.</p>
        <small>Desenvolvido por Cassiano Calian</small>
      </div>
    </footer>
  );
}