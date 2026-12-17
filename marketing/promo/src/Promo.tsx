import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {FontAwesomeIcon} from '@fortawesome/react-fontawesome';
import {
  faArrowsRotate,
  faBicycle,
  faBottleWater,
  faChildReaching,
  faDroplet,
  faEuroSign,
  faFaucetDrip,
  faFutbol,
  faLeaf,
  faLocationCrosshairs,
  faMagnifyingGlass,
  faParking,
  faRestroom,
  type IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/800.css';
import wordsJson from './promo-words.json';
import italyJson from './italy-paths.json';

const ITALY = italyJson as {width: number; height: number; paths: string[]};

// ---------------------------------------------------------------------------
// Fontanelle Italia promo (45s, Italian).
// Palette taken from fontanelleitalia.com (dark "aqua" theme):
// navy #06102E→#0A1B47, cards #12275E, primary cyan #00BAFE, ice text
// #D8F1FF, muted #A9C6E8. Category colors match the site markers:
// fontanelle lime green, bagni pink, parcheggi bici blue, parchi amber.
// Timing: every animation cues off a spoken word in promo-words.json
// (faster-whisper, Italian), the voice is the clock, as in the prototype.
// ---------------------------------------------------------------------------
type Word = {text: string; start: number; end: number};
const WORDS = wordsJson as Word[];
const FPS = 30;
const DURATION = 1350; // 45s

const cue = (word: string, occurrence = 0): number => {
  const hits = WORDS.filter((w) => w.text === word);
  const hit = hits[Math.min(occurrence, hits.length - 1)];
  return hit ? Math.round(hit.start * FPS) : 0;
};

const NAVY = '#06102e';
const CARD = 'rgba(18,39,94,0.88)';
const CARD_BORDER = 'rgba(0,186,254,0.22)';
const CYAN = '#00bafe';
const ICE = '#d8f1ff';
const MUTED = '#a9c6e8';
const GREEN = '#7ed957';
const PINK = '#f472b6';
const BLUE = '#4da3ff';
const AMBER = '#fbbf24';
const SANS = "Inter, 'Noto Sans', sans-serif";

const useEnter = (cueFrame: number, anticipate = 3) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return spring({
    frame: frame - (cueFrame - anticipate),
    fps,
    config: {damping: 200, stiffness: 170, mass: 0.9},
  });
};

const rise = (p: number, dist = 28): React.CSSProperties => ({
  opacity: p,
  transform: `translateY(${(1 - p) * dist}px)`,
});

const Eyebrow: React.FC<{children: React.ReactNode}> = ({children}) => (
  <div
    style={{
      fontSize: 16,
      fontWeight: 800,
      letterSpacing: 3.5,
      textTransform: 'uppercase',
      color: CYAN,
    }}
  >
    {children}
  </div>
);

// ---------------------------------------------------------------- background
const Background: React.FC = () => {
  const frame = useCurrentFrame();
  const bubbles = Array.from({length: 26}, (_, i) => {
    const x = (i * 173) % 1280;
    const speed = 0.35 + ((i * 37) % 10) / 18;
    const y = 760 - ((frame * speed + i * 97) % 820);
    const r = 3 + ((i * 53) % 9);
    return {x, y, r, o: 0.05 + ((i * 29) % 10) / 90};
  });
  const waveX = -(frame % 240);
  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(180deg, #0a1b47 0%, ${NAVY} 62%, #040b22 100%)`,
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage:
            'radial-gradient(rgba(0,186,254,0.07) 1.3px, transparent 1.3px)',
          backgroundSize: '30px 30px',
        }}
      />
      <div
        style={{
          position: 'absolute',
          right: -160,
          top: -220,
          width: 620,
          height: 620,
          borderRadius: '50%',
          background:
            'radial-gradient(circle, rgba(0,186,254,0.20) 0%, transparent 65%)',
        }}
      />
      {bubbles.map((b, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: b.x,
            top: b.y,
            width: b.r * 2,
            height: b.r * 2,
            borderRadius: '50%',
            border: `1.5px solid rgba(0,186,254,${b.o + 0.08})`,
            background: `rgba(0,186,254,${b.o})`,
          }}
        />
      ))}
      {/* animated waves along the bottom */}
      <svg
        width={1760}
        height={150}
        style={{position: 'absolute', left: waveX, bottom: -38, opacity: 0.5}}
      >
        <path
          d="M0,70 C120,30 240,110 360,70 C480,30 600,110 720,70 C840,30 960,110 1080,70 C1200,30 1320,110 1440,70 C1560,30 1680,110 1800,70 L1800,150 L0,150 Z"
          fill="rgba(0,186,254,0.13)"
        />
        <path
          d="M0,95 C120,60 240,130 360,95 C480,60 600,130 720,95 C840,60 960,130 1080,95 C1200,60 1320,130 1440,95 C1560,60 1680,130 1800,95 L1800,150 L0,150 Z"
          fill="rgba(0,186,254,0.16)"
        />
      </svg>
      <div
        style={{
          position: 'absolute',
          left: 0,
          bottom: 0,
          height: 4,
          width: `${(frame / DURATION) * 100}%`,
          background: CYAN,
        }}
      />
    </AbsoluteFill>
  );
};

// --------------------------------------------------------------------- pins
const Pin: React.FC<{
  x: number;
  y: number;
  color: string;
  icon: IconDefinition;
  cueFrame: number;
  size?: number;
}> = ({x, y, color, icon, cueFrame, size = 46}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const drop = spring({
    frame: frame - cueFrame,
    fps,
    config: {damping: 11, stiffness: 190, mass: 0.8},
  });
  const bob = Math.sin(frame / 16 + x) * 3;
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        opacity: Math.min(1, drop * 1.6),
        transform: `translateY(${(1 - drop) * -90 + bob}px) scale(${0.6 + drop * 0.4})`,
        filter: 'drop-shadow(0 10px 14px rgba(0,0,0,0.45))',
      }}
    >
      <div
        style={{
          width: size,
          height: size,
          borderRadius: '50% 50% 50% 6px',
          transform: 'rotate(-45deg)',
          background: '#0a1730',
          border: `3px solid ${color}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div style={{transform: 'rotate(45deg)', color, fontSize: size * 0.44}}>
          <FontAwesomeIcon icon={icon} />
        </div>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------- map card
const MapCard: React.FC<{
  width: number;
  height: number;
  searchText?: string;
  searchFrom?: number;
  searchTo?: number;
  showFilters?: boolean;
  geoCue?: number;
  filterCue?: number;
  filterCount?: number;
  pinBase: number;
}> = ({
  width,
  height,
  searchText = 'Cerca un luogo...',
  searchFrom,
  searchTo,
  showFilters,
  geoCue,
  filterCue,
  filterCount = 4,
  pinBase,
}) => {
  const frame = useCurrentFrame();
  const typed =
    searchFrom !== undefined && searchTo !== undefined
      ? searchText.slice(
          0,
          Math.floor(
            interpolate(frame, [searchFrom, searchTo], [0, searchText.length], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            }),
          ),
        )
      : searchText;
  const geoPulse =
    geoCue !== undefined && frame >= geoCue
      ? 1 + Math.sin((frame - geoCue) / 6) * 0.14
      : 1;
  const filters: {icon: IconDefinition; color: string}[] = [
    {icon: faFaucetDrip, color: GREEN},
    {icon: faRestroom, color: PINK},
    {icon: faParking, color: BLUE},
    {icon: faFutbol, color: AMBER},
  ];
  return (
    <div
      style={{
        width,
        height,
        borderRadius: 30,
        overflow: 'hidden',
        position: 'relative',
        background: 'linear-gradient(155deg,#26331f,#1d2a24 55%,#16283a)',
        border: `1px solid ${CARD_BORDER}`,
        boxShadow: '0 44px 90px rgba(0,0,0,0.55)',
      }}
    >
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 560 460"
        preserveAspectRatio="none"
        style={{position: 'absolute', inset: 0}}
      >
        <rect x="350" y="40" width="170" height="110" rx="22" fill="rgba(126,217,87,0.14)" />
        <rect x="30" y="300" width="150" height="100" rx="22" fill="rgba(126,217,87,0.10)" />
        <rect x="150" y="60" width="110" height="75" rx="16" fill="rgba(255,255,255,0.05)" />
        {[
          'M-20,120 C140,90 300,180 580,130',
          'M-20,270 C170,235 340,330 580,285',
          'M110,-20 C140,140 90,300 150,480',
          'M320,-20 C290,130 370,290 320,480',
          'M470,-20 C440,110 510,280 460,480',
        ].map((d) => (
          <path key={d} d={d} fill="none" stroke="rgba(216,241,255,0.20)" strokeWidth="9" strokeLinecap="round" />
        ))}
        <path d="M-20,395 C190,360 380,420 580,380" fill="none" stroke="rgba(0,186,254,0.55)" strokeWidth="12" strokeLinecap="round" />
      </svg>

      {/* search bar, like the site */}
      <div
        style={{
          position: 'absolute',
          top: 20,
          left: 20,
          right: showFilters ? 92 : 20,
          height: 54,
          borderRadius: 16,
          background: 'rgba(6,16,46,0.92)',
          display: 'flex',
          alignItems: 'center',
          overflow: 'hidden',
          boxShadow: '0 14px 30px rgba(0,0,0,0.4)',
        }}
      >
        <div style={{flex: 1, padding: '0 18px', fontSize: 21, color: typed ? ICE : MUTED, fontWeight: 600}}>
          {typed}
          {searchFrom !== undefined && frame >= searchFrom && frame < (searchTo ?? 0) + 20 && (
            <span style={{color: CYAN}}>▌</span>
          )}
        </div>
        <div
          style={{
            width: 64,
            alignSelf: 'stretch',
            background: CYAN,
            color: '#042e49',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 22,
          }}
        >
          <FontAwesomeIcon icon={faMagnifyingGlass} />
        </div>
      </div>

      {showFilters && (
        <div
          style={{
            position: 'absolute',
            top: 20,
            right: 18,
            background: 'rgba(6,16,46,0.92)',
            borderRadius: 999,
            padding: 8,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            boxShadow: '0 14px 30px rgba(0,0,0,0.4)',
          }}
        >
          {filters.map((f, i) => {
            const active =
              filterCue !== undefined && i < filterCount && frame >= filterCue + i * 9;
            return (
              <div
                key={i}
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 14,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 21,
                  background: active ? CYAN : 'transparent',
                  color: active ? '#042e49' : '#ffffff',
                  transform: `scale(${active ? 1.06 : 1})`,
                }}
              >
                <FontAwesomeIcon icon={f.icon} />
              </div>
            );
          })}
        </div>
      )}

      <Pin x={width * 0.2} y={height * 0.34} color={GREEN} icon={faFaucetDrip} cueFrame={pinBase} />
      <Pin x={width * 0.46} y={height * 0.52} color={GREEN} icon={faFaucetDrip} cueFrame={pinBase + 8} size={56} />
      <Pin x={width * 0.68} y={height * 0.3} color={PINK} icon={faRestroom} cueFrame={pinBase + 16} />
      <Pin x={width * 0.58} y={height * 0.72} color={BLUE} icon={faParking} cueFrame={pinBase + 24} />
      <Pin x={width * 0.3} y={height * 0.68} color={AMBER} icon={faFutbol} cueFrame={pinBase + 32} />

      {/* geolocation button */}
      <div
        style={{
          position: 'absolute',
          right: 22,
          bottom: 22,
          width: 58,
          height: 58,
          borderRadius: '50%',
          background: CYAN,
          color: '#042e49',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 26,
          transform: `scale(${geoPulse})`,
          boxShadow: '0 14px 30px rgba(0,186,254,0.45)',
        }}
      >
        <FontAwesomeIcon icon={faLocationCrosshairs} />
      </div>
      {geoCue !== undefined && frame >= geoCue && (
        <div
          style={{
            position: 'absolute',
            right: 22 + 29 - ((frame - geoCue) % 45) * 1.6,
            bottom: 22 + 29 - ((frame - geoCue) % 45) * 1.6,
            width: ((frame - geoCue) % 45) * 3.2,
            height: ((frame - geoCue) % 45) * 3.2,
            borderRadius: '50%',
            border: `3px solid rgba(0,186,254,${0.7 - ((frame - geoCue) % 45) / 70})`,
          }}
        />
      )}
    </div>
  );
};

// ------------------------------------------------------------------- scene 1
const HookChip: React.FC<{icon: IconDefinition; label: string; color: string; cueFrame: number}> = ({
  icon,
  label,
  color,
  cueFrame,
}) => {
  const p = useEnter(cueFrame);
  return (
    <div
      style={{
        ...rise(p, 20),
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        background: CARD,
        border: `1.5px solid ${color}`,
        borderRadius: 999,
        padding: '12px 22px',
        fontSize: 25,
        fontWeight: 700,
        color: ICE,
      }}
    >
      <span style={{color, fontSize: 26}}>
        <FontAwesomeIcon icon={icon} />
      </span>
      {label}
    </div>
  );
};

const Scene1: React.FC = () => {
  const frame = useCurrentFrame();
  const headP = useEnter(cue('sete'));
  const subP = useEnter(cue('vicina', 0));
  const cardP = useEnter(6);
  const floatY = Math.sin(frame / 26) * 7;
  return (
    <AbsoluteFill style={{flexDirection: 'row', alignItems: 'center', padding: '0 76px 70px', gap: 52}}>
      <div style={{width: 560}}>
        <div style={rise(headP)}>
          <Eyebrow>Acqua potabile gratuita in Italia</Eyebrow>
          <div style={{fontSize: 92, fontWeight: 800, letterSpacing: -2, lineHeight: 1.02, marginTop: 16, color: '#ffffff'}}>
            Hai <span style={{color: CYAN}}>sete?</span>
          </div>
        </div>
        <div style={{display: 'flex', flexWrap: 'wrap', gap: 14, marginTop: 34}}>
          <HookChip icon={faDroplet} label="Sete" color={CYAN} cueFrame={cue('sete')} />
          <HookChip icon={faBicycle} label="In bici" color={BLUE} cueFrame={cue('imbici')} />
          <HookChip icon={faChildReaching} label="Con i bambini" color={AMBER} cueFrame={cue('bambini')} />
        </div>
        <div style={{...rise(subP), fontSize: 32, lineHeight: 1.35, color: MUTED, marginTop: 38, fontWeight: 600}}>
          L&apos;acqua gratuita è{' '}
          <span style={{color: ICE}}>più vicina</span> di quanto pensi.
        </div>
      </div>
      <div
        style={{
          opacity: cardP,
          transform: `perspective(1200px) rotateY(-8deg) rotateX(3deg) translateY(${(1 - cardP) * 70 + floatY}px)`,
        }}
      >
        <MapCard width={520} height={500} pinBase={cue('bambini')} />
      </div>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------- scene 2
// The core promise, water only: 71,269 fountains + refill your bottle.
const Scene2: React.FC = () => {
  const frame = useCurrentFrame();
  const headP = useEnter(cue('fontanelle', 0));
  const subP = useEnter(cue('riempire'));
  const bottleP = useEnter(cue('mostra'));
  const total = Math.round(
    interpolate(frame, [cue('oltre'), cue('fontanelle', 1)], [0, 71269], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }),
  );
  const fillProgress = interpolate(
    frame,
    [cue('riempire'), cue('ovunque', 0) + 14],
    [0, 1],
    {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.bezier(0.16, 1, 0.3, 1),
    },
  );
  const fill = 0.12 + fillProgress * 0.8;
  const levelY = 300 * (1 - fill);
  const sloshAmp =
    frame < cue('riempire')
      ? 1.5
      : 2 + 5 * Math.sin(Math.min(1, fillProgress) * Math.PI);
  const surfacePoints = Array.from({length: 15}, (_, i) => {
    const x = i * 12;
    const y = levelY + Math.sin(x / 24 + frame / 5.5) * sloshAmp;
    return `${i === 0 ? 'M' : 'L'}${x},${y.toFixed(1)}`;
  }).join(' ');
  const waterPath = `${surfacePoints} L168,300 L0,300 Z`;
  const bubblesInBottle = Array.from({length: 12}, (_, i) => {
    const x = 18 + ((i * 47) % 132);
    const riseSpan = Math.max(30, 292 - levelY);
    const y = 292 - ((frame * (0.9 + (i % 4) * 0.35) + i * 53) % riseSpan);
    return {x, y, r: 2.5 + (i % 3) * 1.6, o: 0.25 + (i % 4) * 0.12};
  });
  const dropY = ((frame - cue('riempire')) % 26) * 3.2;
  const dropping = frame >= cue('riempire') && frame <= cue('ovunque', 0) + 10;
  return (
    <AbsoluteFill style={{flexDirection: 'row', alignItems: 'center', padding: '0 76px 70px', gap: 64}}>
      <div style={{width: 600}}>
        <div style={rise(headP)}>
          <Eyebrow>Il cuore di Fontanelle Italia</Eyebrow>
          <div style={{fontSize: 64, fontWeight: 800, letterSpacing: -1.5, marginTop: 14, color: '#ffffff', lineHeight: 1.08}}>
            Oltre{' '}
            <span style={{color: GREEN, fontVariantNumeric: 'tabular-nums'}}>
              {total.toLocaleString('it-IT')}
            </span>
            <br />
            fontanelle
          </div>
        </div>
        <div style={{...rise(subP), fontSize: 31, color: MUTED, marginTop: 30, lineHeight: 1.4, fontWeight: 600}}>
          per <span style={{color: ICE}}>riempire la borraccia</span>
          <br />
          ovunque tu sia
        </div>
        <div style={{display: 'flex', gap: 14, marginTop: 36}}>
          <HookChip icon={faDroplet} label="Acqua potabile" color={GREEN} cueFrame={cue('fontanelle', 1)} />
          <HookChip icon={faEuroSign} label="Gratuita" color={CYAN} cueFrame={cue('riempire')} />
        </div>
      </div>

      {/* bottle refilling under a faucet */}
      <div
        style={{
          ...rise(bottleP, 50),
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        <div style={{color: GREEN, fontSize: 92, filter: 'drop-shadow(0 16px 24px rgba(0,0,0,0.45))'}}>
          <FontAwesomeIcon icon={faFaucetDrip} />
        </div>
        <div style={{height: 92, position: 'relative', width: 30, transform: 'translateX(36px)'}}>
          {dropping && (
            <div
              style={{
                position: 'absolute',
                left: 6,
                top: dropY,
                color: CYAN,
                fontSize: 26,
                opacity: 1 - dropY / 95,
              }}
            >
              <FontAwesomeIcon icon={faDroplet} />
            </div>
          )}
        </div>
        <div style={{width: 62, height: 26, borderRadius: '8px 8px 0 0', background: ICE, marginBottom: -4}} />
        <div
          style={{
            width: 168,
            height: 300,
            borderRadius: '34px 34px 44px 44px',
            border: `4px solid ${ICE}`,
            position: 'relative',
            overflow: 'hidden',
            background: 'rgba(216,241,255,0.06)',
            boxShadow: '0 36px 70px rgba(0,0,0,0.5)',
          }}
        >
          <svg
            width={168}
            height={300}
            viewBox="0 0 168 300"
            style={{position: 'absolute', inset: 0}}
          >
            <defs>
              <linearGradient id="bottleWater" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={CYAN} />
                <stop offset="100%" stopColor="#0077b6" />
              </linearGradient>
            </defs>
            <path d={waterPath} fill="url(#bottleWater)" />
            {bubblesInBottle.map((b, i) => (
              <circle
                key={i}
                cx={b.x}
                cy={b.y}
                r={b.r}
                fill={`rgba(255,255,255,${b.o})`}
              />
            ))}
          </svg>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 30,
              fontWeight: 800,
              color: '#ffffff',
              textShadow: '0 2px 12px rgba(0,0,0,0.55)',
            }}
          >
            {Math.round(fill * 100)}%
          </div>
        </div>
        <div style={{marginTop: 20, fontSize: 21, fontWeight: 700, color: MUTED, letterSpacing: 2, textTransform: 'uppercase'}}>
          la tua borraccia
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------- scene 3
const Step: React.FC<{n: number; title: string; sub: string; cueFrame: number}> = ({
  n,
  title,
  sub,
  cueFrame,
}) => {
  const frame = useCurrentFrame();
  const p = useEnter(cueFrame);
  const active = frame >= cueFrame;
  return (
    <div style={{...rise(p, 24), display: 'flex', gap: 20, alignItems: 'flex-start'}}>
      <div
        style={{
          width: 58,
          height: 58,
          borderRadius: '50%',
          flexShrink: 0,
          background: active ? CYAN : CARD,
          border: `2px solid ${CYAN}`,
          color: active ? '#042e49' : CYAN,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 27,
          fontWeight: 800,
          transform: `scale(${0.7 + p * 0.3})`,
        }}
      >
        {n}
      </div>
      <div>
        <div style={{fontSize: 36, fontWeight: 800, color: '#ffffff'}}>{title}</div>
        <div style={{fontSize: 22, color: MUTED, marginTop: 4, lineHeight: 1.35}}>{sub}</div>
      </div>
    </div>
  );
};

const Scene3: React.FC = () => {
  const headP = useEnter(cue('apri', 0));
  return (
    <AbsoluteFill style={{flexDirection: 'row', alignItems: 'center', padding: '0 76px 70px', gap: 60}}>
      <div style={{width: 520}}>
        <div style={rise(headP)}>
          <Eyebrow>Come funziona</Eyebrow>
          <div style={{fontSize: 56, fontWeight: 800, letterSpacing: -1.5, marginTop: 12, color: '#ffffff', lineHeight: 1.08}}>
            Tre passi e
            <br />
            <span style={{color: CYAN}}>bevi gratis</span>
          </div>
        </div>
        <div style={{display: 'flex', flexDirection: 'column', gap: 34, marginTop: 44}}>
          <Step n={1} title="Apri la mappa" sub="tutte le fontanelle, subito visibili" cueFrame={cue('apri', 0)} />
          <Step n={2} title="Cerca la tua zona" sub="città, comune o via, oppure usa la posizione" cueFrame={cue('cerca')} />
          <Step n={3} title="Trova la più vicina" sub="la fontanella a pochi passi da te" cueFrame={cue('trova', 0)} />
        </div>
      </div>
      <MapCard
        width={540}
        height={520}
        searchText="Milano"
        searchFrom={cue('cerca')}
        searchTo={cue('citta')}
        showFilters
        geoCue={cue('posizione')}
        filterCue={cue('trova', 0)}
        filterCount={1}
        pinBase={cue('mappa', 0)}
      />
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------- scene 4
// Explicit transition: the other POIs are a bonus on the same map.
const CategoryCard: React.FC<{
  icon: IconDefinition;
  color: string;
  count: string;
  label: string;
  sub: string;
  cueFrame: number;
}> = ({icon, color, count, label, sub, cueFrame}) => {
  const p = useEnter(cueFrame);
  return (
    <div
      style={{
        ...rise(p, 44),
        flex: 1,
        background: CARD,
        border: `1px solid ${CARD_BORDER}`,
        borderRadius: 28,
        padding: '30px 24px 26px',
        textAlign: 'center',
        boxShadow: '0 30px 60px rgba(0,0,0,0.4)',
      }}
    >
      <div
        style={{
          width: 84,
          height: 84,
          margin: '0 auto',
          borderRadius: '50%',
          background: `${color}26`,
          border: `2.5px solid ${color}`,
          color,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 38,
          transform: `scale(${0.6 + p * 0.4})`,
        }}
      >
        <FontAwesomeIcon icon={icon} />
      </div>
      <div style={{fontSize: 44, fontWeight: 800, color: '#ffffff', marginTop: 18, fontVariantNumeric: 'tabular-nums'}}>
        {count}
      </div>
      <div style={{fontSize: 25, fontWeight: 700, color: ICE, marginTop: 4}}>{label}</div>
      <div style={{fontSize: 18, color: MUTED, marginTop: 6, lineHeight: 1.3}}>{sub}</div>
    </div>
  );
};

const Scene4: React.FC = () => {
  const headP = useEnter(cue('solo'));
  const audienceP = useEnter(cue('pensati'));
  return (
    <AbsoluteFill style={{padding: '52px 76px 96px', alignItems: 'center'}}>
      <div style={{...rise(headP), textAlign: 'center'}}>
        <Eyebrow>Sulla stessa mappa</Eyebrow>
        <div style={{fontSize: 58, fontWeight: 800, letterSpacing: -1.5, marginTop: 12, color: '#ffffff'}}>
          E <span style={{color: CYAN}}>non solo acqua</span>
        </div>
        <div style={{fontSize: 24, color: MUTED, marginTop: 10, fontWeight: 600}}>
          altri servizi utili quando sei in giro
        </div>
      </div>
      <div style={{display: 'flex', gap: 24, width: '100%', marginTop: 40}}>
        <CategoryCard icon={faRestroom} color={PINK} count="8.515" label="Bagni pubblici" sub="servizi igienici" cueFrame={cue('bagni')} />
        <CategoryCard icon={faParking} color={BLUE} count="18.079" label="Parcheggi bici" sub="posti sicuri per biciclette" cueFrame={cue('parcheggi')} />
        <CategoryCard icon={faFutbol} color={AMBER} count="24.349" label="Parchi giochi" sub="aree per bambini" cueFrame={cue('parchi')} />
      </div>
      <div style={{...rise(audienceP, 20), display: 'flex', gap: 14, marginTop: 36, alignItems: 'center'}}>
        <span style={{fontSize: 22, color: MUTED, fontWeight: 600}}>Pensati per</span>
        <HookChip icon={faBicycle} label="Ciclisti" color={BLUE} cueFrame={cue('ciclisti')} />
        <HookChip icon={faChildReaching} label="Famiglie" color={AMBER} cueFrame={cue('famiglie')} />
      </div>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------- scene 5
const BenefitRow: React.FC<{icon: IconDefinition; color: string; title: string; sub: string; cueFrame: number; spin?: boolean}> = ({
  icon,
  color,
  title,
  sub,
  cueFrame,
  spin,
}) => {
  const frame = useCurrentFrame();
  const p = useEnter(cueFrame);
  const rotation = spin
    ? interpolate(frame, [cueFrame, cueFrame + 42], [0, 360], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      })
    : 0;
  return (
    <div
      style={{
        ...rise(p, 26),
        display: 'flex',
        alignItems: 'center',
        gap: 20,
        background: CARD,
        border: `1px solid ${CARD_BORDER}`,
        borderRadius: 22,
        padding: '18px 24px',
      }}
    >
      <div
        style={{
          width: 62,
          height: 62,
          borderRadius: '50%',
          background: `${color}26`,
          border: `2.5px solid ${color}`,
          color,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 28,
          flexShrink: 0,
          transform: `rotate(${rotation}deg) scale(${0.7 + p * 0.3})`,
        }}
      >
        <FontAwesomeIcon icon={icon} />
      </div>
      <div>
        <div style={{fontSize: 29, fontWeight: 800, color: '#ffffff'}}>{title}</div>
        <div style={{fontSize: 20, color: MUTED, marginTop: 2}}>{sub}</div>
      </div>
    </div>
  );
};

const Scene5: React.FC = () => {
  const frame = useCurrentFrame();
  const headP = useEnter(cue('gratis', 0));
  const dots: {x: number; y: number}[] = [];
  for (let y = 8; y < ITALY.height; y += 15) {
    for (let x = 8; x < ITALY.width; x += 15) dots.push({x, y});
  }
  return (
    <AbsoluteFill style={{flexDirection: 'row', alignItems: 'center', padding: '0 76px 70px', gap: 48}}>
      <div style={{width: 590}}>
        <div style={rise(headP)}>
          <Eyebrow>Perché usarla</Eyebrow>
          <div style={{fontSize: 54, fontWeight: 800, letterSpacing: -1.5, marginTop: 12, color: '#ffffff', lineHeight: 1.1}}>
            Gratis, sostenibile,
            <br />
            <span style={{color: CYAN}}>sempre aggiornata</span>
          </div>
        </div>
        <div style={{display: 'flex', flexDirection: 'column', gap: 18, marginTop: 38}}>
          <BenefitRow icon={faEuroSign} color={GREEN} title="È gratis" sub="senza spendere un centesimo" cueFrame={cue('gratis', 0)} />
          <BenefitRow icon={faLeaf} color={GREEN} title="Meno plastica" sub="riempi la borraccia, non comprare bottiglie" cueFrame={cue('plastica')} />
          <BenefitRow icon={faArrowsRotate} color={CYAN} title="Dati OpenStreetMap" sub="aggiornati costantemente dalla community" cueFrame={cue('aggiornati')} spin />
        </div>
      </div>
      <div style={{flex: 1, display: 'flex', justifyContent: 'center'}}>
        <svg width={400} height={472} viewBox={`0 0 ${ITALY.width} ${ITALY.height}`}>
          <defs>
            <clipPath id="italy">
              {ITALY.paths.map((d, i) => (
                <path key={i} d={d} />
              ))}
            </clipPath>
          </defs>
          {ITALY.paths.map((d, i) => (
            <path key={i} d={d} fill="rgba(0,186,254,0.10)" stroke={CYAN} strokeWidth="2.2" strokeLinejoin="round" />
          ))}
          <g clipPath="url(#italy)">
            {dots.map((d, i) => {
              const appear = cue('aggiornati') + ((i * 37) % 48);
              const on = frame >= appear;
              return (
                <circle
                  key={i}
                  cx={d.x}
                  cy={d.y}
                  r={on ? 3.2 : 1.9}
                  fill={on ? CYAN : 'rgba(169,198,232,0.32)'}
                />
              );
            })}
          </g>
        </svg>
      </div>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------- scene 6
const Scene6: React.FC = () => {
  const frame = useCurrentFrame();
  const bottleP = useEnter(cue('bottiglia'));
  const logoP = useEnter(cue('apri', 1));
  const urlP = useEnter(cue('com'));
  const subP = useEnter(cue('bevi'));
  const floatY = Math.sin(frame / 22) * 5;
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', padding: '0 76px 80px', textAlign: 'center'}}>
      <div style={{...rise(bottleP, 26), fontSize: 44, fontWeight: 800, color: ICE, display: 'flex', alignItems: 'center', gap: 18}}>
        <span style={{position: 'relative', color: MUTED, fontSize: 46}}>
          <FontAwesomeIcon icon={faBottleWater} />
          <span
            style={{
              position: 'absolute',
              left: -8,
              top: '46%',
              width: 62,
              height: 6,
              borderRadius: 3,
              background: '#fb7185',
              transform: `rotate(-38deg) scaleX(${bottleP})`,
            }}
          />
        </span>
        Non comprare una bottiglia.
      </div>

      <div
        style={{
          ...rise(logoP, 40),
          marginTop: 48,
          display: 'flex',
          alignItems: 'center',
          gap: 40,
        }}
      >
        {/* logo with proper breathing room: padded tile, original artwork */}
        <div
          style={{
            width: 168,
            height: 168,
            borderRadius: 38,
            background: '#0d2150',
            border: `1px solid ${CARD_BORDER}`,
            padding: 22,
            boxSizing: 'border-box',
            transform: `translateY(${floatY}px) scale(${0.85 + logoP * 0.15})`,
            boxShadow: '0 30px 60px rgba(0,0,0,0.5)',
            flexShrink: 0,
          }}
        >
          <Img
            src={staticFile('logo.png')}
            style={{width: '100%', height: '100%', objectFit: 'contain', borderRadius: 20}}
          />
        </div>
        <div style={{textAlign: 'left'}}>
          <div style={{fontSize: 66, fontWeight: 800, letterSpacing: -1.5, color: '#ffffff', lineHeight: 1.02}}>
            fontanelleitalia<span style={{color: CYAN}}>.com</span>
          </div>
          <div style={{...rise(urlP, 16), marginTop: 20}}>
            <span
              style={{
                display: 'inline-block',
                background: CYAN,
                color: '#042e49',
                fontSize: 26,
                fontWeight: 800,
                borderRadius: 999,
                padding: '13px 34px',
                boxShadow: '0 18px 40px rgba(0,186,254,0.45)',
              }}
            >
              Apri la mappa
            </span>
          </div>
        </div>
      </div>

      <div style={{...rise(subP, 22), marginTop: 48, fontSize: 34, fontWeight: 700, color: MUTED}}>
        Bevi gratis, <span style={{color: ICE}}>ovunque tu sia</span>
      </div>
    </AbsoluteFill>
  );
};

// ----------------------------------------------------------------- captions
const CAPTIONS: {from: number; to: number; text: string}[] = [
  {from: 12, to: cue('italia', 0) - 4, text: 'Hai sete, sei in bici o in giro con i bambini?'},
  {from: cue('italia', 0), to: cue('fontanelle', 0) - 4, text: "In Italia l'acqua potabile gratuita è più vicina di quanto pensi."},
  {from: cue('fontanelle', 0), to: cue('apri', 0) - 4, text: 'Fontanelle Italia ti mostra oltre 71.000 fontanelle, per riempire la borraccia ovunque.'},
  {from: cue('apri', 0), to: cue('solo') - 10, text: 'Apri la mappa, cerca una città, attiva la posizione e trova la più vicina.'},
  {from: cue('solo') - 6, to: cue('gratis', 0) - 8, text: 'E non solo acqua: anche bagni, parcheggi bici e parchi giochi.'},
  {from: cue('gratis', 0) - 4, to: cue('prossima') - 8, text: 'È gratis, usi meno plastica, dati OpenStreetMap sempre aggiornati.'},
  {from: cue('prossima') - 4, to: cue('apri', 1) - 4, text: 'La prossima volta che hai sete, non comprare una bottiglia:'},
  {from: cue('apri', 1), to: cue('bevi') - 4, text: 'apri fontanelleitalia.com'},
  {from: cue('bevi'), to: DURATION - 45, text: 'e bevi gratis, ovunque tu sia!'},
];

const Captions: React.FC = () => {
  const frame = useCurrentFrame();
  const cap = CAPTIONS.find((c) => frame >= c.from && frame <= c.to);
  if (!cap) return null;
  const opacity = interpolate(
    frame,
    [cap.from, cap.from + 7, cap.to - 7, cap.to],
    [0, 1, 1, 0],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 30,
        display: 'flex',
        justifyContent: 'center',
        opacity,
      }}
    >
      <div
        style={{
          background: 'rgba(4,11,34,0.82)',
          border: `1px solid ${CARD_BORDER}`,
          borderRadius: 999,
          padding: '11px 30px',
          fontSize: 25,
          fontWeight: 600,
          color: '#ffffff',
          maxWidth: 1080,
          textAlign: 'center',
        }}
      >
        {cap.text}
      </div>
    </div>
  );
};

// --------------------------------------------------------------------- root
const SceneShell: React.FC<{from: number; to: number; children: React.ReactNode}> = ({
  from,
  to,
  children,
}) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [from, from + 10, to - 10, to], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  if (frame < from - 1 || frame > to + 1) return null;
  return <AbsoluteFill style={{opacity}}>{children}</AbsoluteFill>;
};

export const Promo: React.FC = () => {
  const bounds = [
    0,
    cue('fontanelle', 0) - 9,
    cue('apri', 0) - 9,
    cue('solo') - 10,
    cue('gratis', 0) - 10,
    cue('prossima') - 9,
    DURATION,
  ];
  const scenes = [
    <Scene1 key={1} />,
    <Scene2 key={2} />,
    <Scene3 key={3} />,
    <Scene4 key={4} />,
    <Scene5 key={5} />,
    <Scene6 key={6} />,
  ];
  const pops = [
    cue('sete', 0),
    cue('bambini'),
    cue('fontanelle', 1),
    cue('riempire'),
    cue('posizione'),
    cue('trova', 0),
    cue('bagni'),
    cue('parchi'),
    cue('plastica'),
    cue('aggiornati'),
    cue('com'),
  ];
  return (
    <AbsoluteFill style={{fontFamily: SANS, color: ICE, background: NAVY}}>
      <Background />
      {scenes.map((scene, i) => (
        <SceneShell key={i} from={bounds[i]} to={bounds[i + 1]}>
          {scene}
        </SceneShell>
      ))}
      <Captions />
      <Audio src={staticFile('promo-voice-final.wav')} />
      <Audio src={staticFile('promo-music.wav')} volume={0.22} />
      {pops.map((f, i) => (
        <Sequence key={i} from={Math.max(0, f - 2)} durationInFrames={20}>
          <Audio src={staticFile('pop.wav')} volume={0.1} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
