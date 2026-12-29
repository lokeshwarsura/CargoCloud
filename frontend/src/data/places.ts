export const PLACES = [
  { id: 'gsec45', name: 'Gurgaon Sector 45 Depot', lat: 28.4446, lng: 77.0684 },
  { id: 'cyber', name: 'Gurgaon Cyber City', lat: 28.495, lng: 77.0878 },
  { id: 'igi', name: 'IGI Airport Cargo Terminal', lat: 28.5562, lng: 77.1 },
  { id: 'dwarka', name: 'Dwarka Sector 10 Hub', lat: 28.5813, lng: 77.0573 },
  { id: 'cp', name: 'Connaught Place Hub', lat: 28.6315, lng: 77.2167 },
  { id: 'okhla', name: 'Okhla Industrial Area', lat: 28.5355, lng: 77.2732 },
  { id: 'noida62', name: 'Noida Sector 62 Office', lat: 28.628, lng: 77.3649 },
  { id: 'noida18', name: 'Noida Sector 18 Hub', lat: 28.5708, lng: 77.3261 },
  { id: 'fbd', name: 'Faridabad Warehouse 4', lat: 28.4089, lng: 77.3178 },
  { id: 'gzb', name: 'Ghaziabad Depot', lat: 28.6692, lng: 77.4538 },
  { id: 'rohini', name: 'Rohini Sector 3 Store', lat: 28.7041, lng: 77.1124 },
] as const;

export type PlaceId = (typeof PLACES)[number]['id'];
export const place = (id: string) => PLACES.find(p => p.id === id)!;
