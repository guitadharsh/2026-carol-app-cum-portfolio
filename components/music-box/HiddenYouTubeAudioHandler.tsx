"use client";

import { useEffect, useRef } from "react";

interface YouTubeTrack {
  url: string;
  start?: number;
  end?: number;
}

interface HiddenYouTubeAudioHandlerProps {
  currentTrack: number;
  isMuted: boolean;
  isPlaying: boolean;
  volume: number;
  onNextTrack: () => void;
  youtubeRadioLinks: YouTubeTrack[];
}

interface YouTubePlayer {
  destroy: () => void;
  getCurrentTime: () => number;
  mute: () => void;
  pauseVideo: () => void;
  playVideo: () => void;
  setVolume: (volume: number) => void;
  unMute: () => void;
}

interface YouTubePlayerOptions {
  videoId: string;
  playerVars: {
    autoplay: number;
    controls: number;
    modestbranding: number;
    rel: number;
    start?: number;
    end?: number;
  };
  events: {
    onReady: (event: { target: YouTubePlayer }) => void;
    onStateChange: (event: { data: number }) => void;
  };
}

interface YouTubeApi {
  Player: new (
    element: HTMLElement,
    options: YouTubePlayerOptions,
  ) => YouTubePlayer;
  PlayerState: {
    ENDED: number;
  };
}

interface YouTubeWindow extends Window {
  YT?: YouTubeApi;
  onYouTubeIframeAPIReady?: () => void;
}

const extractVideoId = (url: string) => {
  const match = url.match(/[?&]v=([^&#]+)/);
  return match ? match[1] : "";
};

const HiddenYouTubeAudioHandler = ({
  currentTrack,
  isMuted,
  isPlaying,
  volume,
  onNextTrack,
  youtubeRadioLinks,
}: HiddenYouTubeAudioHandlerProps) => {
  const playerRef = useRef<YouTubePlayer | null>(null);
  const controlsRef = useRef({ isMuted, isPlaying, volume, onNextTrack });
  const current = youtubeRadioLinks[currentTrack];

  useEffect(() => {
    controlsRef.current = { isMuted, isPlaying, volume, onNextTrack };
  }, [isMuted, isPlaying, volume, onNextTrack]);

  useEffect(() => {
    let player: YouTubePlayer | null = null;
    let disposed = false;
    const playerContainer = document.getElementById("yt-hidden-player-container");
    if (!playerContainer) return;

    const playerElement = document.createElement("div");
    playerContainer.appendChild(playerElement);
    const youtubeWindow = window as YouTubeWindow;

    const createPlayer = () => {
      const youtubeApi = youtubeWindow.YT;
      if (disposed || !playerContainer.isConnected || !youtubeApi?.Player) {
        return;
      }

      player = new youtubeApi.Player(playerElement, {
        videoId: extractVideoId(current.url),
        playerVars: {
          autoplay: 1,
          controls: 0,
          modestbranding: 1,
          rel: 0,
          start: current.start,
          end: current.end,
        },
        events: {
          onReady: ({ target }) => {
            if (disposed) {
              target.destroy();
              return;
            }

            playerRef.current = target;
            const controls = controlsRef.current;
            if (controls.isMuted) target.mute();
            else target.unMute();
            target.setVolume(controls.volume * 100);
            if (controls.isPlaying) target.playVideo();
            else target.pauseVideo();
          },
          onStateChange: ({ data }) => {
            if (!disposed && data === youtubeApi.PlayerState.ENDED) {
              controlsRef.current.onNextTrack();
            }
          },
        },
      });
    };

    if (youtubeWindow.YT?.Player) {
      createPlayer();
    } else {
      const scriptUrl = "https://www.youtube.com/iframe_api";
      const existingScript = document.querySelector<HTMLScriptElement>(
        `script[src="${scriptUrl}"]`,
      );
      if (!existingScript) {
        const script = document.createElement("script");
        script.src = scriptUrl;
        document.body.appendChild(script);
      }
      youtubeWindow.onYouTubeIframeAPIReady = createPlayer;
    }

    return () => {
      disposed = true;
      if (youtubeWindow.onYouTubeIframeAPIReady === createPlayer) {
        youtubeWindow.onYouTubeIframeAPIReady = undefined;
      }
      player?.destroy();
      if (playerRef.current === player) playerRef.current = null;
      if (playerElement.parentNode === playerContainer) {
        playerContainer.removeChild(playerElement);
      }
    };
  }, [current.end, current.start, current.url, currentTrack]);

  useEffect(() => {
    if (!playerRef.current) return;
    if (isMuted) playerRef.current.mute();
    else playerRef.current.unMute();
  }, [isMuted]);

  useEffect(() => {
    if (!playerRef.current) return;
    if (isPlaying) playerRef.current.playVideo();
    else playerRef.current.pauseVideo();
  }, [isPlaying]);

  useEffect(() => {
    playerRef.current?.setVolume(volume * 100);
  }, [volume]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (!playerRef.current || current.end === undefined) return;
      if (playerRef.current.getCurrentTime() >= current.end - 0.5) {
        controlsRef.current.onNextTrack();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [current.end]);

  return (
    <div
      id="yt-hidden-player-container"
      className="absolute h-px w-px pointer-events-none opacity-0"
    />
  );
};

export default HiddenYouTubeAudioHandler;
