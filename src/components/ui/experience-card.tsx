import type { ReactNode } from "react";

type ExperienceCardProps = {
  number: string;
  title: string;
  description: string;
  icon: ReactNode;
  theme: string;
};

export function ExperienceCard({
  number,
  title,
  description,
  icon,
  theme,
}: ExperienceCardProps) {
  return (
    <article className={`experience-card ${theme}`}>
      <div className="card-top">
        <span className="card-number">{number}</span>
        <span className="card-icon">{icon}</span>
      </div>
      <div className="card-content">
        <h3>{title}</h3>
        <p>{description}</p>
        <span className="card-status">Em desenvolvimento</span>
      </div>
    </article>
  );
}