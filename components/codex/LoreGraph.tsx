import React, { useEffect, useRef, useState, useMemo } from 'react';
import type { Universe, Character, CodexEntry } from '../../types';
import { useLanguage } from '../../LanguageContext';

interface Node {
  id: string;
  label: string;
  type: 'character' | 'faction' | 'rule' | 'timeline';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  details?: string;
  subLabel?: string;
}

interface Link {
  source: string;
  target: string;
  type: string;
}

export const LoreGraph: React.FC<{ universe: Universe }> = ({ universe }) => {
  const { lang } = useLanguage();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Active filter state
  const [filters, setFilters] = useState({
    character: true,
    faction: true,
    rule: true,
    timeline: true,
  });

  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [hoveredNode, setHoveredNode] = useState<Node | null>(null);

  // Viewport state
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const isDraggingCanvas = useRef(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const dragPanStart = useRef({ x: 0, y: 0 });

  // Physics drag node state
  const draggedNode = useRef<Node | null>(null);

  // Compute graph data
  const rawData = useMemo(() => {
    const nodes: Node[] = [];
    const nodeMap = new Map<string, Node>();
    const links: Link[] = [];

    const addNode = (id: string, label: string, type: Node['type'], details?: string, subLabel?: string) => {
      if (nodeMap.has(id)) return;
      const typeColors = {
        character: '#C5A059', // Gold
        faction: '#E11D48',    // Rose
        rule: '#3B82F6',       // Blue
        timeline: '#10B981',   // Emerald
      };
      const size = type === 'character' ? 14 : type === 'faction' ? 16 : type === 'rule' ? 12 : 10;
      
      const node: Node = {
        id,
        label,
        type,
        x: (Math.random() - 0.5) * 400,
        y: (Math.random() - 0.5) * 400,
        vx: 0,
        vy: 0,
        size,
        color: typeColors[type],
        details,
        subLabel,
      };
      nodes.push(node);
      nodeMap.set(id, node);
    };

    // Add Factions
    universe.codex.factions.forEach(f => {
      addNode(f.id, f.title, 'faction', f.content, lang === 'en' ? 'Faction' : 'Facção');
      // Relations
      (f.relatedEntityIds ?? []).forEach(relId => {
        links.push({ source: f.id, target: relId, type: 'faction-rel' });
      });
    });

    // Add Rules / Magic
    universe.codex.rules.forEach(r => {
      const typeLabel = r.ruleKind === 'magic'
        ? (lang === 'en' ? 'Magic / Ritual' : 'Magia / Ritual')
        : r.ruleKind === 'location'
        ? (lang === 'en' ? 'Location' : 'Localidade')
        : (lang === 'en' ? 'World Rule / System' : 'Sistema / Lei do Mundo');
      addNode(r.id, r.title, 'rule', r.content, typeLabel);
      // Relations
      (r.relatedEntityIds ?? []).forEach(relId => {
        links.push({ source: r.id, target: relId, type: 'rule-rel' });
      });
    });

    // Add Timeline
    universe.codex.timeline.forEach(t => {
      addNode(t.id, t.title, 'timeline', t.content, lang === 'en' ? 'Timeline Event' : 'Evento de Cronologia');
      // Relations
      (t.relatedEntityIds ?? []).forEach(relId => {
        links.push({ source: t.id, target: relId, type: 'timeline-rel' });
      });
      (t.anchorCharacterIds ?? []).forEach(charId => {
        links.push({ source: t.id, target: charId, type: 'timeline-anchor' });
      });
    });

    // Add Characters
    universe.characters.forEach(c => {
      addNode(c.id, c.name, 'character', c.bio, c.role);
      
      // Link character to faction if faction matches
      if (c.faction) {
        const facNode = universe.codex.factions.find(f => f.title.toLowerCase().trim() === c.faction.toLowerCase().trim());
        if (facNode) {
          links.push({ source: c.id, target: facNode.id, type: 'character-faction' });
        }
      }

      // Link relationships
      (c.relationships ?? []).forEach(rel => {
        links.push({ source: c.id, target: rel.characterId, type: 'relationship' });
      });
    });

    return { nodes, links };
  }, [universe, lang]);

  // Filter nodes & links
  const graph = useMemo(() => {
    const activeNodes = rawData.nodes.filter(n => filters[n.type]);
    const activeNodeIds = new Set(activeNodes.map(n => n.id));
    const activeLinks = rawData.links.filter(l => activeNodeIds.has(l.source) && activeNodeIds.has(l.target));
    return { nodes: activeNodes, links: activeLinks };
  }, [rawData, filters]);

  // Keep coordinates across filter updates
  const coordCache = useRef<Map<string, { x: number; y: number }>>(new Map());

  // Initialize/Restore coordinates from cache
  useEffect(() => {
    graph.nodes.forEach(n => {
      const cached = coordCache.current.get(n.id);
      if (cached) {
        n.x = cached.x;
        n.y = cached.y;
      }
    });
  }, [graph.nodes]);

  // Physics and Animation Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;

    const repulsionConstant = 350;
    const attractionConstant = 0.05;
    const gravityConstant = 0.03;
    const damping = 0.85;

    const runFrame = () => {
      const { nodes, links } = graph;

      // 1. Repulsion between all node pairs
      for (let i = 0; i < nodes.length; i++) {
        const nodeA = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const nodeB = nodes[j];
          const dx = nodeB.x - nodeA.x;
          const dy = nodeB.y - nodeA.y;
          const distSq = dx * dx + dy * dy + 0.1;
          const dist = Math.sqrt(distSq);
          if (dist < 320) {
            const force = repulsionConstant / distSq;
            const fx = (dx / dist) * force;
            const fy = (dy / dist) * force;
            
            if (nodeA !== draggedNode.current) {
              nodeA.vx -= fx;
              nodeA.vy -= fy;
            }
            if (nodeB !== draggedNode.current) {
              nodeB.vx += fx;
              nodeB.vy += fy;
            }
          }
        }
      }

      // 2. Attraction along links
      const nodeMap = new Map<string, Node>(nodes.map(n => [n.id, n]));
      for (const link of links) {
        const sourceNode = nodeMap.get(link.source);
        const targetNode = nodeMap.get(link.target);
        if (sourceNode && targetNode) {
          const dx = targetNode.x - sourceNode.x;
          const dy = targetNode.y - sourceNode.y;
          const dist = Math.sqrt(dx * dx + dy * dy) + 0.1;
          const force = (dist - 100) * attractionConstant;
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;

          if (sourceNode !== draggedNode.current) {
            sourceNode.vx += fx;
            sourceNode.vy += fy;
          }
          if (targetNode !== draggedNode.current) {
            targetNode.vx -= fx;
            targetNode.vy -= fy;
          }
        }
      }

      // 3. Gravity pulling to center
      for (const node of nodes) {
        if (node === draggedNode.current) continue;
        node.vx -= node.x * gravityConstant;
        node.vy -= node.y * gravityConstant;
      }

      // 4. Update positions and velocities
      for (const node of nodes) {
        if (node === draggedNode.current) continue;
        node.x += node.vx;
        node.y += node.vy;
        node.vx *= damping;
        node.vy *= damping;

        // Save position in cache
        coordCache.current.set(node.id, { x: node.x, y: node.y });
      }

      // ─── RENDER CYCLE ───
      // Clear canvas with dark, sleek color
      ctx.fillStyle = '#0c0a09';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Save context state
      ctx.save();
      // Center canvas coordinates
      ctx.translate(canvas.width / 2 + pan.x, canvas.height / 2 + pan.y);
      ctx.scale(zoom, zoom);

      // A. Draw Astrolabe background details
      ctx.strokeStyle = 'rgba(197, 160, 89, 0.05)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, 150, 0, Math.PI * 2);
      ctx.arc(0, 0, 300, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-400, 0); ctx.lineTo(400, 0);
      ctx.moveTo(0, -400); ctx.lineTo(0, 400);
      ctx.stroke();

      // Determine active highlighted elements
      const isFilteredFocus = hoveredNode || selectedNode;
      const focusNodeId = hoveredNode?.id || selectedNode?.id;
      const connectedNodeIds = new Set<string>();
      if (focusNodeId) {
        connectedNodeIds.add(focusNodeId);
        links.forEach(l => {
          if (l.source === focusNodeId) connectedNodeIds.add(l.target);
          if (l.target === focusNodeId) connectedNodeIds.add(l.source);
        });
      }

      // B. Draw Links
      links.forEach(l => {
        const s = nodeMap.get(l.source);
        const t = nodeMap.get(l.target);
        if (!s || !t) return;

        const isHighlighted = focusNodeId && (l.source === focusNodeId || l.target === focusNodeId);
        const isDimmed = isFilteredFocus && !isHighlighted;

        ctx.strokeStyle = isHighlighted 
          ? '#C5A059' 
          : isDimmed 
          ? 'rgba(80, 80, 80, 0.08)' 
          : 'rgba(120, 120, 120, 0.16)';
        ctx.lineWidth = isHighlighted ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(t.x, t.y);
        ctx.stroke();

        // Draw animated sparkles traveling on highlighted links
        if (isHighlighted) {
          const tRatio = (Date.now() % 2000) / 2000;
          const px = s.x + (t.x - s.x) * tRatio;
          const py = s.y + (t.y - s.y) * tRatio;
          ctx.fillStyle = '#C5A059';
          ctx.beginPath();
          ctx.arc(px, py, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // C. Draw Nodes
      nodes.forEach(node => {
        const isHighlighted = !isFilteredFocus || connectedNodeIds.has(node.id);
        const isDimmed = isFilteredFocus && !connectedNodeIds.has(node.id);
        const isSelected = selectedNode?.id === node.id;

        ctx.save();
        ctx.shadowBlur = isSelected ? 12 : isHighlighted ? 6 : 0;
        ctx.shadowColor = node.color;

        // Draw node body
        ctx.fillStyle = isDimmed ? 'rgba(40, 40, 40, 0.4)' : node.color;
        ctx.beginPath();
        ctx.arc(node.x, node.y, node.size, 0, Math.PI * 2);
        ctx.fill();

        // Highlight ring
        if (isSelected) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(node.x, node.y, node.size + 4, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.restore();

        // Draw node labels
        if (!isDimmed) {
          ctx.font = '600 11px system-ui, sans-serif';
          ctx.fillStyle = isSelected ? '#ffffff' : '#d6d3d1';
          ctx.textAlign = 'left';
          ctx.fillText(node.label, node.x + node.size + 6, node.y + 4);
        }
      });

      ctx.restore();
      animId = requestAnimationFrame(runFrame);
    };

    // Resize handler
    const handleResize = () => {
      canvas.width = canvas.parentElement?.clientWidth || 800;
      canvas.height = 550;
    };
    handleResize();
    window.addEventListener('resize', handleResize);

    animId = requestAnimationFrame(runFrame);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
    };
  }, [graph, pan, zoom, selectedNode, hoveredNode]);

  // Canvas Mouse Coordinates Helper
  const getMousePos = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    
    // Reverse transform zoom & pan to get world space coordinates
    const worldX = (mx - canvas.width / 2 - pan.x) / zoom;
    const worldY = (my - canvas.height / 2 - pan.y) / zoom;
    return { x: worldX, y: worldY };
  };

  // Event Handlers
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const { x, y } = getMousePos(e);

    // Check if clicked a node
    let clickedNode: Node | null = null;
    for (const node of graph.nodes) {
      const dist = Math.sqrt((node.x - x) ** 2 + (node.y - y) ** 2);
      if (dist <= node.size + 5) {
        clickedNode = node;
        break;
      }
    }

    if (clickedNode) {
      draggedNode.current = clickedNode;
      setSelectedNode(clickedNode);
    } else {
      isDraggingCanvas.current = true;
      dragStart.current = { x: e.clientX, y: e.clientY };
      dragPanStart.current = { ...pan };
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const { x, y } = getMousePos(e);

    if (draggedNode.current) {
      draggedNode.current.x = x;
      draggedNode.current.y = y;
      draggedNode.current.vx = 0;
      draggedNode.current.vy = 0;
    } else if (isDraggingCanvas.current) {
      const dx = e.clientX - dragStart.current.x;
      const dy = e.clientY - dragStart.current.y;
      setPan({
        x: dragPanStart.current.x + dx,
        y: dragPanStart.current.y + dy,
      });
    } else {
      // Hover detection
      let hovered: Node | null = null;
      for (const node of graph.nodes) {
        const dist = Math.sqrt((node.x - x) ** 2 + (node.y - y) ** 2);
        if (dist <= node.size + 5) {
          hovered = node;
          break;
        }
      }
      setHoveredNode(hovered);
    }
  };

  const handleMouseUp = () => {
    draggedNode.current = null;
    isDraggingCanvas.current = false;
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;
    setZoom(prev => Math.max(0.2, Math.min(3, prev * zoomFactor)));
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_360px] border border-stone-850 rounded-[28px] overflow-hidden bg-[#0c0a09]">
      <div className="relative">
        <canvas
          ref={canvasRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onWheel={handleWheel}
          className="w-full cursor-grab active:cursor-grabbing block"
          style={{ height: 550 }}
        />

        {/* Legend Overlay */}
        <div className="absolute top-4 left-4 bg-stone-950/85 backdrop-blur-md border border-stone-800 rounded-xl p-3 flex flex-col gap-2 z-10 text-xs">
          <p className="text-[10px] uppercase font-mono tracking-widest text-nobel/70 mb-1">
            {lang === 'en' ? 'Codex Entities' : 'Entidades do Codex'}
          </p>
          {[
            { key: 'character' as const, label: lang === 'en' ? 'Characters' : 'Personagens', color: '#C5A059' },
            { key: 'faction' as const, label: lang === 'en' ? 'Factions' : 'Facções', color: '#E11D48' },
            { key: 'rule' as const, label: lang === 'en' ? 'Lore / Magic / Systems' : 'Lore / Magia / Sistemas', color: '#3B82F6' },
            { key: 'timeline' as const, label: lang === 'en' ? 'Timeline / History' : 'Cronologia / Histórico', color: '#10B981' },
          ].map(item => (
            <button
              key={item.key}
              onClick={() => setFilters(prev => ({ ...prev, [item.key]: !prev[item.key] }))}
              className={`flex items-center gap-2 hover:opacity-80 transition-opacity ${filters[item.key] ? '' : 'line-through opacity-45'}`}
            >
              <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
              <span className="text-stone-300 font-medium">{item.label}</span>
            </button>
          ))}
        </div>

        {/* Help tooltip */}
        <div className="absolute bottom-4 left-4 text-[10px] text-stone-500 font-serif italic pointer-events-none">
          {lang === 'en' ? 'Drag nodes to arrange. Scroll wheel to zoom. Click empty space to reset.' : 'Arraste nodos para organizar. Role a roda do mouse para ampliar. Clique no vazio para redefinir.'}
        </div>
      </div>

      {/* Details sidebar panel */}
      <div className="bg-stone-950/40 border-l border-stone-850 p-6 flex flex-col justify-between overflow-y-auto" style={{ maxHeight: 550 }}>
        <div>
          {selectedNode ? (
            <div className="space-y-4">
              <div>
                <span className="inline-block text-[9px] uppercase tracking-widest bg-stone-900 border border-stone-800 text-nobel/80 px-2 py-0.5 rounded-full font-mono font-bold">
                  {selectedNode.subLabel}
                </span>
                <h3 className="font-serif text-2xl font-bold text-white mt-2 leading-snug">
                  {selectedNode.label}
                </h3>
              </div>
              <div className="border-t border-stone-850 pt-4">
                <p className="text-sm font-serif text-stone-300 leading-relaxed whitespace-pre-line">
                  {selectedNode.details || (lang === 'en' ? 'No detailed description available.' : 'Nenhuma descrição detalhada disponível.')}
                </p>
              </div>
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-center text-stone-500">
              <span className="font-serif italic text-sm">
                {lang === 'en' ? 'Select an archive node to study its lore connections.' : 'Selecione um nodo da constelação para estudar suas conexões.'}
              </span>
            </div>
          )}
        </div>

        {selectedNode && (
          <div className="border-t border-stone-850 pt-4 mt-6">
            <button
              onClick={() => setSelectedNode(null)}
              className="w-full text-center text-xs text-stone-500 hover:text-nobel transition-colors font-mono"
            >
              {lang === 'en' ? 'Reset Selection' : 'Limpar Seleção'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
