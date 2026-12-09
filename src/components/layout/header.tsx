import { Brand } from "@/components/brand/brand";

export function Header() {
  return (
    <header className="header">
      <div className="header-inner">
        <Brand />
        <nav className="navigation" aria-label="Menu principal">
          <a href="#inicio">Início</a>
          <a href="#experiencias">Experiências</a>
          <a href="#como-funciona">Como funciona</a>
        </nav>
        <a href="#experiencias" className="button button-outline header-action">
          Explore
          <span aria-hidden="true">↗</span>
        </a>
      </div>
    </header>
  );
}