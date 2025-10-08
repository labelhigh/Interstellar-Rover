
import React from 'react';
import { CelestialBodyDetails, Viewpoint } from '../types';
import { CloseIcon, CameraIcon } from './icons';

interface RightPanelProps {
  isOpen: boolean;
  onClose: () => void;
  bodyName: string | null;
  bodyDetails: CelestialBodyDetails | null;
  onSelectViewpoint: (viewpoint: Viewpoint) => void;
  activeViewpointId: string | null;
}

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="mb-8">
    <h3 className="text-2xl font-bold text-cyan-300 border-b-2 border-cyan-300/30 pb-2 mb-4">{title}</h3>
    {children}
  </div>
);

const RightPanel: React.FC<RightPanelProps> = ({ isOpen, onClose, bodyName, bodyDetails, onSelectViewpoint, activeViewpointId }) => {
  if (!bodyDetails) return null;

  return (
    <aside
      className={`absolute top-0 right-0 h-full w-[450px] max-w-[90vw] bg-black/70 backdrop-blur-md z-10 transition-transform duration-300 ease-in-out ${
        isOpen ? 'translate-x-0' : 'translate-x-full'
      }`}
      aria-hidden={!isOpen}
    >
      <div className="p-6 pt-8 h-full overflow-y-auto text-gray-200 leading-relaxed">
        <div className="flex justify-between items-start mb-6">
          <h2 className="text-4xl font-extrabold text-white">{bodyName}</h2>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-white/20 transition-colors"
            aria-label="關閉面板"
          >
            <CloseIcon className="w-6 h-6" />
          </button>
        </div>
        
        <Section title="簡介">
          <p>{bodyDetails.introduction}</p>
        </Section>
        
        {bodyDetails.viewpoints && bodyDetails.viewpoints.length > 0 && (
          <Section title="觀測視角">
            <div className="grid grid-cols-2 gap-2">
              {bodyDetails.viewpoints.map(vp => {
                const isActive = activeViewpointId === vp.id;
                return (
                  <button
                    key={vp.id}
                    onClick={() => onSelectViewpoint(vp)}
                    className={`flex items-center justify-center space-x-2 p-2 rounded-lg transition-colors duration-200 text-sm ${
                      isActive
                        ? 'bg-cyan-500/30 ring-2 ring-cyan-400 text-white'
                        : 'bg-white/10 hover:bg-white/20 text-gray-300'
                    }`}
                  >
                    <CameraIcon className="w-4 h-4" />
                    <span>{vp.label}</span>
                  </button>
                )
              })}
            </div>
          </Section>
        )}

        <Section title="神話與文化">
          <p>{bodyDetails.mythology}</p>
        </Section>

        <Section title="詳細資料">
            <ul className="space-y-2">
                {bodyDetails.detailedData.map(item => (
                    <li key={item.label} className="flex justify-between border-b border-gray-700 py-1">
                        <span className="font-semibold text-gray-300">{item.label}</span>
                        <span className="text-right">{item.value}</span>
                    </li>
                ))}
            </ul>
        </Section>

        <Section title="表面與環境">
          <p>{bodyDetails.surface}</p>
        </Section>

        <Section title="衛星系統與奇觀">
          <p>{bodyDetails.satellites}</p>
        </Section>

        <Section title="人類探索史">
          <p>{bodyDetails.exploration}</p>
        </Section>

        <Section title="趣味知識">
          <ul className="list-disc list-inside space-y-2">
            {bodyDetails.funFacts.map((fact, index) => (
              <li key={index}>{fact}</li>
            ))}
          </ul>
        </Section>

        <Section title="未來展望">
          <p>{bodyDetails.future}</p>
        </Section>
      </div>
    </aside>
  );
};

export default RightPanel;
