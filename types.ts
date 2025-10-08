
export interface Viewpoint {
  id: string;
  label: string;
  // Position relative to the celestial body's center
  cameraPosition: { x: number; y: number; z: number };
  // Look-at point relative to the celestial body's center, defaults to {0,0,0}
  lookAt?: { x: number; y: number; z: number };
}

export interface CelestialBodyData {
  name: string;
  radius: number;
  color: number;
  orbitalRadius: number;
  orbitalPeriod: number;
  rotationPeriod: number;
}

export interface CelestialBodyDetails {
  introduction: string;
  mythology: string;
  detailedData: { label: string; value: string }[];
  surface: string;
  satellites: string;
  exploration: string;
  funFacts: string[];
  future: string;
  viewpoints?: Viewpoint[];
}

export type CelestialDetailsData = {
    [key: string]: CelestialBodyDetails;
}