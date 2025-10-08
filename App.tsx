
import React, { useState, useCallback } from 'react';
import SolarSystem from './components/SolarSystem';
import LeftPanel from './components/LeftPanel';
import RightPanel from './components/RightPanel';
import { SOLAR_SYSTEM_DATA } from './constants';
import { CELESTIAL_DETAILS } from './data/celestialDetails';
import { Viewpoint } from './types';

function App() {
  const [selectedBodyName, setSelectedBodyName] = useState<string | null>(null);
  const [isLeftPanelOpen, setIsLeftPanelOpen] = useState(false);
  const [activeViewpoint, setActiveViewpoint] = useState<Viewpoint | null>(null);

  const handleSelectBody = useCallback((name: string) => {
    if (name !== selectedBodyName) {
      setSelectedBodyName(name);
    }
    // Always reset viewpoint when a body is selected from the left panel
    setActiveViewpoint(null);
  }, [selectedBodyName]);

  const handleCloseRightPanel = useCallback(() => {
    setSelectedBodyName(null);
    setActiveViewpoint(null);
  }, []);
  
  const handleSelectViewpoint = useCallback((viewpoint: Viewpoint) => {
    setActiveViewpoint(viewpoint);
  }, []);

  const handleManualCameraMove = useCallback(() => {
    if (activeViewpoint) {
      setActiveViewpoint(null);
    }
  }, [activeViewpoint]);

  const toggleLeftPanel = useCallback(() => {
    setIsLeftPanelOpen(prev => !prev);
  }, []);

  const selectedBodyDetails = selectedBodyName ? CELESTIAL_DETAILS[selectedBodyName] : null;

  return (
    <main className="relative w-screen h-screen bg-black text-white overflow-hidden font-sans">
      <SolarSystem
        targetBodyName={selectedBodyName}
        viewpoint={activeViewpoint}
        onManualCameraMove={handleManualCameraMove}
      />
      <LeftPanel
        isOpen={isLeftPanelOpen}
        onToggle={toggleLeftPanel}
        onSelectBody={handleSelectBody}
        bodies={SOLAR_SYSTEM_DATA}
        selectedBodyName={selectedBodyName}
      />
      <RightPanel
        isOpen={!!selectedBodyName}
        onClose={handleCloseRightPanel}
        bodyName={selectedBodyName}
        bodyDetails={selectedBodyDetails}
        onSelectViewpoint={handleSelectViewpoint}
        activeViewpointId={activeViewpoint?.id ?? null}
      />
    </main>
  );
}

export default App;
