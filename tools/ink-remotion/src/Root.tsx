import {Composition} from "remotion";
import {Film} from "./Film";

export const FPS = 30;
export const DURATION = 66;

export const RemotionRoot = () => (
  <>
    <Composition
      id="InkDesktop"
      component={Film}
      durationInFrames={DURATION * FPS}
      fps={FPS}
      width={1920}
      height={1080}
      defaultProps={{portrait: false}}
    />
    <Composition
      id="InkPhone"
      component={Film}
      durationInFrames={DURATION * FPS}
      fps={FPS}
      width={1080}
      height={1920}
      defaultProps={{portrait: true}}
    />
  </>
);
