
import { CelestialBodyData } from './types';

export const SOLAR_SYSTEM_DATA: CelestialBodyData[] = [
  { name: 'Sun', radius: 12, color: 0xffcc33, orbitalRadius: 0, orbitalPeriod: 0, rotationPeriod: 25 },
  { name: 'Mercury', radius: 1, color: 0x999999, orbitalRadius: 25, orbitalPeriod: 88, rotationPeriod: 59 },
  { name: 'Venus', radius: 1.8, color: 0xcc9966, orbitalRadius: 40, orbitalPeriod: 225, rotationPeriod: -243 },
  { name: 'Earth', radius: 2, color: 0x3366cc, orbitalRadius: 60, orbitalPeriod: 365, rotationPeriod: 1 },
  { name: 'Mars', radius: 1.2, color: 0xff6633, orbitalRadius: 85, orbitalPeriod: 687, rotationPeriod: 1.03 },
  { name: 'Jupiter', radius: 6, color: 0xcc9933, orbitalRadius: 125, orbitalPeriod: 4333, rotationPeriod: 0.41 },
  { name: 'Saturn', radius: 5, color: 0xcccc99, orbitalRadius: 170, orbitalPeriod: 10759, rotationPeriod: 0.45 },
  { name: 'Uranus', radius: 3.5, color: 0x99ccff, orbitalRadius: 210, orbitalPeriod: 30687, rotationPeriod: -0.72 },
  { name: 'Neptune', radius: 3.2, color: 0x3366ff, orbitalRadius: 250, orbitalPeriod: 60190, rotationPeriod: 0.67 },
];
