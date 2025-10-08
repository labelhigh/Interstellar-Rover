import React from 'react';
import { CelestialBodyData } from '../types';
import { PlanetIcon } from './icons';
import { CELESTIAL_DETAILS } from '../data/celestialDetails';

interface LeftPanelProps {
  isOpen: boolean;
  onToggle: () => void;
  onSelectBody: (name: string) => void;
  bodies: CelestialBodyData[];
  selectedBodyName: string | null;
}

const LeftPanel: React.FC<LeftPanelProps> = ({ isOpen, onToggle, onSelectBody, bodies, selectedBodyName }) => {
  return (
    <>
      <button
        onClick={onToggle}
        className="absolute top-4 left-4 z-20 p-2 bg-black/50 backdrop-blur-sm rounded-full text-white hover:bg-white/20 transition-colors"
        aria-label="打開天體資訊面板"
        aria-expanded={isOpen}
      >
        <PlanetIcon className="w-6 h-6" />
      </button>
      <aside
        className={`absolute top-0 left-0 h-full w-80 max-w-[80vw] bg-black/70 backdrop-blur-md z-10 transition-transform duration-300 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-4 pt-20 h-full overflow-y-auto">
          <h2 className="text-2xl font-bold mb-6 text-cyan-300">天體資訊</h2>
          <ul className="space-y-2">
            {bodies.map((body) => {
              const summary = CELESTIAL_DETAILS[body.name]?.introduction.split('。')[0] + '。';
              const isSelected = selectedBodyName === body.name;
              return (
                <li key={body.name}>
                  <button
                    onClick={() => onSelectBody(body.name)}
                    className={`w-full text-left p-3 rounded-lg transition-colors duration-200 ${
                      isSelected
                        ? 'bg-cyan-500/30 ring-2 ring-cyan-400'
                        : 'hover:bg-white/10'
                    }`}
                  >
                    <h3 className="font-semibold text-lg text-white">{body.name}</h3>
                    <p className="text-sm text-gray-300 mt-1">{summary}</p>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </aside>
    </>
  );
};

export default LeftPanel;
