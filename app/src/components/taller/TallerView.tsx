import { useState } from 'react';
import { Binary, Workflow, Sigma, BookOpen } from 'lucide-react';
import { Conversor } from './Conversor';
import { FlowBuilder } from './FlowBuilder';
import { EquationBuilder } from './EquationBuilder';
import { Guias } from './Guias';

/**
 * Taller de herramientas: espacio libre para experimentar.
 * No puntúa ni bloquea: aquí se viene a jugar con los conceptos.
 */
export function TallerView() {
  const [tab, setTab] = useState<'conversor' | 'flujo' | 'ecuaciones' | 'guias'>('conversor');

  const tabs = [
    { id: 'conversor' as const, label: 'Conversor numérico', Icon: Binary },
    { id: 'flujo' as const, label: 'Flujogramas', Icon: Workflow },
    { id: 'ecuaciones' as const, label: 'Ecuaciones', Icon: Sigma },
    { id: 'guias' as const, label: 'Guías visuales', Icon: BookOpen },
  ];

  return (
    <div className="taller">
      <header className="taller-head">
        <p className="kicker">▸ Taller de herramientas · zona libre</p>
        <h1 className="taller-title">EXPERIMENTA SIN MIEDO</h1>
        <p className="taller-sub">
          Aquí no hay examen: convierte números, construye algoritmos arrastrando bloques,
          arma ecuaciones y consulta las guías. Todo lo que rompas se repara solo.
        </p>
      </header>

      <nav className="taller-tabs" aria-label="Herramientas del taller">
        {tabs.map(({ id, label, Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`taller-tab${tab === id ? ' active' : ''}`}
            aria-current={tab === id ? 'page' : undefined}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <div className="taller-body">
        {tab === 'conversor' && <Conversor />}
        {tab === 'flujo' && <FlowBuilder />}
        {tab === 'ecuaciones' && <EquationBuilder />}
        {tab === 'guias' && <Guias />}
      </div>
    </div>
  );
}
