/**
 * SURAKSHA Campus Evacuation Routing Engine
 * Real Topological Pathway Graph & A* Pathfinding for School Satellite Cadastre
 */

import { CampusMarker, BlockedZone } from '../types';

export interface PathwayNode {
  id: string;
  x: number; // percentage (0 - 100)
  y: number; // percentage (0 - 100)
  name: string;
  zone: string;
}

export interface PathwayEdge {
  id: string;
  from: string;
  to: string;
  name: string;
  surface: 'Paved Walkway' | 'Covered Colonnade' | 'Athletic Track' | 'Asphalt Perimeter' | 'Open Lawn';
  isMajorArtery?: boolean;
}

// True physical pedestrian pathways on the school campus satellite cadastre
export const CAMPUS_WAYPOINT_NODES: PathwayNode[] = [
  // Academic Zone (North-Center)
  { id: 'node-acad-main', x: 48.0, y: 26.0, name: 'Main Academic Quadrangle Foyer', zone: 'Academic Block' },
  { id: 'node-acad-north', x: 51.5, y: 16.0, name: 'North Academic Courtyard', zone: 'Academic Block' },
  { id: 'node-gate3-plaza', x: 51.5, y: 12.0, name: 'Gate 3 North Egress Staging', zone: 'Perimeter North' },
  { id: 'node-science-junc', x: 28.0, y: 24.0, name: 'Science Block B Walkway Junction', zone: 'Science Wing' },
  { id: 'node-arts-junc', x: 68.0, y: 22.0, name: 'Arts & Languages Wing Arcade', zone: 'Arts Wing' },

  // Central Athletic Oval Zone (Primary Muster Ground)
  { id: 'node-oval-north', x: 50.0, y: 36.0, name: 'Athletic Oval North Bleachers Entrance', zone: 'Assembly Alpha' },
  { id: 'node-oval-center', x: 50.0, y: 47.0, name: 'Assembly Alpha Main Field Hub', zone: 'Assembly Alpha' },
  { id: 'node-oval-south', x: 49.0, y: 58.0, name: 'Athletic Oval South Bleachers Gate', zone: 'Assembly Alpha' },
  { id: 'node-oval-east', x: 66.0, y: 46.0, name: 'Oval East Track Concourse', zone: 'Assembly Alpha' },
  { id: 'node-oval-west', x: 34.0, y: 47.0, name: 'Oval West Track Concourse', zone: 'Assembly Alpha' },

  // East Sports & Hostels Zone
  { id: 'node-east-courts', x: 75.0, y: 25.0, name: 'Assembly Beta Tennis & Basketball Pavilion', zone: 'Assembly Beta' },
  { id: 'node-east-sports-spine', x: 77.0, y: 36.0, name: 'East Sports Corridor Spine', zone: 'Sports Complex' },
  { id: 'node-east-treeline', x: 82.0, y: 44.0, name: 'East Treeline Residential Pathway', zone: 'Hostel Sector' },
  { id: 'node-gate2-plaza', x: 86.5, y: 52.0, name: 'Gate 2 East Staging Concourse', zone: 'Perimeter East' },

  // West Auditorium & Arts Zone
  { id: 'node-west-auditorium', x: 18.0, y: 42.0, name: 'Dome Auditorium Promenade', zone: 'Auditorium' },
  { id: 'node-gate4-plaza', x: 11.0, y: 45.0, name: 'Gate 4 West Approach Walkway', zone: 'Perimeter West' },
  { id: 'node-west-plaza', x: 21.0, y: 56.0, name: 'Assembly Gamma Dome Plaza Arena', zone: 'Assembly Gamma' },

  // South Arterial & Main Entrance (South Ring Highway)
  { id: 'node-south-central-quad', x: 49.0, y: 68.0, name: 'South Central Promenade Crossway', zone: 'Central Axis' },
  { id: 'node-south-boulevard', x: 48.5, y: 76.0, name: 'South Boulevard Main Avenue', zone: 'South Avenue' },
  { id: 'node-gate1-plaza', x: 48.5, y: 80.5, name: 'Gate 1 South Main Boulevard Staging', zone: 'Perimeter South' },
  { id: 'node-sw-library-link', x: 28.0, y: 66.0, name: 'South-West Library Walkway', zone: 'Library' },
  { id: 'node-se-canteen-link', x: 70.0, y: 66.0, name: 'South-East Student Canteen Walkway', zone: 'Dining Sector' },

  // Secondary Campus Perimeter Walkways (from tt.png satellite cadastre)
  { id: 'node-k-gate-e', x: 12.5, y: 7.5, name: 'Gate E (Chittoor Cuddalore Highway)', zone: 'Highway Perimeter' },
  { id: 'node-k-entry-road', x: 22.0, y: 11.0, name: 'North Entry Boulevard', zone: 'North Perimeter' },
  { id: 'node-k-north-mid', x: 40.0, y: 14.0, name: 'North Main Block Crossway', zone: 'Academic North' },
  { id: 'node-k-north-sports', x: 58.0, y: 18.0, name: 'Sports Field North Gate Link', zone: 'Sports Corridor' },
  { id: 'node-k-field-nw', x: 67.5, y: 20.0, name: 'Field A North-West Corner', zone: 'Assembly Field A' },
  { id: 'node-k-field-ne', x: 80.0, y: 22.0, name: 'Field A North-East Boundary', zone: 'Assembly Field A' },
  { id: 'node-k-assembly-A', x: 68.0, y: 36.0, name: 'Assembly Ground A (Main Athletic Field)', zone: 'Assembly Field A' },
  { id: 'node-k-field-sw', x: 57.5, y: 52.0, name: 'Field A South-West Junction (Turn Point)', zone: 'Sports Corridor' },
  { id: 'node-k-field-mid-s', x: 68.0, y: 54.0, name: 'Field A South Perimeter Ingress', zone: 'Assembly Field A' },
  { id: 'node-k-field-se', x: 76.0, y: 56.0, name: 'Field A South-East Corner', zone: 'Assembly Field A' },
  { id: 'node-k-highway-admin', x: 19.0, y: 30.0, name: 'Highway Inner Driveway', zone: 'Administrative' },
  { id: 'node-k-admin-sw', x: 16.0, y: 46.0, name: 'Administrative West Arcade', zone: 'Administrative' },
  { id: 'node-k-admin-block', x: 9.0, y: 53.0, name: 'Administrative Block Promenade', zone: 'Administrative' },
  { id: 'node-k-quad-west', x: 38.0, y: 33.0, name: 'Central Quadrangle West Connector', zone: 'Central Quad' },
  { id: 'node-k-central-cross', x: 38.0, y: 49.0, name: 'Central Campus Arterial Avenue Cross', zone: 'Central Quad' },
  { id: 'node-k-duraimurugan', x: 42.0, y: 25.0, name: 'Vocational College Foyer', zone: 'Education Wing' },
  { id: 'node-k-main-block', x: 28.0, y: 23.0, name: 'Main Campus Block Foyer', zone: 'Main Block' },
  { id: 'node-k-mess-approach', x: 56.5, y: 68.0, name: 'Dining & Hostel North Road', zone: 'Hostels Sector' },
  { id: 'node-k-mess-redpin', x: 56.5, y: 79.5, name: 'Student Residential Hostel Block', zone: 'Hostels Sector' },
  { id: 'node-k-mess-hall', x: 38.0, y: 68.0, name: 'Student Dining Complex', zone: 'Dining Sector' },
  { id: 'node-k-south-end', x: 56.5, y: 84.0, name: 'South Road Perimeter Terminal', zone: 'Hostels Sector' },
];

// Physical edges representing actual walkable pathways on campus
export const CAMPUS_PATHWAY_EDGES: PathwayEdge[] = [
  // North Spine to Gate 3
  { id: 'e-acad-north', from: 'node-acad-main', to: 'node-acad-north', name: 'North Academic Spine', surface: 'Paved Walkway', isMajorArtery: true },
  { id: 'e-north-gate3', from: 'node-acad-north', to: 'node-gate3-plaza', name: 'North Perimeter Gate 3 Path', surface: 'Paved Walkway', isMajorArtery: true },

  // North lateral wings
  { id: 'e-acad-science', from: 'node-acad-main', to: 'node-science-junc', name: 'Science Laboratory Colonnade', surface: 'Covered Colonnade' },
  { id: 'e-acad-arts', from: 'node-acad-main', to: 'node-arts-junc', name: 'Humanities & Arts Corridor', surface: 'Covered Colonnade' },

  // Academic to Central Oval
  { id: 'e-acad-oval-north', from: 'node-acad-main', to: 'node-oval-north', name: 'Academic to Central Oval Promenade', surface: 'Paved Walkway', isMajorArtery: true },
  { id: 'e-oval-n-center', from: 'node-oval-north', to: 'node-oval-center', name: 'Assembly Alpha Field Gateway', surface: 'Athletic Track', isMajorArtery: true },
  { id: 'e-oval-c-south', from: 'node-oval-center', to: 'node-oval-south', name: 'Oval Central Spine to South', surface: 'Athletic Track', isMajorArtery: true },

  // Oval track laterals
  { id: 'e-oval-n-west', from: 'node-oval-north', to: 'node-oval-west', name: 'Oval West Outer Track', surface: 'Athletic Track' },
  { id: 'e-oval-n-east', from: 'node-oval-north', to: 'node-oval-east', name: 'Oval East Outer Track', surface: 'Athletic Track' },
  { id: 'e-oval-w-south', from: 'node-oval-west', to: 'node-oval-south', name: 'Oval West South Link', surface: 'Athletic Track' },
  { id: 'e-oval-e-south', from: 'node-oval-east', to: 'node-oval-south', name: 'Oval East South Link', surface: 'Athletic Track' },
  { id: 'e-oval-c-west', from: 'node-oval-center', to: 'node-oval-west', name: 'Assembly Alpha West Connector', surface: 'Open Lawn' },
  { id: 'e-oval-c-east', from: 'node-oval-center', to: 'node-oval-east', name: 'Assembly Alpha East Connector', surface: 'Open Lawn' },

  // East Side routes (Sports & Gate 2)
  { id: 'e-arts-courts', from: 'node-arts-junc', to: 'node-east-courts', name: 'Arts to Tennis Courts Walkway', surface: 'Paved Walkway' },
  { id: 'e-courts-spine', from: 'node-east-courts', to: 'node-east-sports-spine', name: 'Assembly Beta Courts Way', surface: 'Paved Walkway' },
  { id: 'e-oval-e-spine', from: 'node-oval-east', to: 'node-east-sports-spine', name: 'East Sports Link Promenade', surface: 'Paved Walkway', isMajorArtery: true },
  { id: 'e-spine-treeline', from: 'node-east-sports-spine', to: 'node-east-treeline', name: 'East Treeline Pedestrian Road', surface: 'Asphalt Perimeter' },
  { id: 'e-treeline-gate2', from: 'node-east-treeline', to: 'node-gate2-plaza', name: 'East Gate 2 Approach Road', surface: 'Asphalt Perimeter', isMajorArtery: true },

  // West Side routes (Auditorium & Gate 4)
  { id: 'e-science-aud', from: 'node-science-junc', to: 'node-west-auditorium', name: 'Science to Auditorium Arcade', surface: 'Covered Colonnade' },
  { id: 'e-aud-gate4', from: 'node-west-auditorium', to: 'node-gate4-plaza', name: 'Gate 4 West Egress Alley', surface: 'Paved Walkway', isMajorArtery: true },
  { id: 'e-aud-westplaza', from: 'node-west-auditorium', to: 'node-west-plaza', name: 'Auditorium to Gamma Plaza Ramp', surface: 'Paved Walkway' },
  { id: 'e-oval-w-plaza', from: 'node-oval-west', to: 'node-west-plaza', name: 'West Oval to Gamma Plaza Link', surface: 'Paved Walkway' },

  // South Side routes (South Boulevard & Gate 1)
  { id: 'e-oval-s-quad', from: 'node-oval-south', to: 'node-south-central-quad', name: 'Central Quad South Avenue', surface: 'Paved Walkway', isMajorArtery: true },
  { id: 'e-quad-blvd', from: 'node-south-central-quad', to: 'node-south-boulevard', name: 'Main South Boulevard Spine', surface: 'Asphalt Perimeter', isMajorArtery: true },
  { id: 'e-blvd-gate1', from: 'node-south-boulevard', to: 'node-gate1-plaza', name: 'Gate 1 South Portal Highway Staging', surface: 'Asphalt Perimeter', isMajorArtery: true },

  // Lateral ring connections in South
  { id: 'e-westplaza-sw', from: 'node-west-plaza', to: 'node-sw-library-link', name: 'West Plaza to Library Link', surface: 'Paved Walkway' },
  { id: 'e-sw-quad', from: 'node-sw-library-link', to: 'node-south-central-quad', name: 'Library to South Central Walkway', surface: 'Paved Walkway' },
  { id: 'e-sw-blvd', from: 'node-sw-library-link', to: 'node-south-boulevard', name: 'South-West Bypass to Main Gate 1', surface: 'Asphalt Perimeter' },

  { id: 'e-treeline-se', from: 'node-east-treeline', to: 'node-se-canteen-link', name: 'East Hostel to Canteen Walkway', surface: 'Paved Walkway' },
  { id: 'e-se-quad', from: 'node-se-canteen-link', to: 'node-south-central-quad', name: 'Canteen to South Central Walkway', surface: 'Paved Walkway' },
  { id: 'e-se-blvd', from: 'node-se-canteen-link', to: 'node-south-boulevard', name: 'South-East Bypass to Main Gate 1', surface: 'Asphalt Perimeter' },

  // Secondary Arterial Walkways (Exact blue paths from tt.png image 2)
  { id: 'e-k-gate-entry', from: 'node-k-gate-e', to: 'node-k-entry-road', name: 'Gate E North Perimeter Highway', surface: 'Asphalt Perimeter', isMajorArtery: true },
  { id: 'e-k-entry-northmid', from: 'node-k-entry-road', to: 'node-k-north-mid', name: 'North Campus Promenade', surface: 'Paved Walkway', isMajorArtery: true },
  { id: 'e-k-northmid-sports', from: 'node-k-north-mid', to: 'node-k-north-sports', name: 'North Sports Corridor Link', surface: 'Paved Walkway', isMajorArtery: true },
  { id: 'e-k-sports-fieldnw', from: 'node-k-north-sports', to: 'node-k-field-nw', name: 'Field A North Access Way', surface: 'Paved Walkway' },
  { id: 'e-k-fieldnw-fieldne', from: 'node-k-field-nw', to: 'node-k-field-ne', name: 'Field A North Perimeter', surface: 'Athletic Track' },
  { id: 'e-k-fieldne-fieldse', from: 'node-k-field-ne', to: 'node-k-field-se', name: 'Field A East Boundary Walkway', surface: 'Athletic Track' },
  { id: 'e-k-sports-fieldsw', from: 'node-k-north-sports', to: 'node-k-field-sw', name: 'Central Sports Avenue', surface: 'Paved Walkway', isMajorArtery: true },
  { id: 'e-k-fieldsw-centerA', from: 'node-k-field-sw', to: 'node-k-assembly-A', name: 'Assembly Ground A West Ingress', surface: 'Open Lawn', isMajorArtery: true },
  { id: 'e-k-fieldnw-centerA', from: 'node-k-field-nw', to: 'node-k-assembly-A', name: 'Assembly Ground A North Ingress', surface: 'Open Lawn' },
  { id: 'e-k-fieldsw-mids', from: 'node-k-field-sw', to: 'node-k-field-mid-s', name: 'Field A South Concourse', surface: 'Athletic Track', isMajorArtery: true },
  { id: 'e-k-fieldmids-se', from: 'node-k-field-mid-s', to: 'node-k-field-se', name: 'Field A South Perimeter', surface: 'Athletic Track' },
  { id: 'e-k-fieldmids-centerA', from: 'node-k-field-mid-s', to: 'node-k-assembly-A', name: 'Assembly Ground A South Ingress', surface: 'Open Lawn' },
  { id: 'e-k-fieldsw-messapp', from: 'node-k-field-sw', to: 'node-k-mess-approach', name: 'Mess & Hostels Avenue (Turn South)', surface: 'Asphalt Perimeter', isMajorArtery: true },
  { id: 'e-k-messapp-redpin', from: 'node-k-mess-approach', to: 'node-k-mess-redpin', name: 'Hostels & Mess Access Road (Destination)', surface: 'Asphalt Perimeter', isMajorArtery: true },
  { id: 'e-k-messredpin-end', from: 'node-k-mess-redpin', to: 'node-k-south-end', name: 'South Road Terminal Access', surface: 'Asphalt Perimeter' },
  { id: 'e-k-messapp-hall', from: 'node-k-mess-approach', to: 'node-k-mess-hall', name: 'Dining Hall Walkway', surface: 'Paved Walkway' },
  { id: 'e-k-messhall-central', from: 'node-k-mess-hall', to: 'node-k-central-cross', name: 'Dining to Central Quad Link', surface: 'Paved Walkway' },
  { id: 'e-k-fieldsw-central', from: 'node-k-field-sw', to: 'node-k-central-cross', name: 'Central Campus Arterial Avenue (Screenshot 1 Corridor)', surface: 'Paved Walkway', isMajorArtery: true },
  { id: 'e-k-central-northmid', from: 'node-k-central-cross', to: 'node-k-north-mid', name: 'Academic Block Walkway', surface: 'Paved Walkway' },
  { id: 'e-k-central-admin', from: 'node-k-central-cross', to: 'node-k-admin-block', name: 'Administrative Quadrangle Avenue', surface: 'Paved Walkway', isMajorArtery: true },
  { id: 'e-k-admin-sw', from: 'node-k-admin-block', to: 'node-k-admin-sw', name: 'Administrative West Arcade', surface: 'Paved Walkway' },
  { id: 'e-k-adminsw-hwylink', from: 'node-k-admin-sw', to: 'node-k-highway-admin', name: 'Administrative Driveway', surface: 'Paved Walkway' },
  { id: 'e-k-hwylink-gatee', from: 'node-k-highway-admin', to: 'node-k-gate-e', name: 'West Highway Internal Link', surface: 'Asphalt Perimeter' },
  { id: 'e-k-entry-hwylink', from: 'node-k-entry-road', to: 'node-k-highway-admin', name: 'West Link Road', surface: 'Asphalt Perimeter' },
  { id: 'e-k-hwylink-quadwest', from: 'node-k-highway-admin', to: 'node-k-quad-west', name: 'West Quadrangle Connector', surface: 'Paved Walkway' },
  { id: 'e-k-quadwest-northmid', from: 'node-k-quad-west', to: 'node-k-north-mid', name: 'North Quad Link', surface: 'Paved Walkway' },
  { id: 'e-k-quadwest-central', from: 'node-k-quad-west', to: 'node-k-central-cross', name: 'Central Quad West Walkway', surface: 'Paved Walkway' },
  { id: 'e-k-duraimurugan-link', from: 'node-k-duraimurugan', to: 'node-k-central-cross', name: 'Education Wing Walkway', surface: 'Paved Walkway' },
  { id: 'e-k-mainblock-link', from: 'node-k-main-block', to: 'node-k-entry-road', name: 'Engineering Main Foyer Ramp', surface: 'Paved Walkway' },
];

export interface EvacuationRoutePoint {
  x: number;
  y: number;
  name?: string;
}

export interface EvacuationRouteSegment {
  from: { x: number; y: number; name: string };
  to: { x: number; y: number; name: string };
  pathwayName: string;
  surface: string;
  distanceMeters: number;
}

export interface EvacuationRoute {
  id: string;
  type: 'RECOMMENDED' | 'ALTERNATIVE';
  label: string;
  destinationId: string;
  destinationName: string;
  destinationType: 'EXIT_GATE' | 'ASSEMBLY_POINT';
  totalDistanceMeters: number;
  estimatedSeconds: number;
  points: EvacuationRoutePoint[];
  segments: EvacuationRouteSegment[];
  isBlocked: boolean;
  blockedReason?: string;
  hazardAvoidedCount: number;
  pathDescription: string;
}

export interface RouteFinderResult {
  recommendedRoute: EvacuationRoute | null;
  alternativeRoutes: EvacuationRoute[];
  status: 'OPTIMAL' | 'ALTERNATIVE_ONLY' | 'ALL_BLOCKED';
  warningMessage?: string;
  avoidedHazards: string[];
  safeDestinations: CampusMarker[];
}

// Distance conversion factor calibrated to campus satellite cadastre (matches Screenshot 1: ~650m / 9 min)
const METERS_PER_PERCENT = 12.5;
const AVERAGE_EVACUATION_SPEED_MPS = 1.2; // 1.2 m/s (~72 m/min pedestrian walking speed)

/**
 * Calculates Euclidean distance between two points in meters
 */
export function calculateGroundDistance(p1: { x: number; y: number }, p2: { x: number; y: number }): number {
  const dx = (p1.x - p2.x) * 1.15; // Aspect ratio compensation
  const dy = p1.y - p2.y;
  const distPct = Math.sqrt(dx * dx + dy * dy);
  return Math.round(distPct * METERS_PER_PERCENT);
}

/**
 * Check if a point is within a circular hazard zone
 */
export function isPointInBlockedZone(p: { x: number; y: number }, zone: BlockedZone, buffer = 1.0): boolean {
  const dx = p.x - zone.x;
  const dy = p.y - zone.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  return dist <= zone.radius + buffer;
}

/**
 * Check if a line segment between p1 and p2 intersects with a blocked zone
 */
export function isSegmentBlocked(
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  zone: BlockedZone,
  buffer = 1.0
): boolean {
  const effectiveRadius = zone.radius + buffer;

  // Check end points
  if (isPointInBlockedZone(p1, zone, buffer) || isPointInBlockedZone(p2, zone, buffer)) {
    return true;
  }

  // Distance from circle center (zone.x, zone.y) to segment p1-p2
  const px = p2.x - p1.x;
  const py = p2.y - p1.y;
  const segLenSq = px * px + py * py;

  if (segLenSq === 0) {
    return isPointInBlockedZone(p1, zone, buffer);
  }

  const u = ((zone.x - p1.x) * px + (zone.y - p1.y) * py) / segLenSq;
  const clampedU = Math.max(0, Math.min(1, u));

  const nearestX = p1.x + clampedU * px;
  const nearestY = p1.y + clampedU * py;

  const dx = nearestX - zone.x;
  const dy = nearestY - zone.y;
  const distSq = dx * dx + dy * dy;

  return distSq <= effectiveRadius * effectiveRadius;
}

/**
 * Find the nearest accessible pathway nodes to a given coordinate
 */
function getNearestAccessibleNodes(
  point: { x: number; y: number },
  nodes: PathwayNode[],
  blockedZones: BlockedZone[],
  maxCount = 4
): PathwayNode[] {
  // Filter out nodes directly inside hazard zones
  const validNodes = nodes.filter((node) => {
    return !blockedZones.some((zone) => isPointInBlockedZone(node, zone));
  });

  if (validNodes.length === 0) return [];

  // Sort by ground distance and check segment accessibility
  const sorted = validNodes
    .map((node) => ({
      node,
      dist: calculateGroundDistance(point, node),
      isBlocked: blockedZones.some((zone) => isSegmentBlocked(point, node, zone, 0.5)),
    }))
    .sort((a, b) => a.dist - b.dist);

  const unblockedOnly = sorted.filter((item) => !item.isBlocked);
  const candidates = unblockedOnly.length > 0 ? unblockedOnly : sorted;

  return candidates.slice(0, maxCount).map((item) => item.node);
}

interface AdjacencyEdge {
  targetNodeId: string;
  edge: PathwayEdge;
  weight: number;
}

/**
 * Build graph adjacency list excluding edges that intersect blocked zones
 */
function buildGraph(
  nodes: PathwayNode[],
  edges: PathwayEdge[],
  blockedZones: BlockedZone[],
  excludedEdgeIds: Set<string> = new Set()
): {
  adj: Map<string, AdjacencyEdge[]>;
  avoidedHazards: Set<string>;
} {
  const adj = new Map<string, AdjacencyEdge[]>();
  nodes.forEach((n) => adj.set(n.id, []));

  const avoidedHazards = new Set<string>();
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  for (const edge of edges) {
    if (excludedEdgeIds.has(edge.id)) continue;

    const fromNode = nodeMap.get(edge.from);
    const toNode = nodeMap.get(edge.to);
    if (!fromNode || !toNode) continue;

    let isBlocked = false;
    for (const zone of blockedZones) {
      if (isSegmentBlocked(fromNode, toNode, zone, 0.5)) {
        isBlocked = true;
        avoidedHazards.add(zone.name);
        break;
      }
    }

    if (!isBlocked) {
      const dist = calculateGroundDistance(fromNode, toNode);
      adj.get(edge.from)?.push({ targetNodeId: edge.to, edge, weight: dist });
      adj.get(edge.to)?.push({ targetNodeId: edge.from, edge, weight: dist });
    }
  }

  return { adj, avoidedHazards };
}

/**
 * Dijkstra shortest path algorithm
 */
function dijkstra(
  startNodeId: string,
  endNodeId: string,
  adj: Map<string, AdjacencyEdge[]>
): { pathNodeIds: string[]; totalWeight: number; usedEdges: PathwayEdge[] } | null {
  const dist = new Map<string, number>();
  const prev = new Map<string, { nodeId: string; edge: PathwayEdge }>();
  const unvisited = new Set<string>();

  for (const nodeId of adj.keys()) {
    dist.set(nodeId, Infinity);
    unvisited.add(nodeId);
  }

  dist.set(startNodeId, 0);

  while (unvisited.size > 0) {
    // Find node with minimum distance
    let current: string | null = null;
    let minDist = Infinity;

    for (const nodeId of unvisited) {
      const d = dist.get(nodeId) ?? Infinity;
      if (d < minDist) {
        minDist = d;
        current = nodeId;
      }
    }

    if (!current || minDist === Infinity) break;
    if (current === endNodeId) break;

    unvisited.delete(current);

    const neighbors = adj.get(current) || [];
    for (const neighbor of neighbors) {
      if (!unvisited.has(neighbor.targetNodeId)) continue;

      const alt = minDist + neighbor.weight;
      if (alt < (dist.get(neighbor.targetNodeId) ?? Infinity)) {
        dist.set(neighbor.targetNodeId, alt);
        prev.set(neighbor.targetNodeId, { nodeId: current, edge: neighbor.edge });
      }
    }
  }

  if ((dist.get(endNodeId) ?? Infinity) === Infinity) {
    return null; // No path found
  }

  // Reconstruct path
  const pathNodeIds: string[] = [];
  const usedEdges: PathwayEdge[] = [];
  let curr = endNodeId;

  while (curr !== startNodeId) {
    pathNodeIds.unshift(curr);
    const step = prev.get(curr);
    if (!step) break;
    usedEdges.unshift(step.edge);
    curr = step.nodeId;
  }
  pathNodeIds.unshift(startNodeId);

  return {
    pathNodeIds,
    totalWeight: dist.get(endNodeId) || 0,
    usedEdges,
  };
}

/**
 * Main Automatic Evacuation Route Finding Function
 * Computes primary recommended path and alternative paths avoiding blocked zones
 */
export function findEvacuationRoutes(
  origin: { x: number; y: number; name: string },
  destination: CampusMarker,
  allMarkers: CampusMarker[],
  blockedZones: BlockedZone[]
): RouteFinderResult {
  const nodeMap = new Map(CAMPUS_WAYPOINT_NODES.map((n) => [n.id, n]));

  // 1. Check if destination itself is trapped in a blocked zone
  const destBlocked = blockedZones.find((z) => isPointInBlockedZone(destination, z));
  if (destBlocked) {
    const safeAlternatives = allMarkers.filter(
      (m) => m.type === destination.type && m.id !== destination.id && !blockedZones.some((z) => isPointInBlockedZone(m, z))
    );

    return {
      recommendedRoute: null,
      alternativeRoutes: [],
      status: 'ALL_BLOCKED',
      warningMessage: `CRITICAL: ${destination.name} is inside an active hazard zone (${destBlocked.name} - ${destBlocked.reason}). Entry is strictly prohibited.`,
      avoidedHazards: [destBlocked.name],
      safeDestinations: safeAlternatives,
    };
  }

  // 2. Find nearest accessible gateway nodes to origin and destination
  const originNodes = getNearestAccessibleNodes(origin, CAMPUS_WAYPOINT_NODES, blockedZones, 3);
  const destNodes = getNearestAccessibleNodes(destination, CAMPUS_WAYPOINT_NODES, blockedZones, 3);

  if (originNodes.length === 0) {
    return {
      recommendedRoute: null,
      alternativeRoutes: [],
      status: 'ALL_BLOCKED',
      warningMessage: `Your current starting location (${origin.name}) is surrounded by active hazard zones. Please evacuate via immediate secondary fire exits!`,
      avoidedHazards: blockedZones.map((z) => z.name),
      safeDestinations: [],
    };
  }

  if (destNodes.length === 0) {
    const safeAlternatives = allMarkers.filter(
      (m) => m.type === destination.type && m.id !== destination.id && !blockedZones.some((z) => isPointInBlockedZone(m, z))
    );

    return {
      recommendedRoute: null,
      alternativeRoutes: [],
      status: 'ALL_BLOCKED',
      warningMessage: `All access walkways to ${destination.name} are obstructed by active hazard zones. Please choose an alternate destination.`,
      avoidedHazards: blockedZones.map((z) => z.name),
      safeDestinations: safeAlternatives,
    };
  }

  // 3. Build graph with all unblocked pathways
  const { adj, avoidedHazards } = buildGraph(CAMPUS_WAYPOINT_NODES, CAMPUS_PATHWAY_EDGES, blockedZones);

  // 4. Find primary shortest route
  let bestResult: {
    startNode: PathwayNode;
    endNode: PathwayNode;
    pathNodeIds: string[];
    totalDist: number;
    usedEdges: PathwayEdge[];
  } | null = null;

  for (const sNode of originNodes) {
    for (const eNode of destNodes) {
      const res = dijkstra(sNode.id, eNode.id, adj);
      if (res) {
        const leadIn = calculateGroundDistance(origin, sNode);
        const leadOut = calculateGroundDistance(eNode, destination);
        const total = leadIn + res.totalWeight + leadOut;

        if (!bestResult || total < bestResult.totalDist) {
          bestResult = {
            startNode: sNode,
            endNode: eNode,
            pathNodeIds: res.pathNodeIds,
            totalDist: total,
            usedEdges: res.usedEdges,
          };
        }
      }
    }
  }

  if (!bestResult) {
    const safeAlternatives = allMarkers.filter(
      (m) => m.type === destination.type && m.id !== destination.id && !blockedZones.some((z) => isPointInBlockedZone(m, z))
    );

    return {
      recommendedRoute: null,
      alternativeRoutes: [],
      status: 'ALL_BLOCKED',
      warningMessage: `No clear walkway path available to ${destination.name} due to active hazard blockades. Evacuation pathway severed.`,
      avoidedHazards: Array.from(avoidedHazards),
      safeDestinations: safeAlternatives,
    };
  }

  // 5. Build recommended route object
  const buildRoute = (
    id: string,
    type: 'RECOMMENDED' | 'ALTERNATIVE',
    label: string,
    startNode: PathwayNode,
    endNode: PathwayNode,
    pathNodeIds: string[],
    usedEdges: PathwayEdge[]
  ): EvacuationRoute => {
    const points: EvacuationRoutePoint[] = [];
    points.push({ x: origin.x, y: origin.y, name: origin.name });

    for (const nId of pathNodeIds) {
      const n = nodeMap.get(nId);
      if (n) points.push({ x: n.x, y: n.y, name: n.name });
    }
    points.push({ x: destination.x, y: destination.y, name: destination.name });

    const segments: EvacuationRouteSegment[] = [];
    // Origin to first node
    segments.push({
      from: { x: origin.x, y: origin.y, name: origin.name },
      to: { x: startNode.x, y: startNode.y, name: startNode.name },
      pathwayName: `Egress from ${origin.name} to ${startNode.name}`,
      surface: 'Paved Walkway',
      distanceMeters: calculateGroundDistance(origin, startNode),
    });

    // Node to node edges
    for (let i = 0; i < pathNodeIds.length - 1; i++) {
      const fromN = nodeMap.get(pathNodeIds[i])!;
      const toN = nodeMap.get(pathNodeIds[i + 1])!;
      const edge = usedEdges[i] || { name: 'Campus Walkway', surface: 'Paved Walkway' as const };
      segments.push({
        from: { x: fromN.x, y: fromN.y, name: fromN.name },
        to: { x: toN.x, y: toN.y, name: toN.name },
        pathwayName: edge.name,
        surface: edge.surface,
        distanceMeters: calculateGroundDistance(fromN, toN),
      });
    }

    // Last node to destination
    segments.push({
      from: { x: endNode.x, y: endNode.y, name: endNode.name },
      to: { x: destination.x, y: destination.y, name: destination.name },
      pathwayName: `Direct approach to ${destination.name}`,
      surface: 'Paved Walkway',
      distanceMeters: calculateGroundDistance(endNode, destination),
    });

    const totalDist = segments.reduce((sum, s) => sum + s.distanceMeters, 0);
    const estimatedSeconds = Math.round(totalDist / AVERAGE_EVACUATION_SPEED_MPS);

    const pathDesc = segments
      .map((s, idx) => `${idx + 1}. ${s.pathwayName} (${s.distanceMeters}m)`)
      .join(' → ');

    return {
      id,
      type,
      label,
      destinationId: destination.id,
      destinationName: destination.name,
      destinationType: destination.type,
      totalDistanceMeters: totalDist,
      estimatedSeconds,
      points,
      segments,
      isBlocked: false,
      hazardAvoidedCount: avoidedHazards.size,
      pathDescription: pathDesc,
    };
  };

  const recommendedRoute = buildRoute(
    'route-rec',
    'RECOMMENDED',
    'Primary Recommended Safe Route',
    bestResult.startNode,
    bestResult.endNode,
    bestResult.pathNodeIds,
    bestResult.usedEdges
  );

  // 6. Find Alternative Route by excluding key edges from primary route (Yen's K-Shortest Path heuristic)
  const alternativeRoutes: EvacuationRoute[] = [];
  if (bestResult.usedEdges.length > 0) {
    // Exclude the most critical middle edge of the primary route
    const criticalEdge = bestResult.usedEdges[Math.floor(bestResult.usedEdges.length / 2)];
    const excluded = new Set<string>([criticalEdge.id]);

    const { adj: altAdj } = buildGraph(CAMPUS_WAYPOINT_NODES, CAMPUS_PATHWAY_EDGES, blockedZones, excluded);

    let altResult: {
      startNode: PathwayNode;
      endNode: PathwayNode;
      pathNodeIds: string[];
      totalDist: number;
      usedEdges: PathwayEdge[];
    } | null = null;

    for (const sNode of originNodes) {
      for (const eNode of destNodes) {
        const res = dijkstra(sNode.id, eNode.id, altAdj);
        if (res) {
          const leadIn = calculateGroundDistance(origin, sNode);
          const leadOut = calculateGroundDistance(eNode, destination);
          const total = leadIn + res.totalWeight + leadOut;

          // Ensure it's not identical in length or path
          if (total > recommendedRoute.totalDistanceMeters && (!altResult || total < altResult.totalDist)) {
            altResult = {
              startNode: sNode,
              endNode: eNode,
              pathNodeIds: res.pathNodeIds,
              totalDist: total,
              usedEdges: res.usedEdges,
            };
          }
        }
      }
    }

    if (altResult && altResult.totalDist <= recommendedRoute.totalDistanceMeters * 1.6) {
      const altRoute = buildRoute(
        'route-alt-1',
        'ALTERNATIVE',
        `Alternative Bypass (+${altResult.totalDist - recommendedRoute.totalDistanceMeters}m)`,
        altResult.startNode,
        altResult.endNode,
        altResult.pathNodeIds,
        altResult.usedEdges
      );
      alternativeRoutes.push(altRoute);
    }
  }

  return {
    recommendedRoute,
    alternativeRoutes,
    status: 'OPTIMAL',
    avoidedHazards: Array.from(avoidedHazards),
    safeDestinations: allMarkers.filter((m) => m.type === destination.type),
  };
}
