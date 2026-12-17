import React from 'react';
import {AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {FontAwesomeIcon} from '@fortawesome/react-fontawesome';
import {faBicycle, faFaucetDrip, faFutbol, faRestroom} from '@fortawesome/free-solid-svg-icons';
import {Promo} from './Promo';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/800.css';

const CYAN = '#00bafe';
const ICE = '#d8f1ff';
const MUTED = '#a9c6e8';
const SANS = "Inter, 'Noto Sans', sans-serif";

// 9:16 social cut: the 16:9 promo sits full-width in the middle, framed by a
// branded hook above and category pills + CTA below, inside Reels/TikTok
// safe zones (nothing essential in the top 160px or bottom 300px).
export const PromoVertical: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const enter = spring({frame: frame - 4, fps, config: {damping: 200, stiffness: 150}});
  const ctaPulse = 1 + Math.sin(Math.max(0, frame - 1050) / 9) * 0.025 * interpolate(frame, [1050, 1100], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const cats = [
    {icon: faFaucetDrip, label: '71.269 fontanelle', color: '#7ed957'},
    {icon: faRestroom, label: '8.515 bagni', color: '#f472b6'},
    {icon: faBicycle, label: '18.079 parcheggi bici', color: '#4da3ff'},
    {icon: faFutbol, label: '24.349 parchi giochi', color: '#fbbf24'},
  ];
  return (
    <AbsoluteFill style={{fontFamily: SANS, color: ICE, background: 'linear-gradient(180deg, #0a1b47 0%, #06102e 55%, #040b22 100%)', overflow: 'hidden'}}>
      <div style={{position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(rgba(0,186,254,0.14) 2px, transparent 2px)', backgroundSize: '44px 44px'}} />
      <div style={{position: 'relative', padding: '145px 64px 0', opacity: enter, transform: `translateY(${(1 - enter) * 30}px)`}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 22}}>
          <div style={{width: 104, height: 104, borderRadius: 26, background: '#0d2150', border: '1px solid rgba(0,186,254,0.22)', padding: 14, boxSizing: 'border-box', boxShadow: '0 20px 44px rgba(0,0,0,0.5)', flexShrink: 0}}>
            <Img src={staticFile('logo.png')} style={{width: '100%', height: '100%', objectFit: 'contain', borderRadius: 14}} />
          </div>
          <div style={{fontSize: 25, fontWeight: 800, letterSpacing: 4, textTransform: 'uppercase', color: CYAN, lineHeight: 1.35}}>
            Fontanelle
            <br />
            in Italia
          </div>
        </div>
        <div style={{marginTop: 44, fontSize: 104, fontWeight: 800, letterSpacing: -2, lineHeight: 1.02, color: '#ffffff'}}>
          Hai sete?
        </div>
        <div style={{marginTop: 20, fontSize: 40, fontWeight: 600, color: MUTED, lineHeight: 1.3}}>
          <span style={{color: ICE, fontWeight: 800}}>71.269 fontanelle gratuite</span> in tutta Italia
        </div>
      </div>

      <div style={{position: 'absolute', left: 0, top: 645, width: 1080, height: 608, overflow: 'hidden', borderTop: '2px solid rgba(0,186,254,0.35)', borderBottom: '2px solid rgba(0,186,254,0.35)', boxShadow: '0 40px 90px rgba(0,0,0,0.55)'}}>
        <div style={{width: 1280, height: 720, transform: 'scale(0.84375)', transformOrigin: 'top left', position: 'relative'}}>
          <Promo />
        </div>
      </div>

      <div style={{position: 'absolute', left: 64, right: 64, top: 1295, opacity: enter}}>
        <div style={{display: 'flex', flexWrap: 'wrap', gap: 18}}>
          {cats.map((c) => (
            <div key={c.label} style={{display: 'flex', alignItems: 'center', gap: 14, background: 'rgba(18,39,94,0.88)', border: '1px solid rgba(0,186,254,0.22)', borderRadius: 999, padding: '16px 28px', fontSize: 30, fontWeight: 700, color: ICE}}>
              <span style={{color: c.color, fontSize: 32}}><FontAwesomeIcon icon={c.icon} /></span>
              {c.label}
            </div>
          ))}
        </div>
        <div style={{marginTop: 40, textAlign: 'center'}}>
          <div style={{display: 'inline-block', background: CYAN, color: '#042e49', fontSize: 40, fontWeight: 800, borderRadius: 999, padding: '22px 56px', transform: `scale(${ctaPulse})`, boxShadow: '0 22px 50px rgba(0,186,254,0.45)'}}>
            fontanelleitalia.com
          </div>
          <div style={{marginTop: 26, fontSize: 32, fontWeight: 600, color: MUTED}}>Trova la fontanella più vicina a te</div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
