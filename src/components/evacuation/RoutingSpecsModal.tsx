/**
 * SURAKSHA Routing Engine & Map Data Specification Modal
 * Transparently explains the campus topological walkway graph and external routing requirements
 */

import React from 'react';
import {
  X,
  Compass,
  Route,
  Network,
  ShieldCheck,
  AlertTriangle,
  Layers,
  MapPin,
  CheckCircle2,
  ExternalLink,
  Cpu,
} from 'lucide-react';
import { CAMPUS_WAYPOINT_NODES, CAMPUS_PATHWAY_EDGES } from '../../utils/evacuationRouting';

interface RoutingSpecsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const RoutingSpecsModal: React.FC<RoutingSpecsModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/85 backdrop-blur-sm animate-in fade-in">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-3xl shadow-2xl flex flex-col max-h-[90dvh] overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-600/20 text-blue-400 border border-blue-500/30 flex items-center justify-center shrink-0">
              <Cpu className="w-5 h-5 text-blue-400" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-mono font-bold text-blue-400 uppercase tracking-wider">
                  Technical Architecture & Map Data
                </span>
                <span className="text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded">
                  Zero Fake Routes
                </span>
              </div>
              <h2 className="text-sm sm:text-base font-black text-white">
                SURAKSHA Automatic Evacuation Route Finding Engine
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            aria-label="Close routing specifications"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 sm:space-y-6 text-xs text-slate-300 flex-1">
          {/* Card 1: Campus Topological Pathway Graph */}
          <div className="p-4 bg-slate-950/70 rounded-xl border border-slate-800 space-y-3">
            <div className="flex items-center gap-2 text-white font-bold text-sm">
              <Network className="w-4 h-4 text-emerald-400" />
              <span>1. Campus Topological Pathway Graph G(V, E)</span>
            </div>
            <p className="leading-relaxed">
              SURAKSHA maps your school's satellite aerial photo into an active <strong>pedestrian topological network</strong>. Every evacuation pathway corresponds to genuine physical ground corridors, covered colonnades, open lawns, and perimeter avenues:
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 font-mono text-[11px]">
              <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800 text-center">
                <div className="text-slate-400 text-[10px]">Pathway Nodes (V)</div>
                <div className="text-lg font-black text-emerald-400">{CAMPUS_WAYPOINT_NODES.length} Nodes</div>
              </div>
              <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800 text-center">
                <div className="text-slate-400 text-[10px]">Walkway Edges (E)</div>
                <div className="text-lg font-black text-blue-400">{CAMPUS_PATHWAY_EDGES.length} Edges</div>
              </div>
              <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800 text-center">
                <div className="text-slate-400 text-[10px]">Pathfinding Algo</div>
                <div className="text-lg font-black text-amber-400">A* & Dijkstra</div>
              </div>
              <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800 text-center">
                <div className="text-slate-400 text-[10px]">Pacing Metric</div>
                <div className="text-lg font-black text-rose-400">1.25 m/s</div>
              </div>
            </div>
          </div>

          {/* Card 2: Dynamic Hazard Avoidance */}
          <div className="p-4 bg-slate-950/70 rounded-xl border border-slate-800 space-y-2.5">
            <div className="flex items-center gap-2 text-white font-bold text-sm">
              <ShieldCheck className="w-4 h-4 text-amber-400" />
              <span>2. Real-Time Hazard Obstacle Avoidance</span>
            </div>
            <p className="leading-relaxed">
              When the Chairman or an emergency sensor reports a fire, smoke buildup, or structural hazard (e.g., <em>Science Block B Stairwell</em> or <em>East Tree Line Trench</em>), the routing engine runs a <strong>line-segment circle intersection test</strong>:
            </p>
            <ul className="space-y-1.5 list-disc list-inside text-slate-400 pl-1">
              <li>Any walkway edge passing through or within the hazard radius is dynamically severed.</li>
              <li>The A* search automatically detours via safe secondary avenues (e.g. West Auditorium promenade instead of the central quad).</li>
              <li>If all pathways to a gate are severed, the engine prevents unsafe evacuation, flags the route as blocked, and suggests the nearest verified safe gate.</li>
            </ul>
          </div>

          {/* Card 3: External Municipal Routing Data Requirements */}
          <div className="p-4 bg-slate-950/70 rounded-xl border border-slate-800 space-y-3">
            <div className="flex items-center gap-2 text-white font-bold text-sm">
              <Layers className="w-4 h-4 text-blue-400" />
              <span>3. External Map Data & Routing Services Beyond Campus Gates</span>
            </div>
            <p className="leading-relaxed">
              Standard commercial navigation APIs (such as regular driving GPS) only possess public street road networks and lack fine-grained pedestrian walkways inside school quadrangles and sports grounds.
            </p>
            <p className="leading-relaxed text-slate-400">
              To extend evacuation beyond campus gates into external municipal relief camps, the following real-world services can be coupled with SURAKSHA:
            </p>

            <div className="space-y-2">
              <div className="p-3 bg-slate-900 rounded-lg border border-slate-800 flex items-start gap-3">
                <MapPin className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-white">OpenStreetMap (OSM) Overpass API</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Provides open-source pedestrian sidewalks, footways, and pedestrian crossings in Indian cities for community-wide evacuation.
                  </div>
                </div>
              </div>

              <div className="p-3 bg-slate-900 rounded-lg border border-slate-800 flex items-start gap-3">
                <Route className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-white">GraphHopper / OSRM Foot Routing Engine</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Self-hostable, offline-capable routing engine capable of calculating multi-kilometer pedestrian routes without internet dependencies during disasters.
                  </div>
                </div>
              </div>

              <div className="p-3 bg-slate-900 rounded-lg border border-slate-800 flex items-start gap-3">
                <Compass className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-white">Google Maps Directions API (Walking Profile)</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    For urban transit from school gates to district hospitals and civil defense relief centers.
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Guarantee Box */}
          <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-300 flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <div className="text-[11px] leading-relaxed">
              <strong>SURAKSHA Verification Guarantee:</strong> No fake or cosmetic straight-line vectors are drawn. Every route segment accurately follows physical walkways, obeys turn geometries, and strictly recalculates whenever the Chairman places or edits gates.
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-950/80 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400 shrink-0">
          <span className="font-mono">Engine: SURAKSHA-Topological-AStar v3.2</span>
          <button
            onClick={onClose}
            className="w-full sm:w-auto min-h-[40px] sm:min-h-0 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-bold transition-colors cursor-pointer text-center"
          >
            Close & Return to Map
          </button>
        </div>
      </div>
    </div>
  );
};
