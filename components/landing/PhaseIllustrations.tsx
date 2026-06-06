import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLanguage } from '../../LanguageContext';

const PHASE_DURATION = 9000;

// --- PhaseIllustration ---
export const PhaseIllustration = ({ phase }: { phase: number }) => {
  const { lang } = useLanguage();
  type L = 'pt' | 'en';
  const l = lang as L;

  const ink      = 'rgba(80,48,12,0.88)';
  const inkMid   = 'rgba(80,48,12,0.50)';
  const inkFaint = 'rgba(80,48,12,0.28)';
  const gold     = 'rgba(150,100,20,0.95)';
  const goldMid  = 'rgba(150,100,20,0.55)';
  const goldFaint= 'rgba(150,100,20,0.22)';

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={phase}
        className="w-full h-full flex flex-col items-center justify-center"
        style={{ padding: '0.75rem 0.5rem', gap: '0.5rem' }}
        initial={{ opacity: 0, x: 24 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -24 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      >
        {phase === 0 && (
          <>
            <svg viewBox="0 0 280 200" style={{ width: '100%', maxWidth: 390 }}>
              <defs>
                <marker id="arrow0" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                  <path d="M1,1 L6,3.5 L1,6" fill="none" stroke={inkMid} strokeWidth="1.2"/>
                </marker>
              </defs>

              <rect x="4" y="30" width="110" height="68" rx="3"
                fill="rgba(220,190,120,0.18)" stroke={ink} strokeWidth="1.4"/>
              <rect x="4" y="30" width="110" height="14" rx="2"
                fill="rgba(150,100,20,0.12)" stroke="none"/>
              <text x="59" y="41" textAnchor="middle" fontSize="6.5"
                fill={gold} fontFamily="Georgia,serif" letterSpacing="0.14em">
                {l === 'pt' ? 'PREMISSA' : 'PREMISE'}
              </text>
              <path d="M13 52 C13 44 24 42 26 52 L20 72 Z" fill="none" stroke={inkMid} strokeWidth="1"/>
              <path d="M20 72 L19 80 M20 72 L21 80" stroke={inkMid} strokeWidth="0.8"/>
              {[56,64,72,80,88].map((y, i) => (
                <motion.line key={i}
                  x1="34" y1={y} x2={104 - i*5} y2={y}
                  stroke={inkMid} strokeWidth="1.1" strokeLinecap="round"
                  initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
                  transition={{ duration: 0.7, delay: 0.1 + i * 0.15, ease: 'easeOut' }}
                />
              ))}
              {[[4,30],[114,30],[4,98],[114,98]].map(([cx,cy],i)=>(
                <circle key={i} cx={cx} cy={cy} r="2" fill={goldMid}/>
              ))}

              <motion.line x1="118" y1="64" x2="145" y2="64"
                stroke={inkMid} strokeWidth="1.2" strokeDasharray="3 3"
                markerEnd="url(#arrow0)"
                initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
                transition={{ duration: 0.5, delay: 0.9 }}
              />
              <motion.g
                initial={{ opacity: 0, scale: 0 }}
                animate={{ opacity: [0, 1, 1, 0.6], scale: [0, 1.2, 1, 0.9] }}
                transition={{ duration: 0.5, delay: 1.1 }}
                style={{ transformOrigin: '131px 57px' }}
              >
                {[0, 45, 90, 135].map((deg, i) => {
                  const r = 7;
                  const rad = (deg * Math.PI) / 180;
                  return (
                    <line key={i}
                      x1={131 + Math.cos(rad) * 3} y1={57 + Math.sin(rad) * 3}
                      x2={131 + Math.cos(rad) * r} y2={57 + Math.sin(rad) * r}
                      stroke={gold} strokeWidth="1.2" strokeLinecap="round"
                    />
                  );
                })}
                <circle cx="131" cy="57" r="2.5" fill={gold}/>
              </motion.g>

              <rect x="150" y="14" width="126" height="150" rx="3"
                fill="rgba(220,190,120,0.12)" stroke={ink} strokeWidth="1.4"/>
              <text x="213" y="28" textAnchor="middle" fontSize="6.5"
                fill={gold} fontFamily="Georgia,serif" letterSpacing="0.12em">
                {l === 'pt' ? 'MUNDO' : 'WORLD'}
              </text>

              <motion.path
                d="M175 55 C180 47 190 48 196 44 C202 40 208 46 205 54
                   C212 55 216 64 210 68 C214 76 208 86 200 82
                   C196 92 186 91 182 83 C174 80 170 68 175 55Z"
                fill="rgba(150,100,20,0.1)" stroke={ink} strokeWidth="1.4"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 1.2, delay: 1.1, ease: 'easeOut' }}
              />
              <motion.path d="M220 70 C224 65 231 68 228 75 C232 80 226 84 222 80Z"
                fill="none" stroke={ink} strokeWidth="1.1"
                initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
                transition={{ duration: 0.5, delay: 2.0 }}
              />
              {[[182,68],[192,72],[186,78]].map(([mx,my],i)=>(
                <motion.path key={i}
                  d={`M${mx-4} ${my+4} L${mx} ${my-2} L${mx+4} ${my+4}`}
                  fill="none" stroke={inkMid} strokeWidth="0.9"
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                  transition={{ delay: 1.8 + i*0.15 }}
                />
              ))}
              <motion.g
                initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                transition={{ delay: 2.2 }}
              >
                <circle cx="248" cy="140" r="10" fill="none" stroke={inkFaint} strokeWidth="0.8"/>
                {['N','S','E','O'].map((d,i)=>{
                  const angles = [270,90,0,180];
                  const rad = angles[i]*Math.PI/180;
                  return <text key={d} x={248+Math.cos(rad)*14} y={140+Math.sin(rad)*14+3}
                    textAnchor="middle" fontSize="5" fill={inkMid} fontFamily="Georgia,serif">{d}</text>;
                })}
                <line x1="248" y1="130" x2="248" y2="150" stroke={inkMid} strokeWidth="0.8"/>
                <line x1="238" y1="140" x2="258" y2="140" stroke={inkMid} strokeWidth="0.8"/>
              </motion.g>

              <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.4 }}>
                {[
                  { y: 100, label: l==='pt'?'Capital':'Capital' },
                  { y: 112, label: l==='pt'?'Facção':'Faction' },
                  { y: 124, label: l==='pt'?'Segredo':'Secret' },
                ].map((item, i)=>(
                  <g key={i}>
                    <circle cx="162" cy={item.y} r="2" fill={i===0 ? gold : inkFaint}/>
                    <text x="168" y={item.y+3} fontSize="6" fill={inkMid} fontFamily="Georgia,serif">
                      {item.label}
                    </text>
                  </g>
                ))}
              </motion.g>
            </svg>

            <p style={{ fontSize: 10, color: inkMid, fontFamily: 'Georgia,serif', fontStyle: 'italic', textAlign: 'center', letterSpacing: '0.06em' }}>
              {l === 'pt'
                ? 'Arquiteto · Forjador — expandem a premissa em universo'
                : 'Architect · Soulforger — expand the premise into a universe'}
            </p>
          </>
        )}

        {phase === 1 && (
          <>
            <svg viewBox="0 0 384 215" style={{ width: '100%', maxWidth: 520 }}>
              <defs>
                <marker id="arrow1" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                  <path d="M1,1 L5,3 L1,5" fill="none" stroke={inkMid} strokeWidth="1.1"/>
                </marker>
              </defs>

              {([
                { label: l==='pt'?'Arquiteto':'Architect',   col: '150,100,20',  x: 14  },
                { label: l==='pt'?'Forjador':'Soulforger',   col: '180,60,60',   x: 65  },
                { label: l==='pt'?'Tecelão':'Weaver',        col: '70,70,200',   x: 116 },
                { label: l==='pt'?'Bardo':'Bard',            col: '30,150,100',  x: 167 },
                { label: l==='pt'?'Leitor':'Lector',         col: '180,30,180',  x: 218 },
                { label: l==='pt'?'Cronista':'Chronicler',   col: '120,60,200',  x: 269 },
                { label: l==='pt'?'Diretor':'Director',      col: '168,85,247',  x: 326, isDirector: true },
              ] as { label: string; col: string; x: number; isDirector?: boolean }[]).map((ag, i) => (
                <motion.g key={i}
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: i * 0.1 }}
                >
                  {ag.isDirector ? (
                    <>
                      <line x1={ag.x - 5} y1="4" x2={ag.x - 5} y2="62"
                        stroke={`rgba(${ag.col},0.14)`} strokeWidth="0.6" strokeDasharray="2.5 2.5" />
                      <g transform={`translate(${ag.x}, 0)`}>
                        <motion.circle cx="24" cy="24" r="22"
                          stroke={`rgba(${ag.col},0.28)`} strokeWidth="0.7" strokeDasharray="1.5 5"
                          animate={{ rotate: 360 }}
                          transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
                          style={{ transformOrigin: '24px 24px' }}
                        />
                        {[0,45,90,135,180,225,270,315].map((deg, k) => {
                          const rad = (deg * Math.PI) / 180;
                          const long = k % 2 === 0; const r1 = 11, r2 = long ? 20 : 15;
                          return <line key={k}
                            x1={24 + r1 * Math.cos(rad)} y1={24 + r1 * Math.sin(rad)}
                            x2={24 + r2 * Math.cos(rad)} y2={24 + r2 * Math.sin(rad)}
                            stroke={`rgba(${ag.col},${long ? 0.72 : 0.35})`}
                            strokeWidth={long ? 0.95 : 0.6} strokeLinecap="round" />;
                        })}
                        <path d="M15 29 L15 25 L18 19 L21 23 L24 15 L27 23 L30 19 L33 25 L33 29 Z"
                          fill={`rgba(${ag.col},0.1)`} stroke={`rgba(${ag.col},0.85)`}
                          strokeWidth="0.85" strokeLinejoin="round" />
                        <rect x="14" y="29" width="20" height="4" rx="1"
                          fill={`rgba(${ag.col},0.12)`} stroke={`rgba(${ag.col},0.6)`} strokeWidth="0.7" />
                        <motion.circle cx="24" cy="22" r="2" fill={`rgba(${ag.col},0.95)`}
                          animate={{ r: [2, 2.6, 2], opacity: [0.65, 1, 0.65] }}
                          transition={{ duration: 2.2, repeat: Infinity }} />
                        <circle cx="18" cy="19" r="1" fill={`rgba(${ag.col},0.55)`} />
                        <circle cx="30" cy="19" r="1" fill={`rgba(${ag.col},0.55)`} />
                        <text x="24" y="51" textAnchor="middle" fontSize="5.5"
                          fill={`rgba(${ag.col},0.9)`} fontFamily="Georgia,serif" fontStyle="italic">
                          {ag.label}
                        </text>
                        <text x="24" y="59" textAnchor="middle" fontSize="4.2"
                          fill={`rgba(${ag.col},0.4)`} fontFamily="monospace" letterSpacing="0.18em">
                          {l === 'pt' ? 'SEMPRE·ACTIVO' : 'ALWAYS·ON'}
                        </text>
                      </g>
                    </>
                  ) : (
                    <>
                      <rect x={ag.x} y="8" width="48" height="38" rx="3"
                        fill={`rgba(${ag.col},0.08)`} stroke={`rgba(${ag.col},0.7)`} strokeWidth="1.1"/>
                      <circle cx={ag.x+24} cy="20" r="5.5"
                        fill={`rgba(${ag.col},0.15)`} stroke={`rgba(${ag.col},0.8)`} strokeWidth="0.9"/>
                      <text x={ag.x+24} y="24" textAnchor="middle" fontSize="6"
                        fill={`rgba(${ag.col},0.9)`} fontFamily="Georgia,serif" fontWeight="bold">{i+1}</text>
                      <text x={ag.x+24} y="40" textAnchor="middle" fontSize="6"
                        fill={`rgba(${ag.col},0.8)`} fontFamily="Georgia,serif" fontStyle="italic">
                        {ag.label}
                      </text>
                    </>
                  )}
                </motion.g>
              ))}

              {([
                { label: l==='pt'?'Hook':'Hook',       sub: l==='pt'?'conflito inicial':'initial conflict' },
                { label: l==='pt'?'Turn':'Turn',       sub: l==='pt'?'ponto de mudança':'turning point' },
                { label: l==='pt'?'Climax':'Climax',    sub: l==='pt'?'tensão máxima':'peak tension' },
                { label: l==='pt'?'Arc':'Arc',          sub: l==='pt'?'resolução':'resolution' },
              ] as { label: string; sub: string }[]).map((beat, i) => (
                <motion.g key={i}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: 0.55 + i * 0.14 }}
                >
                  <rect x={10 + i*67} y="58" width="58" height="38" rx="2"
                    fill="rgba(220,190,120,0.14)" stroke={ink} strokeWidth="1.1"/>
                  <text x={10 + i*67 + 29} y="74" textAnchor="middle" fontSize="7"
                    fill={ink} fontFamily="Georgia,serif" fontWeight="bold">
                    {beat.label}
                  </text>
                  <text x={10 + i*67 + 29} y="88" textAnchor="middle" fontSize="5.5"
                    fill={inkMid} fontFamily="Georgia,serif" fontStyle="italic">
                    {beat.sub}
                  </text>
                </motion.g>
              ))}

              <motion.line x1="140" y1="100" x2="140" y2="118"
                stroke={inkMid} strokeWidth="1.2" markerEnd="url(#arrow1)"
                initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
                transition={{ delay: 1.2 }}
              />
              <motion.text x="152" y="113" fontSize="6" fill={goldMid}
                fontFamily="Georgia,serif" fontStyle="italic"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                transition={{ delay: 1.3 }}>
                {l === 'pt' ? 'Bardo escreve' : 'Bard writes'}
              </motion.text>

              <rect x="10" y="122" width="260" height="76" rx="3"
                fill="rgba(220,190,120,0.1)" stroke={ink} strokeWidth="1.2"/>
              <rect x="10" y="122" width="260" height="14" rx="2"
                fill="rgba(150,100,20,0.1)" stroke="none"/>
              <text x="140" y="133" textAnchor="middle" fontSize="6"
                fill={gold} fontFamily="Georgia,serif" letterSpacing="0.14em">
                {l === 'pt' ? 'CAPÍTULO I — RASCUNHO' : 'CHAPTER I — DRAFT'}
              </text>
              {[
                { len: 230, delay: 1.4 },
                { len: 210, delay: 1.7 },
                { len: 225, delay: 2.0 },
                { len: 190, delay: 2.3 },
              ].map((line, i) => (
                <motion.line key={i}
                  x1="22" y1={142 + i*13} x2={22 + line.len} y2={142 + i*13}
                  stroke={inkMid} strokeWidth="1.1" strokeLinecap="round"
                  initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
                  transition={{ duration: 0.55, delay: line.delay, ease: 'easeOut' }}
                />
              ))}
            </svg>

            <p style={{ fontSize: 10, color: inkMid, fontFamily: 'Georgia,serif', fontStyle: 'italic', textAlign: 'center', letterSpacing: '0.06em' }}>
              {l === 'pt'
                ? 'Diretor · Tecelão · Bardo · Lector · Cronista — governam, escrevem, revisam e memorizam'
                : 'Director · Weaver · Bard · Lector · Chronicler — govern, write, polish and remember'}
            </p>
          </>
        )}

        {phase === 2 && (
          <>
            <svg viewBox="0 0 280 210" style={{ width: '100%', maxWidth: 390 }}>
              <motion.path d="M68 30 Q66 24 140 24 L140 178 Q66 178 68 174 Z"
                fill="rgba(220,190,120,0.15)" stroke={ink} strokeWidth="1.4"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                transition={{ duration: 0.5 }}
              />
              <motion.path d="M140 24 Q214 24 212 30 L212 174 Q214 178 140 178 Z"
                fill="rgba(220,190,120,0.1)" stroke={ink} strokeWidth="1.4"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                transition={{ duration: 0.5, delay: 0.1 }}
              />
              <line x1="140" y1="24" x2="140" y2="178" stroke={ink} strokeWidth="1.8"/>

              {[
                l==='pt'?'Kael — protagonista':  'Kael — protagonist',
                l==='pt'?'Sira — antagonista':   'Sira — antagonist',
                l==='pt'?'Pedra da Origem — lore':'Origin Stone — lore',
                l==='pt'?'Torre Cinza — local':  'Gray Tower — location',
              ].map((entry, i) => (
                <motion.g key={i}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.5 + i * 0.2 }}
                >
                  <circle cx="78" cy="45 + i*28" r="2.5" fill={goldMid}/>
                  <line x1="85" y1={45+i*28} x2={130 - (i%2)*6} y2={45+i*28}
                    stroke={inkFaint} strokeWidth="0.9" strokeLinecap="round"/>
                  <text x="78" y={57+i*28} fontSize="5.5"
                    fill={inkMid} fontFamily="Georgia,serif" fontStyle="italic">
                    {entry}
                  </text>
                </motion.g>
              ))}

              <motion.text x="176" y="70" textAnchor="middle" fontSize="28"
                fill={goldFaint} fontFamily="Georgia,serif" fontStyle="italic"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                transition={{ delay: 0.3 }}
              >I</motion.text>
              <motion.circle cx="176" cy="108" r="16"
                fill="rgba(255,248,225,0.7)" stroke={gold} strokeWidth="1.4"
                initial={{ scale: 0 }} animate={{ scale: 1 }}
                style={{ transformOrigin: '176px 108px' }}
                transition={{ type: 'spring', stiffness: 200, damping: 15, delay: 0.6 }}
              />
              <motion.text x="176" y="113" textAnchor="middle" fontSize="14"
                fill={gold} fontFamily="Georgia,serif"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                transition={{ delay: 0.8 }}>✦</motion.text>
              <motion.text x="176" y="142" textAnchor="middle" fontSize="6"
                fill={inkMid} fontFamily="Georgia,serif" letterSpacing="0.16em"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                transition={{ delay: 1.0 }}>
                {l === 'pt' ? 'CRONISTA' : 'CHRONICLER'}
              </motion.text>
              <text x="176" y="170" textAnchor="middle" fontSize="6" fill={inkFaint} fontFamily="Georgia,serif">
                pág. 1
              </text>

              {([
                { label: l==='pt'?'Personagens':'Characters', x:   2, y: 8,   col: '150,100,20' },
                { label: l==='pt'?'Locais':'Locations',       x: 218, y: 8,   col: '70,70,180'  },
                { label: l==='pt'?'Facções':'Factions',       x:   2, y: 164, col: '160,60,60'  },
                { label: l==='pt'?'Timeline':'Timeline',      x: 218, y: 164, col: '30,140,90'  },
              ] as { label: string; x: number; y: number; col: string }[]).map((tag, i) => (
                <motion.g key={i}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  style={{ transformOrigin: `${tag.x+29}px ${tag.y+13}px` }}
                  transition={{ delay: 1.2 + i * 0.15, type: 'spring', stiffness: 180 }}
                >
                  <rect x={tag.x} y={tag.y} width="58" height="26" rx="3"
                    fill={`rgba(${tag.col},0.08)`} stroke={`rgba(${tag.col},0.55)`} strokeWidth="1"/>
                  <text x={tag.x+29} y={tag.y+17} textAnchor="middle" fontSize="6.5"
                    fill={`rgba(${tag.col},0.85)`} fontFamily="Georgia,serif" fontStyle="italic">
                    {tag.label}
                  </text>
                </motion.g>
              ))}

              {[
                { x1:68,  y1:40,  x2:60, y2:21 },
                { x1:212, y1:40,  x2:218,y2:21 },
                { x1:68,  y1:162, x2:60, y2:177 },
                { x1:212, y1:162, x2:218,y2:177 },
              ].map((ln, i) => (
                <motion.line key={i}
                  x1={ln.x1} y1={ln.y1} x2={ln.x2} y2={ln.y2}
                  stroke={inkFaint} strokeWidth="0.8" strokeDasharray="2 3"
                  initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
                  transition={{ delay: 1.25 + i*0.1 }}
                />
              ))}
            </svg>

            <p style={{ fontSize: 10, color: inkMid, fontFamily: 'Georgia,serif', fontStyle: 'italic', textAlign: 'center', letterSpacing: '0.06em' }}>
              {l === 'pt'
                ? 'Cronista — registra tudo. O Motor nunca esquece.'
                : 'Chronicler — records everything. The Engine never forgets.'}
            </p>
          </>
        )}
      </motion.div>
    </AnimatePresence>
  );
};

// --- AgentConstellationVisual ---
export const AgentConstellationVisual = ({ phase, embedded }: { phase: number; embedded?: boolean }) => {
  const { lang } = useLanguage();
  type L = 'pt' | 'en';
  const l = lang as L;

  const agents = [
    { name: { pt: 'Arquiteto', en: 'Architect'  }, col: '197,160,89', x: 150, y: 42  },
    { name: { pt: 'Forjador',  en: 'Soulforger' }, col: '244,63,94',  x: 254, y: 114 },
    { name: { pt: 'Tecelão',   en: 'Weaver'     }, col: '120,80,220', x: 215, y: 235 },
    { name: { pt: 'Bardo',     en: 'Bard'       }, col: '16,185,129', x: 85,  y: 235 },
    { name: { pt: 'Cronista',  en: 'Chronicler' }, col: '139,92,246', x: 46,  y: 114 },
  ];

  const activeByPhase = [[0, 1], [2, 3], [0,1,2,3,4]];
  const activeIdx = activeByPhase[phase];

  const signalsByPhase = [
    [
      { from: 0, to: 1, col: '197,160,89', delay: 0 },
      { from: 1, to: 0, col: '244,63,94',  delay: 0.9 },
    ],
    [
      { from: 2, to: 3, col: '120,80,220', delay: 0 },
      { from: 3, to: 2, col: '16,185,129', delay: 1.0 },
    ],
    [
      { from: 0, to: 4, col: '197,160,89', delay: 0    },
      { from: 1, to: 4, col: '244,63,94',  delay: 0.4  },
      { from: 2, to: 4, col: '120,80,220', delay: 0.8  },
      { from: 3, to: 4, col: '16,185,129', delay: 1.2  },
    ],
  ];
  const signals = signalsByPhase[phase];

  const edgesByPhase = [
    [[0,1]],
    [[2,3]],
    [[0,4],[1,4],[2,4],[3,4]],
  ];
  const activeEdges = edgesByPhase[phase];
  const pentEdges = [[0,1],[1,2],[2,3],[3,4],[4,0]];

  const phaseCols = ['197,140,60','90,55,180','100,65,200'];
  const ac = `rgba(${phaseCols[phase]},`;

  const textAnchor:  ('middle'|'start'|'end')[] = ['middle','start','start','end','end'];
  const labelOffset: [number,number][] = [[0,-14],[10,-6],[8,16],[-8,16],[-10,-6]];

  return (
    <div
      className={embedded ? 'relative h-full overflow-hidden' : 'relative mt-12 overflow-hidden'}
      style={embedded ? {} : { border: '1px solid rgba(197,160,89,0.1)', borderRadius: 2 }}
    >
      <div
        className="relative"
        style={{ height: embedded ? '100%' : 300, minHeight: 280, background: 'linear-gradient(160deg, #06050e 0%, #0a0716 55%, #060410 100%)' }}
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: `radial-gradient(ellipse 40% 40% at 50% 54%, ${ac}0.07), transparent 72%)` }}
        />

        <svg
          className="absolute inset-0 w-full h-full"
          viewBox="0 0 300 290"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <filter id="agGlow" x="-80%" y="-80%" width="260%" height="260%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
            <filter id="agGlowSoft" x="-120%" y="-120%" width="340%" height="340%">
              <feGaussianBlur stdDeviation="7" result="blur" />
              <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>

          {pentEdges.map(([a, b], i) => (
            <line key={i}
              x1={agents[a].x} y1={agents[a].y}
              x2={agents[b].x} y2={agents[b].y}
              stroke="rgba(197,160,89,0.07)" strokeWidth="0.8"
            />
          ))}

          <AnimatePresence>
            {activeEdges.map(([a, b], i) => (
              <motion.line key={`${phase}-e${i}`}
                x1={agents[a].x} y1={agents[a].y}
                x2={agents[b].x} y2={agents[b].y}
                stroke={`rgba(${agents[b].col},0.3)`}
                strokeWidth="0.8" strokeDasharray="3 5"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                transition={{ duration: 0.5 }}
              />
            ))}
          </AnimatePresence>

          {signals.map((sig, i) => (
            <motion.circle
              key={`${phase}-s${i}`}
              r="3"
              fill={`rgba(${sig.col},0.95)`}
              filter="url(#agGlow)"
              animate={{
                cx: [agents[sig.from].x, agents[sig.to].x],
                cy: [agents[sig.from].y, agents[sig.to].y],
                opacity: [0, 1, 1, 0],
              }}
              transition={{
                duration: 1.8,
                delay: sig.delay,
                repeat: Infinity,
                ease: 'easeInOut',
                times: [0, 0.1, 0.88, 1],
              }}
            />
          ))}

          {agents.map((ag, i) => {
            const active = activeIdx.includes(i);
            return (
              <g key={i}>
                {active && (
                  <motion.circle cx={ag.x} cy={ag.y} r="14"
                    fill="none" stroke={`rgba(${ag.col},0.25)`} strokeWidth="1"
                    animate={{ r: [10, 18, 10], opacity: [0.6, 0, 0.6] }}
                    transition={{ duration: 2.6, delay: i * 0.35, repeat: Infinity }}
                  />
                )}
                <motion.circle cx={ag.x} cy={ag.y} r="9"
                  fill={`rgba(${ag.col},${active ? 0.12 : 0.03})`}
                  stroke={`rgba(${ag.col},${active ? 0.8 : 0.14})`}
                  strokeWidth="1"
                  animate={{ opacity: active ? 1 : 0.35 }}
                  transition={{ duration: 0.7 }}
                />
                <motion.circle cx={ag.x} cy={ag.y} r="3.5"
                  fill={`rgba(${ag.col},${active ? 0.9 : 0.18})`}
                  filter={active ? 'url(#agGlow)' : undefined}
                  animate={{ opacity: active ? [0.75, 1, 0.75] : 0.18 }}
                  transition={{ duration: 2.2, repeat: Infinity }}
                />
                <text
                  x={ag.x + labelOffset[i][0]}
                  y={ag.y + labelOffset[i][1]}
                  textAnchor={textAnchor[i]}
                  fontSize="7"
                  fontFamily="Georgia, serif"
                  fontStyle="italic"
                  fill={`rgba(${ag.col},${active ? 0.8 : 0.22})`}
                >
                  {ag.name[l]}
                </text>
              </g>
            );
          })}

          <AnimatePresence mode="wait">
            <motion.g key={phase}
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              transition={{ duration: 0.5 }}
            >
              {phase === 0 && (
                <>
                  <motion.path
                    d="M150 133 C148 139 142 143 142 150 C142 157 146 163 150 163 C154 163 158 157 158 150 C158 143 152 139 150 133Z"
                    fill={`${ac}0.85)`} filter="url(#agGlow)"
                    animate={{ scaleY: [1,1.06,0.95,1] }}
                    transition={{ duration: 2.2, repeat: Infinity }}
                    style={{ transformOrigin: '150px 158px' }}
                  />
                  <motion.path
                    d="M150 141 C149 145 146 147 146 151 C146 155 148 158 150 158 C152 158 154 155 154 151 C154 147 151 145 150 141Z"
                    fill="rgba(255,235,150,0.75)"
                    animate={{ scaleY: [1,1.1,0.92,1] }}
                    transition={{ duration: 1.5, repeat: Infinity }}
                    style={{ transformOrigin: '150px 158px' }}
                  />
                </>
              )}
              {phase === 1 && (
                <>
                  <rect x="136" y="138" width="28" height="24" rx="2"
                    fill="rgba(12,8,22,0.8)" stroke={`${ac}0.5)`} strokeWidth="0.8" />
                  {[4,10,16].map((dy, i) => (
                    <motion.line key={i}
                      x1="139" x2="161" y1={138+dy} y2={138+dy}
                      stroke={`${ac}${0.7 - i*0.15})`} strokeWidth="1.2" strokeLinecap="round"
                      initial={{ pathLength: 0 }} animate={{ pathLength: [0,1,1,0] }}
                      transition={{ duration: 3, delay: i*0.45, repeat: Infinity, times: [0,0.3,0.85,1] }}
                    />
                  ))}
                </>
              )}
              {phase === 2 && (
                <>
                  <rect x="135" y="135" width="30" height="28" rx="1.5"
                    fill="rgba(12,8,22,0.85)" stroke={`${ac}0.65)`} strokeWidth="0.8" />
                  <line x1="150" y1="137" x2="150" y2="161"
                    stroke={`${ac}0.2)`} strokeWidth="0.7" />
                  {[139,145,151,157].map((y, i) => (
                    <motion.line key={i} x1="137" x2="148" y1={y} y2={y}
                      stroke={`${ac}0.5)`} strokeWidth="0.9" strokeLinecap="round"
                      initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
                      transition={{ duration: 0.5, delay: i*0.2 }}
                    />
                  ))}
                  <motion.circle cx="150" cy="135" r="4.5"
                    fill="rgba(8,5,16,0.9)" stroke={`${ac}0.7)`} strokeWidth="0.8"
                    filter="url(#agGlowSoft)"
                    animate={{ opacity: [0.7,1,0.7] }}
                    transition={{ duration: 2.5, repeat: Infinity }}
                  />
                </>
              )}
            </motion.g>
          </AnimatePresence>
        </svg>
      </div>
    </div>
  );
};

// --- SparkVisual ---
export const SparkVisual = () => {
  const embers = React.useMemo(() =>
    Array.from({ length: 28 }, (_, i) => ({
      x: 41 + (Math.random() - 0.5) * 24,
      delay: Math.random() * 3.5,
      dur: 1.8 + Math.random() * 2.2,
      size: 1.4 + Math.random() * 2.8,
      drift: (Math.random() - 0.5) * 54,
      col: i % 3 === 0 ? 'rgba(255,210,80,0.95)' : i % 3 === 1 ? 'rgba(255,140,40,0.85)' : 'rgba(255,75,25,0.7)',
    })), []);

  return (
    <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
      <div className="absolute inset-0" style={{ background: 'linear-gradient(to bottom, #0a0705 0%, #1a0e06 50%, #2d1204 100%)' }} />
      <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 55% 35% at 50% 82%, rgba(200,80,20,0.45) 0%, transparent 70%)' }} />

      {React.useMemo(() => Array.from({ length: 30 }, (_, i) => ({
        cx: 5 + Math.random() * 90, cy: 5 + Math.random() * 45,
        r: 0.5 + Math.random() * 1, delay: Math.random() * 4,
      })), []).map((s, i) => (
        <motion.div key={i} className="absolute rounded-full"
          style={{ width: s.r * 2, height: s.r * 2, left: `${s.cx}%`, top: `${s.cy}%`, background: 'rgba(255,240,200,0.9)' }}
          animate={{ opacity: [0.3, 1, 0.3] }}
          transition={{ duration: 2 + Math.random() * 3, delay: s.delay, repeat: Infinity, ease: 'easeInOut' }}
        />
      ))}

      {embers.map((e, i) => (
        <motion.div key={i} className="absolute rounded-full"
          style={{ width: e.size, height: e.size, left: `${e.x}%`, bottom: '40%', background: e.col }}
          animate={{ y: [0, -(100 + Math.random() * 90)], x: [0, e.drift], opacity: [1, 0], scale: [1, 0.15] }}
          transition={{ duration: e.dur, delay: e.delay, repeat: Infinity, ease: 'easeOut' }}
        />
      ))}

      <div className="absolute flex items-end justify-center" style={{ bottom: '30%', width: 160, height: 180 }}>
        <motion.div className="absolute rounded-full"
          style={{ width: 90, height: 50, bottom: -6, background: 'rgba(180,70,15,0.7)', filter: 'blur(18px)' }}
          animate={{ opacity: [0.6, 1, 0.6], scaleX: [1, 1.15, 1] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div className="absolute"
          style={{
            width: 78, height: 140, bottom: 0,
            background: 'radial-gradient(ellipse 55% 75% at 50% 92%, rgba(160,55,10,1) 0%, rgba(210,100,20,0.85) 40%, rgba(240,170,45,0.5) 72%, transparent 100%)',
            borderRadius: '48% 48% 28% 28% / 55% 55% 45% 45%',
            filter: 'blur(2.5px)',
          }}
          animate={{ scaleX: [1, 1.06, 0.96, 1.03, 1], scaleY: [1, 0.97, 1.04, 0.98, 1] }}
          transition={{ duration: 2.1, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div className="absolute"
          style={{
            width: 50, height: 108, bottom: 0,
            background: 'radial-gradient(ellipse 55% 78% at 50% 92%, rgba(210,110,15,1) 0%, rgba(245,175,55,0.85) 55%, rgba(255,225,110,0.5) 80%, transparent)',
            borderRadius: '48% 48% 28% 28% / 55% 55% 45% 45%',
            filter: 'blur(1.5px)',
          }}
          animate={{ scaleX: [1, 0.93, 1.07, 0.97, 1], scaleY: [1, 1.05, 0.96, 1.03, 1] }}
          transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div className="absolute"
          style={{
            width: 26, height: 70, bottom: 0,
            background: 'radial-gradient(ellipse 55% 78% at 50% 92%, rgba(255,255,200,1) 0%, rgba(255,230,130,0.9) 60%, transparent)',
            borderRadius: '48% 48% 28% 28% / 55% 55% 45% 45%',
          }}
          animate={{ scaleX: [1, 0.88, 1.12, 0.95, 1] }}
          transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
        />
      </div>

      <svg className="absolute" style={{ bottom: '26%', width: 180 }} viewBox="0 0 180 28" overflow="visible">
        <rect x="25" y="0" width="130" height="10" rx="1" fill="rgba(197,160,89,0.22)" />
        <rect x="15" y="10" width="150" height="6" rx="1" fill="rgba(197,160,89,0.14)" />
        {Array.from({ length: 8 }, (_, i) => {
          const x = 22 + i * 17;
          return <path key={i} d={`M${x} 2 L${x} 8 L${x+7} 8 L${x+7} 2`} stroke="rgba(197,160,89,0.38)" fill="none" strokeWidth="0.7" />;
        })}
        <line x1="60"  y1="16" x2="40"  y2="28" stroke="rgba(197,160,89,0.25)" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="90"  y1="16" x2="90"  y2="28" stroke="rgba(197,160,89,0.25)" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="120" y1="16" x2="140" y2="28" stroke="rgba(197,160,89,0.25)" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    </div>
  );
};

// --- ForgingVisual ---
export const ForgingVisual = () => {
  const stars = React.useMemo(() => [
    { x: 150, y: 55,  r: 3.5 },
    { x: 68,  y: 95,  r: 2.5 },
    { x: 232, y: 95,  r: 2.5 },
    { x: 55,  y: 165, r: 2   },
    { x: 245, y: 165, r: 2   },
    { x: 100, y: 218, r: 2.5 },
    { x: 200, y: 218, r: 2.5 },
    { x: 150, y: 248, r: 3.5 },
  ], []);

  const edges = [
    [0,1],[0,2],[1,3],[2,4],[1,5],[2,6],[3,5],[4,6],[5,7],[6,7],[0,7],[1,2],[3,6],
  ];

  return (
    <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
      <div className="absolute inset-0" style={{ background: 'linear-gradient(160deg, #05050f 0%, #0b0818 50%, #060410 100%)' }} />
      <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 60% 60% at 50% 48%, rgba(80,50,160,0.14) 0%, transparent 70%)' }} />

      {React.useMemo(() => Array.from({ length: 40 }, (_, i) => ({
        cx: Math.random() * 100, cy: Math.random() * 100, r: 0.4 + Math.random() * 0.8, d: Math.random() * 5,
      })), []).map((s, i) => (
        <motion.div key={i} className="absolute rounded-full"
          style={{ width: s.r * 2, height: s.r * 2, left: `${s.cx}%`, top: `${s.cy}%`, background: 'rgba(220,210,255,0.7)' }}
          animate={{ opacity: [0.2, 0.9, 0.2] }}
          transition={{ duration: 2 + Math.random() * 4, delay: s.d, repeat: Infinity }}
        />
      ))}

      <svg className="absolute inset-0 w-full h-full" viewBox="0 0 300 300" preserveAspectRatio="xMidYMid meet">
        <defs>
          <filter id="starGlow">
            <feGaussianBlur stdDeviation="2" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>

        {edges.map(([a, b], i) => (
          <motion.line key={i}
            x1={stars[a].x} y1={stars[a].y} x2={stars[b].x} y2={stars[b].y}
            stroke="rgba(180,160,255,0.2)" strokeWidth="0.7"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 1.2, delay: 0.3 + i * 0.25, ease: 'easeInOut' }}
          />
        ))}

        <motion.path
          d={`M${stars[0].x} ${stars[0].y} C 80 130, 220 130, ${stars[7].x} ${stars[7].y}`}
          fill="none" stroke="rgba(197,160,89,0.5)" strokeWidth="0.9" strokeDasharray="3 5"
          initial={{ pathLength: 0 }} animate={{ pathLength: [0, 1, 1, 0] }}
          transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut', times: [0, 0.4, 0.8, 1] }}
        />

        {stars.map((s, i) => (
          <g key={i}>
            <motion.circle cx={s.x} cy={s.y} r={s.r * 2.2}
              fill="rgba(197,160,89,0.07)"
              animate={{ r: [s.r * 2, s.r * 3.5, s.r * 2] }}
              transition={{ duration: 2 + i * 0.4, repeat: Infinity, ease: 'easeInOut' }}
            />
            <motion.circle cx={s.x} cy={s.y} r={s.r}
              fill="rgba(230,215,255,0.95)" filter="url(#starGlow)"
              animate={{ opacity: [0.7, 1, 0.7], r: [s.r, s.r * 1.25, s.r] }}
              transition={{ duration: 1.8 + i * 0.3, delay: i * 0.2, repeat: Infinity, ease: 'easeInOut' }}
            />
          </g>
        ))}

        <motion.text x={stars[0].x} y={stars[0].y - 9} textAnchor="middle"
          fontSize="7" fill="rgba(197,160,89,0.6)" fontFamily="monospace" letterSpacing="0.15em"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.8 }}>
          PREMISSA
        </motion.text>
        <motion.text x={stars[7].x} y={stars[7].y + 14} textAnchor="middle"
          fontSize="7" fill="rgba(197,160,89,0.6)" fontFamily="monospace" letterSpacing="0.15em"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 4.5 }}>
          CAPÍTULO
        </motion.text>
      </svg>
    </div>
  );
};

// --- ArtifactVisual ---
export const ArtifactVisual = () => {
  const textLines = [
    { x1: 88, x2: 195, y: 122 },
    { x1: 88, x2: 210, y: 133 },
    { x1: 88, x2: 200, y: 144 },
    { x1: 88, x2: 185, y: 155 },
    { x1: 88, x2: 205, y: 166 },
    { x1: 88, x2: 170, y: 177 },
  ];

  return (
    <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
      <div className="absolute inset-0" style={{ background: 'linear-gradient(150deg, #0e0b07 0%, #130f08 50%, #0a0805 100%)' }} />
      <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 55% 55% at 50% 50%, rgba(197,140,40,0.11) 0%, transparent 70%)' }} />

      <svg className="absolute inset-0 w-full h-full" viewBox="0 0 300 300" preserveAspectRatio="xMidYMid meet">
        <defs>
          <filter id="tomoGlow">
            <feGaussianBlur stdDeviation="2.5" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          <linearGradient id="scrollGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="rgba(120,90,50,0.6)" />
            <stop offset="15%" stopColor="rgba(197,155,80,0.25)" />
            <stop offset="50%" stopColor="rgba(197,155,80,0.12)" />
            <stop offset="85%" stopColor="rgba(197,155,80,0.25)" />
            <stop offset="100%" stopColor="rgba(120,90,50,0.6)" />
          </linearGradient>
        </defs>

        <motion.rect x="72" y="88" width="156" height="128" rx="3"
          fill="url(#scrollGrad)" stroke="rgba(197,155,80,0.4)" strokeWidth="1"
          initial={{ opacity: 0, scaleY: 0.7 }} animate={{ opacity: 1, scaleY: 1 }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          style={{ transformOrigin: '150px 152px' }}
        />

        <motion.line x1="150" y1="90" x2="150" y2="214"
          stroke="rgba(197,155,80,0.3)" strokeWidth="0.8"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5, delay: 0.6 }}
        />

        <motion.path d="M 72 92 Q 60 92 60 100 Q 60 108 72 108"
          fill="rgba(100,70,30,0.5)" stroke="rgba(197,155,80,0.35)" strokeWidth="0.8"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }}
        />
        <motion.path d="M 228 92 Q 240 92 240 100 Q 240 108 228 108"
          fill="rgba(100,70,30,0.5)" stroke="rgba(197,155,80,0.35)" strokeWidth="0.8"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.75 }}
        />
        <motion.path d="M 72 208 Q 60 208 60 200 Q 60 192 72 192"
          fill="rgba(100,70,30,0.5)" stroke="rgba(197,155,80,0.35)" strokeWidth="0.8"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.78 }}
        />
        <motion.path d="M 228 208 Q 240 208 240 200 Q 240 192 228 192"
          fill="rgba(100,70,30,0.5)" stroke="rgba(197,155,80,0.35)" strokeWidth="0.8"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }}
        />

        <motion.rect x="82" y="96" width="68" height="1.5" rx="0.5"
          fill="rgba(197,155,80,0.55)"
          initial={{ scaleX: 0, originX: '82px' }} animate={{ scaleX: 1 }}
          transition={{ duration: 0.8, delay: 1.0 }}
        />
        <motion.rect x="152" y="96" width="66" height="1.5" rx="0.5"
          fill="rgba(197,155,80,0.55)"
          initial={{ scaleX: 0, originX: '218px' }} animate={{ scaleX: 1 }}
          style={{ transformOrigin: '218px 96.75px' }}
          transition={{ duration: 0.8, delay: 1.0 }}
        />

        <motion.circle cx="150" cy="108" r="9"
          fill="rgba(10,8,4,0.9)" stroke="rgba(197,155,80,0.7)" strokeWidth="1"
          filter="url(#tomoGlow)"
          initial={{ scale: 0 }} animate={{ scale: 1 }}
          style={{ transformOrigin: '150px 108px' }}
          transition={{ type: 'spring', stiffness: 200, damping: 18, delay: 1.2 }}
        />
        <motion.path d="M150 101 L152 106 L157 106 L153 109 L155 114 L150 111 L145 114 L147 109 L143 106 L148 106 Z"
          fill="rgba(197,155,80,0.8)"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.5 }}
        />

        {textLines.map((l, i) => (
          <motion.line key={i}
            x1={l.x1} y1={l.y} x2={l.x2} y2={l.y}
            stroke="rgba(220,195,140,0.45)" strokeWidth="0.9" strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.9, delay: 1.8 + i * 0.35, ease: 'easeOut' }}
          />
        ))}

        {textLines.map((l, i) => (
          <motion.line key={`r${i}`}
            x1={l.x1 + 68} y1={l.y} x2={Math.min(l.x2 + 62, 218)} y2={l.y}
            stroke="rgba(220,195,140,0.3)" strokeWidth="0.9" strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.9, delay: 2.1 + i * 0.35, ease: 'easeOut' }}
          />
        ))}

        {[[82,96],[228,96],[82,212],[228,212]].map(([cx,cy], i) => (
          <motion.circle key={i} cx={cx} cy={cy} r="2.5"
            fill="rgba(197,155,80,0.6)" filter="url(#tomoGlow)"
            initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }}
            style={{ transformOrigin: `${cx}px ${cy}px` }}
            transition={{ delay: 0.9 + i * 0.1, type: 'spring', stiffness: 250 }}
          />
        ))}

        <motion.path
          d="M75 86 L80 86 L80 82 L88 82 L88 86 L96 86 L96 82 L104 82 L104 86 L112 86 L112 82 L120 82 L120 86"
          fill="none" stroke="rgba(197,155,80,0.2)" strokeWidth="0.7"
          initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
          transition={{ duration: 1.5, delay: 0.3 }}
        />
      </svg>

      <motion.div className="absolute rounded-full"
        style={{ width: 160, height: 100, background: 'rgba(197,140,40,0.12)', filter: 'blur(40px)', top: '30%' }}
        animate={{ opacity: [0.5, 1, 0.5] }}
        transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }}
      />
    </div>
  );
};
