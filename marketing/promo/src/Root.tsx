import React from 'react';
import {Composition} from 'remotion';
import {Promo} from './Promo';
import {PromoVertical} from './PromoVertical';

export const Root: React.FC = () => (
  <>
    <Composition
      id="Promo"
      component={Promo}
      durationInFrames={1350}
      fps={30}
      width={1280}
      height={720}
    />
    <Composition
      id="PromoVertical"
      component={PromoVertical}
      durationInFrames={1350}
      fps={30}
      width={1080}
      height={1920}
    />
  </>
);
