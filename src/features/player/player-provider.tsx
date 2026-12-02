"use client";

import { ExternalLink, RotateCcw } from "lucide-react";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import YouTube, { type YouTubeEvent, type YouTubePlayer, type YouTubeProps } from "react-youtube";
import { artistPreviewUrl } from "@/features/catalog/artist-preview";
import { parseAudioTrack } from "@/features/catalog/audio-tracks";
import type { Track } from "@/features/catalog/types";
import {
  nextAvailableIndex,
  nextQueueIndex,
  previousQueueIndex,
  type RepeatMode,
  youtubeErrorMessage,
} from "./queue";

export type PlayerStatus = "idle" | "loading" | "playing" | "paused" | "error";

type PlayerContextValue = {
  currentTrack: Track | null;
  status: PlayerStatus;
  error: string | null;
  playbackNotice: string;
  openPreview: (track: Track) => void;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  queue: Track[];
  queueIndex: number;
  canGoNext: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  queueOpen: boolean;
  playTracks: (tracks: Track[], startIndex?: number) => void;
  togglePlayback: () => void;
  next: () => void;
  previous: () => void;
  seek: (seconds: number) => void;
  setVolume: (value: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  setQueueOpen: (open: boolean) => void;
  retryPlayback: () => void;
};

const PlayerContext = createContext<PlayerContextValue | null>(null);

export function usePlayer() {
  const context = useContext(PlayerContext);
  if (!context) throw new Error("usePlayer must be used inside PlayerProvider");
  return context;
}

async function matchesVideo(player: YouTubePlayer, expectedId: string, allowUnknown = false) {
  const url = await player.getVideoUrl();
  try {
    const id = new URL(url).searchParams.get("v");
    return id ? id === expectedId : allowUnknown;
  } catch {
    return allowUnknown;
  }
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<Track[]>([]);
  const [queueIndex, setQueueIndex] = useState(0);
  const [status, setStatus] = useState<PlayerStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [playbackNotice, setPlaybackNotice] = useState("");
  const [preview, setPreview] = useState<{ title: string; url: string } | null>(null);
  const previewDialog = useRef<HTMLDialogElement>(null);
  const autoSkip = useRef(false);
  const blocked = useRef(new Set<string>());
  const [files] = useState(() => new Map<string, { url: string; name: string }>());
  useEffect(
    () => () => {
      for (const file of files.values()) URL.revokeObjectURL(file.url);
      files.clear();
    },
    [files],
  );
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, updateVolume] = useState(0.7);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>("off");
  const [queueOpen, setQueueOpen] = useState(false);
  const [embedAttempt, setEmbedAttempt] = useState(0);
  const player = useRef<YouTubePlayer | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const selection = useRef({ queue: [] as Track[], index: 0, videoId: "", generation: 0 });
  const preferences = useRef({
    volume: 0.7,
    muted: false,
    shuffle: false,
    repeat: "off" as RepeatMode,
  });
  const history = useRef<number[]>([]);
  const time = useRef(0);
  const currentTrack = queue[queueIndex] ?? null;
  const localFile = currentTrack ? files.get(currentTrack.id) : undefined;
  const canGoNext = nextQueueIndex(queue.length, queueIndex, repeat, shuffle, false, 0) !== null;
  const opts = useMemo<YouTubeProps["opts"]>(
    () => ({
      width: "100%",
      height: "260",
      host: "https://www.youtube-nocookie.com",
      playerVars: {
        autoplay: 1,
        controls: 1,
        cc_load_policy: 1,
        playsinline: 1,
        origin: typeof window === "undefined" ? undefined : window.location.origin,
      },
    }),
    [],
  );

  const fail = useCallback((message: string) => {
    setError(message);
    setStatus("error");
  }, []);
  const attachAudio = useCallback(
    (element: HTMLAudioElement | null) => {
      audio.current = element;
      if (!element) return;
      element.volume = preferences.current.volume;
      element.muted = preferences.current.muted;
      const generation = selection.current.generation;
      void element.play().catch((cause: unknown) => {
        if (audio.current !== element || generation !== selection.current.generation) return;
        fail(
          cause instanceof DOMException && cause.name === "NotAllowedError"
            ? "Browser membatasi pemutaran otomatis. Tekan Putar untuk mencoba lagi."
            : "Audio belum bisa diputar. Coba lagi atau pilih lagu lain.",
        );
      });
      return () => {
        element.pause();
        if (audio.current === element) audio.current = null;
      };
    },
    [fail],
  );
  const command = useCallback((action: (target: YouTubePlayer) => unknown) => {
    const target = player.current;
    if (!target) return;
    const generation = selection.current.generation;
    Promise.resolve()
      .then(() => {
        if (generation === selection.current.generation) return action(target);
      })
      .catch(() => {
        if (generation === selection.current.generation)
          setError("Kontrol YouTube belum merespons. Coba lagi atau gunakan kontrol pada video.");
      });
  }, []);

  const selectIndex = useCallback(
    (index: number, recordHistory = true) => {
      const track = selection.current.queue[index];
      if (!track) return;
      const previousId = selection.current.videoId;
      if (track.youtubeId !== previousId) player.current = null;
      if (recordHistory && preferences.current.shuffle && selection.current.index !== index)
        history.current.push(selection.current.index);
      selection.current = {
        ...selection.current,
        index,
        videoId: files.has(track.id) ? "" : (track.youtubeId ?? ""),
        generation: selection.current.generation + 1,
      };
      setQueueIndex(index);
      setCurrentTime(0);
      time.current = 0;
      setDuration(track.durationSeconds);
      setError(null);
      setStatus("loading");
      if (track.provider || files.has(track.id)) {
        player.current = null;
        setEmbedAttempt((attempt) => attempt + 1);
        return;
      }
      if (!navigator.onLine) {
        fail("Koneksi internet terputus. Sambungkan kembali lalu coba lagi.");
        return;
      }
      if (previousId === track.youtubeId)
        command(async (target) => {
          await target.seekTo(0, true);
          await target.playVideo();
        });
    },
    [command, fail, files],
  );

  const playTracks = useCallback(
    (tracks: Track[], selectedIndex?: number) => {
      const startIndex = selectedIndex ?? 0;
      if (!tracks.length) return;
      if (
        !tracks.every((track) =>
          track.provider
            ? parseAudioTrack(track) !== null
            : /^[\w-]{11}$/.test(track.youtubeId ?? ""),
        ) ||
        !Number.isInteger(startIndex) ||
        startIndex < 0 ||
        startIndex >= tracks.length
      ) {
        setError("Pilihan lagu tidak valid. Pilih lagu lain dari katalog.");
        return;
      }
      const nextQueue = [...tracks];
      autoSkip.current = selectedIndex === undefined && tracks.length > 1;
      blocked.current.clear();
      setPlaybackNotice("");
      selection.current.queue = nextQueue;
      history.current = [];
      setQueue(nextQueue);
      selectIndex(startIndex, false);
    },
    [selectIndex],
  );

  const advance = useCallback(
    (ended: boolean) => {
      const active = selection.current;
      const nextIndex = nextQueueIndex(
        active.queue.length,
        active.index,
        preferences.current.repeat,
        preferences.current.shuffle,
        ended,
      );
      if (nextIndex !== null) {
        autoSkip.current = true;
        selectIndex(nextIndex);
      } else if (ended) setStatus("paused");
    },
    [selectIndex],
  );

  const next = useCallback(() => advance(false), [advance]);
  const seek = useCallback(
    (seconds: number) => {
      if (!Number.isFinite(seconds) || duration <= 0) return;
      const value = Math.min(duration, Math.max(0, seconds));
      if (audio.current) audio.current.currentTime = value;
      command((target) => target.seekTo(value, true));
      time.current = value;
      setCurrentTime(value);
    },
    [command, duration],
  );

  const previous = useCallback(() => {
    if (time.current > 3) {
      seek(0);
      return;
    }
    const active = selection.current;
    const previousIndex =
      preferences.current.shuffle && history.current.length
        ? (history.current.pop() ?? null)
        : previousQueueIndex(active.queue.length, active.index, preferences.current.repeat);
    if (previousIndex !== null) selectIndex(previousIndex, false);
    else seek(0);
  }, [seek, selectIndex]);

  const retryPlayback = useCallback(() => {
    const active = selection.current;
    if (active.queue[active.index]?.provider || files.has(active.queue[active.index]?.id)) {
      selectIndex(active.index, false);
      return;
    }
    if (!active.videoId) return;
    active.generation += 1;
    setError(null);
    setStatus("loading");
    if (!player.current) {
      setEmbedAttempt((attempt) => attempt + 1);
      return;
    }
    command((target) => target.loadVideoById(active.videoId));
  }, [command, selectIndex, files]);

  const togglePlayback = useCallback(() => {
    if (status === "error") {
      retryPlayback();
      return;
    }
    if (audio.current) {
      const target = audio.current;
      const generation = selection.current.generation;
      if (status === "playing") target.pause();
      else
        void target.play().catch(() => {
          if (generation === selection.current.generation)
            fail("Browser belum mengizinkan audio. Tekan Putar untuk mencoba lagi.");
        });
      return;
    }
    command((target) => (status === "playing" ? target.pauseVideo() : target.playVideo()));
  }, [command, retryPlayback, status, fail]);

  const setVolume = useCallback(
    (value: number) => {
      if (!Number.isFinite(value)) return;
      const nextVolume = Math.min(1, Math.max(0, value));
      preferences.current.volume = nextVolume;
      updateVolume(nextVolume);
      if (audio.current) audio.current.volume = nextVolume;
      command((target) => target.setVolume(Math.round(nextVolume * 100)));
    },
    [command],
  );

  const toggleMute = useCallback(() => {
    const value = !preferences.current.muted;
    preferences.current.muted = value;
    setMuted(value);
    if (audio.current) audio.current.muted = value;
    command((target) => (value ? target.mute() : target.unMute()));
  }, [command]);

  const toggleShuffle = useCallback(() => {
    preferences.current.shuffle = !preferences.current.shuffle;
    history.current = [];
    setShuffle(preferences.current.shuffle);
  }, []);

  const cycleRepeat = useCallback(() => {
    const value =
      preferences.current.repeat === "off"
        ? "all"
        : preferences.current.repeat === "all"
          ? "one"
          : "off";
    preferences.current.repeat = value;
    setRepeat(value);
  }, []);

  const onReady = useCallback(
    (event: YouTubeEvent<unknown>) => {
      if (!selection.current.videoId || selection.current.videoId !== currentTrack?.youtubeId)
        return;
      player.current = event.target;
      if (window.matchMedia("(max-width: 1279px) and (max-height: 720px)").matches)
        document.querySelector(".youtube-panel")?.scrollIntoView({ block: "start" });
      command(async (target) => {
        await target.setVolume(Math.round(preferences.current.volume * 100));
        if (preferences.current.muted) await target.mute();
        if (previewDialog.current?.open) await target.pauseVideo();
        else await target.playVideo();
      });
    },
    [command, currentTrack?.youtubeId],
  );

  const onStateChange = useCallback(
    (event: YouTubeEvent<number>) => {
      const expected = selection.current.videoId;
      const generation = selection.current.generation;
      void matchesVideo(event.target, expected)
        .then((matches) => {
          if (!matches || generation !== selection.current.generation) return;
          if (event.data === 1) {
            if (previewDialog.current?.open) {
              void event.target.pauseVideo();
              return;
            }
            setStatus("playing");
            setError(null);
          } else if (event.data === 2 || event.data === 5 || event.data === -1)
            setStatus((state) => (state === "error" ? state : "paused"));
          else if (event.data === 3) setStatus("loading");
          else if (event.data === 0) advance(true);
        })
        .catch(() => {
          if (generation === selection.current.generation)
            fail("Status video belum dapat dibaca. Gunakan kontrol YouTube atau coba lagi.");
        });
    },
    [advance, fail],
  );

  const onError = useCallback(
    (event: YouTubeEvent<number>) => {
      const expected = selection.current.videoId;
      const generation = selection.current.generation;
      if (!expected || expected !== currentTrack?.youtubeId) return;
      const handle = () => {
        if (generation !== selection.current.generation) return;
        if (
          [100, 101, 150].includes(event.data) &&
          autoSkip.current &&
          !previewDialog.current?.open
        ) {
          const active = selection.current;
          const track = active.queue[active.index];
          blocked.current.add(track.id);
          const nextIndex = nextAvailableIndex(
            active.queue,
            active.index,
            blocked.current,
            preferences.current.repeat === "all" || preferences.current.shuffle,
          );
          if (nextIndex !== null) {
            setPlaybackNotice(`“${track.title}” dilewati karena video tidak tersedia di pemutar.`);
            selectIndex(nextIndex);
            return;
          }
          autoSkip.current = false;
          setPlaybackNotice("Antrean berhenti. Semua lagu yang tersisa sudah dicoba.");
        }
        fail(`${youtubeErrorMessage(event.data)} (YouTube ${event.data})`);
      };
      void matchesVideo(event.target, expected, true)
        .then((matches) => {
          if (matches) handle();
        })
        .catch(handle);
    },
    [fail, selectIndex, currentTrack?.youtubeId],
  );

  function openPreview(track: Track) {
    const url = artistPreviewUrl(track.youtubeId);
    if (!url) return;
    setPreview({ title: track.title, url });
    previewDialog.current?.showModal();
    audio.current?.pause();
    command((target) => target.pauseVideo());
  }

  function chooseFile(track: Track, file: File | null) {
    if (selection.current.queue[selection.current.index]?.id !== track.id) return;
    const previous = files.get(track.id);
    if (file) {
      if (
        !file.size ||
        !(file.type.startsWith("audio/") || /\.(mp3|m4a|aac|ogg|opus|wav|flac)$/i.test(file.name))
      ) {
        setPlaybackNotice("Pilih berkas audio yang bisa dimainkan browser.");
        return;
      }
      files.set(track.id, { url: URL.createObjectURL(file), name: file.name });
    } else files.delete(track.id);
    if (previous) URL.revokeObjectURL(previous.url);
    setPlaybackNotice("");
    autoSkip.current = false;
    selectIndex(selection.current.index, false);
  }

  useEffect(() => {
    if (!currentTrack || currentTrack.provider || localFile) return;
    let cancelled = false;
    let polling = false;
    const interval = window.setInterval(async () => {
      if (!player.current || polling) return;
      polling = true;
      const generation = selection.current.generation;
      try {
        const target = player.current;
        const [matches, seconds, length, actualVolume, actualMuted] = await Promise.all([
          matchesVideo(target, currentTrack.youtubeId ?? ""),
          target.getCurrentTime(),
          target.getDuration(),
          target.getVolume(),
          target.isMuted(),
        ]);
        if (cancelled || !matches || generation !== selection.current.generation) return;
        if (Number.isFinite(seconds)) {
          time.current = Math.max(0, seconds);
          setCurrentTime(time.current);
        }
        if (Number.isFinite(length) && length > 0) setDuration(length);
        if (Number.isFinite(actualVolume)) {
          const value = Math.min(1, Math.max(0, actualVolume / 100));
          preferences.current.volume = value;
          updateVolume(value);
        }
        preferences.current.muted = actualMuted;
        setMuted(actualMuted);
      } catch {
        if (!cancelled && generation === selection.current.generation)
          fail("Koneksi dengan pemutar terputus. Coba lagi atau buka video di YouTube.");
      } finally {
        polling = false;
      }
    }, 500);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [currentTrack, localFile, fail]);

  useEffect(() => {
    if (status !== "loading" || !currentTrack) return;
    const timeout = window.setTimeout(
      () => fail("Pemutar belum merespons. Periksa koneksi, lalu coba lagi atau pilih lagu lain."),
      20_000,
    );
    return () => window.clearTimeout(timeout);
  }, [status, currentTrack, fail]);

  useEffect(() => {
    const offline = () => {
      if (selection.current.queue.length)
        fail("Koneksi internet terputus. Sambungkan kembali lalu coba lagi.");
    };
    window.addEventListener("offline", offline);
    return () => {
      window.removeEventListener("offline", offline);
      player.current = null;
    };
  }, [fail]);

  const value: PlayerContextValue = {
    currentTrack,
    status,
    error,
    playbackNotice,
    openPreview,
    currentTime,
    duration,
    volume,
    muted,
    queue,
    queueIndex,
    canGoNext,
    shuffle,
    repeat,
    queueOpen,
    playTracks,
    togglePlayback,
    next,
    previous,
    seek,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    setQueueOpen,
    retryPlayback,
  };

  return (
    <PlayerContext.Provider value={value}>
      {children}
      <dialog
        ref={previewDialog}
        className="save-dialog preview-dialog"
        aria-label={preview?.title ?? "Cuplikan Apple Music"}
        onClose={() => setPreview(null)}
      >
        {preview && (
          <>
            <div className="section-heading">
              <h2>{preview.title}</h2>
              <button
                className="button button--secondary"
                type="button"
                onClick={() => previewDialog.current?.close()}
              >
                Tutup
              </button>
            </div>
            <p className="preview-note">Cuplikan resmi Apple Music. Tekan putar di bawah.</p>
            <iframe
              title={`Cuplikan ${preview.title}`}
              src={preview.url}
              allow="autoplay; encrypted-media"
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </>
        )}
      </dialog>
      {currentTrack && (currentTrack.provider || localFile) && (
        <section className="audio-status" aria-label="Status audio">
          {/* biome-ignore lint/a11y/useMediaCaption: Providers do not supply caption files; no fabricated captions. */}
          <audio
            key={`${currentTrack.id}:${embedAttempt}`}
            ref={attachAudio}
            src={
              localFile?.url ??
              `/api/music/stream?provider=${currentTrack.provider}&id=${currentTrack.providerId}`
            }
            preload="metadata"
            onPlaying={() => {
              setStatus("playing");
              setError(null);
            }}
            onPause={() => setStatus((state) => (state === "error" ? state : "paused"))}
            onWaiting={() => setStatus("loading")}
            onError={() =>
              fail("Audio tidak tersedia atau koneksi terputus. Coba lagi atau pilih lagu lain.")
            }
            onEnded={() => advance(true)}
            onTimeUpdate={(event) => {
              time.current = event.currentTarget.currentTime;
              setCurrentTime(time.current);
            }}
            onDurationChange={(event) => {
              const value = event.currentTarget.duration;
              if (Number.isFinite(value) && value > 0) setDuration(value);
            }}
          />
          {error && !localFile && (
            <div className="player-error" role="alert">
              <p>{error}</p>
              <button type="button" onClick={retryPlayback}>
                Coba lagi
              </button>
              <button type="button" onClick={next} disabled={!canGoNext}>
                Lagu berikutnya
              </button>
            </div>
          )}
        </section>
      )}
      {currentTrack && !currentTrack.provider && (
        <section className="youtube-panel" aria-label="Video YouTube yang sedang dipilih">
          <div className="youtube-panel-heading">
            <strong>{currentTrack.title}</strong>
            {error && (
              <a
                href={`https://www.youtube.com/watch?v=${currentTrack.youtubeId}`}
                target="_blank"
                rel="noreferrer"
              >
                Buka YouTube <ExternalLink size={14} aria-hidden="true" />
              </a>
            )}
          </div>
          {!localFile && (
            <YouTube
              key={`${currentTrack.id}:${embedAttempt}`}
              videoId={currentTrack.youtubeId}
              opts={opts}
              className="youtube-embed"
              title={`${currentTrack.title} - video YouTube`}
              onReady={onReady}
              onStateChange={onStateChange}
              onError={onError}
            />
          )}
          {localFile && <p>Memutar file perangkat: {localFile.name}</p>}
          {!localFile && (
            <p className="youtube-caption-note">
              {currentTrack.lyricVideo ? "Video ini menyertakan lirik. " : ""}
              CC/subtitel mengikuti ketersediaan dan kontrol YouTube.
            </p>
          )}
          {status === "paused" && currentTime === 0 && !error && !localFile && (
            <p className="youtube-caption-note">
              Tekan Putar pada video jika browser membatasi pemutaran otomatis.
            </p>
          )}
          {error && (
            <div className="player-error" role="alert">
              <p>{error}</p>
              <button type="button" onClick={retryPlayback}>
                <RotateCcw size={14} aria-hidden="true" /> Coba lagi
              </button>
              <button type="button" onClick={next} disabled={!canGoNext}>
                Lagu berikutnya
              </button>
            </div>
          )}
          <div className="playback-alternatives" key={currentTrack.id}>
            {artistPreviewUrl(currentTrack.youtubeId) && (
              <button
                type="button"
                className="button button--secondary"
                onClick={() => openPreview(currentTrack)}
              >
                Dengar cuplikan Apple Music
              </button>
            )}
            <label>
              Putar file audio lagu ini dari perangkat
              <input
                type="file"
                accept="audio/*,.m4a,.flac,.opus"
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  if (file) chooseFile(currentTrack, file);
                  event.currentTarget.value = "";
                }}
              />
            </label>
            <small>File dimainkan di tab ini sampai halaman dimuat ulang.</small>
            {localFile && (
              <button
                type="button"
                className="text-link"
                onClick={() => chooseFile(currentTrack, null)}
              >
                Kembali ke YouTube
              </button>
            )}
          </div>
          {!localFile && (
            <p className="youtube-privacy">
              Pemutaran memakai YouTube dan dapat menampilkan iklan.{" "}
              <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">
                Privasi Google
              </a>
            </p>
          )}
        </section>
      )}
    </PlayerContext.Provider>
  );
}
