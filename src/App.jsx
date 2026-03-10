import React, { useState, useEffect, useRef } from 'react';
import { Mic, X, Zap, Power, Clock, Bell, Settings, Play, Pause } from 'lucide-react';
import { useAssistant } from './hooks/useAssistant';
import './App.css';

const MOOD_COLORS = {
  sad: { core: '#5588ff', glow: 'rgba(85, 136, 255, 0.4)', ring: 'rgba(85, 136, 255, 0.3)', label: 'Empathetic' },
  happy: { core: '#ffdd00', glow: 'rgba(255, 221, 0, 0.4)', ring: 'rgba(255, 221, 0, 0.3)', label: 'Happy' },
  excited: { core: '#ff4488', glow: 'rgba(255, 68, 136, 0.4)', ring: 'rgba(255, 68, 136, 0.3)', label: 'Excited' },
  angry: { core: '#ff3333', glow: 'rgba(255, 51, 51, 0.4)', ring: 'rgba(255, 51, 51, 0.3)', label: 'Intense' },
  calm: { core: '#88ddaa', glow: 'rgba(136, 221, 170, 0.4)', ring: 'rgba(136, 221, 170, 0.3)', label: 'Calm' },
  neutral: { core: '#00f2ff', glow: 'rgba(0, 242, 255, 0.4)', ring: 'rgba(0, 242, 255, 0.3)', label: '' }
};

function App() {
  const {
    isActive,
    isAwake,
    isThinking,
    isSpeaking,
    transcript,
    response,
    error,
    mode,
    listenLang,
    currentSong,
    mood,
    reminders,
    volume,
    toggleBoot,
    setListenLang,
    forceWake,
    closePlayer,
    dismissReminder
  } = useAssistant();

  const [displayedResponse, setDisplayedResponse] = useState('');
  const typingTimerRef = useRef(null);
  const scrollRef = useRef(null);
  const responseAreaRef = useRef(null);

  // YouTube Player Controls
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [playerReady, setPlayerReady] = useState(false);
  const ytPlayerRef = useRef(null);
  const progressIntervalRef = useRef(null);
  const songFinishedRef = useRef({ videoId: null, emitted: false });

  // Format time (seconds to mm:ss)
  const formatTime = (seconds) => {
    if (!seconds || isNaN(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Debug: Log currentSong changes
  useEffect(() => {
    console.log('🎵 App.jsx - currentSong changed:', currentSong);
    if (currentSong) {
      console.log('🎵 Song title:', currentSong.title);
      console.log('🎵 Song type:', currentSong.type);
      console.log('🎵 Video ID:', currentSong.videoId);
    }
  }, [currentSong]);

  // Reset player state when song changes
  useEffect(() => {
    if (currentSong && currentSong.type === 'youtube') {
      setIsPlaying(false);
      setProgress({ current: 0, total: 0 });
      setPlayerReady(false);
      songFinishedRef.current = { videoId: currentSong.videoId, emitted: false };
    }
  }, [currentSong?.videoId]);

  const emitSongFinished = (source = 'unknown') => {
    if (!currentSong?.videoId) return;

    if (songFinishedRef.current.videoId !== currentSong.videoId) {
      songFinishedRef.current = { videoId: currentSong.videoId, emitted: false };
    }

    if (songFinishedRef.current.emitted) return;
    songFinishedRef.current.emitted = true;

    console.log('🎵 Dispatching apsis-song-finished from:', source, currentSong.title);
    window.dispatchEvent(new CustomEvent('apsis-song-finished', {
      detail: {
        title: currentSong?.title,
        artist: currentSong?.artist,
        mood
      }
    }));
  };

  // YouTube Player Container Ref
  const ytContainerRef = useRef(null);

  // YouTube IFrame API Setup
  useEffect(() => {
    if (!currentSong || currentSong.type !== 'youtube') return;

    console.log('🎵 Setting up YouTube player for:', currentSong.title);
    console.log('🎵 Video ID:', currentSong.videoId);

    // Load YouTube IFrame API script if not loaded
    const loadYTApi = () => {
      return new Promise((resolve) => {
        if (window.YT && window.YT.Player) {
          console.log('🎵 YouTube API already loaded');
          resolve();
          return;
        }
        
        if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
          const tag = document.createElement('script');
          tag.src = 'https://www.youtube.com/iframe_api';
          document.head.appendChild(tag);
          console.log('🎵 Loading YouTube API script...');
        }
        
        // Wait for API to be ready
        const checkReady = setInterval(() => {
          if (window.YT && window.YT.Player) {
            clearInterval(checkReady);
            console.log('🎵 YouTube API loaded!');
            resolve();
          }
        }, 100);

        // Timeout after 10 seconds
        setTimeout(() => {
          clearInterval(checkReady);
          console.error('🎵 YouTube API load timeout');
          resolve(); // Continue anyway
        }, 10000);
      });
    };

    // Initialize player
    const initPlayer = async () => {
      await loadYTApi();
      
      // Wait for container element (retry up to 20 times)
      let container = document.getElementById('youtube-audio');
      let retries = 0;
      while (!container && retries < 20) {
        await new Promise(r => setTimeout(r, 100));
        container = document.getElementById('youtube-audio');
        retries++;
      }

      if (!container) {
        console.error('🎵 YouTube container not found after retries');
        return;
      }

      console.log('🎵 YouTube container found, creating player...');

      // Destroy existing player
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch (e) {
          console.log('Player cleanup error:', e);
        }
        ytPlayerRef.current = null;
      }

      // Create new player
      try {
        ytPlayerRef.current = new window.YT.Player('youtube-audio', {
          videoId: currentSong.videoId,
          width: '100',
          height: '100',
          playerVars: {
            autoplay: 1,
            controls: 0,
            disablekb: 1,
            modestbranding: 1,
            playsinline: 1,  // Required for iOS
            rel: 0,
            fs: 0,
            origin: window.location.origin
          },
          events: {
            onReady: (e) => {
              console.log('🎵 YouTube Player Ready!');
              setPlayerReady(true);
              const duration = e.target.getDuration();
              setProgress({ current: 0, total: duration || 0 });
              
              // Try to autoplay
              try {
                e.target.playVideo();
                setIsPlaying(true);
              } catch (err) {
                console.log('Autoplay blocked:', err);
                setIsPlaying(false);
              }
              
              // Start progress tracking
              if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
              progressIntervalRef.current = setInterval(() => {
                if (ytPlayerRef.current && typeof ytPlayerRef.current.getCurrentTime === 'function') {
                  try {
                    const currentTime = ytPlayerRef.current.getCurrentTime();
                    const totalDuration = ytPlayerRef.current.getDuration();
                    setProgress({ current: currentTime || 0, total: totalDuration || 0 });
                  } catch (e) {
                    // Player not ready yet
                  }
                }
              }, 500);
            },
            onStateChange: (e) => {
              console.log('🎵 Player State:', e.data);
              if (e.data === window.YT.PlayerState.PLAYING) {
                setIsPlaying(true);
                const duration = ytPlayerRef.current.getDuration();
                if (duration > 0) {
                  setProgress(prev => ({ ...prev, total: duration }));
                }
              } else if (e.data === window.YT.PlayerState.PAUSED) {
                setIsPlaying(false);
                // Some videos can end with PAUSED state near the tail; emit fallback finish.
                try {
                  const ct = e.target?.getCurrentTime?.() || 0;
                  const dt = e.target?.getDuration?.() || 0;
                  if (dt > 0 && ct / dt > 0.985) {
                    emitSongFinished('paused-near-end');
                  }
                } catch (_) {}
              } else if (e.data === window.YT.PlayerState.ENDED) {
                setIsPlaying(false);
                setProgress(prev => ({ ...prev, current: prev.total }));
                emitSongFinished('ended');
              }
            },
            onError: (e) => {
              console.error('🎵 YouTube Player Error:', e.data);
              setPlayerReady(true); // Still show controls
            }
          }
        });
        console.log('🎵 YouTube Player created successfully');
      } catch (err) {
        console.error('🎵 Failed to create YouTube player:', err);
      }
    };

    initPlayer();

    return () => {
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
    };
  }, [currentSong]);

  // Toggle Play/Pause
  const togglePlayPause = () => {
    if (ytPlayerRef.current) {
      if (isPlaying) {
        ytPlayerRef.current.pauseVideo();
      } else {
        ytPlayerRef.current.playVideo();
      }
    }
  };

  // Handle assistant-issued music commands (pause/resume/volume/stop)
  useEffect(() => {
    const handleMusicCommand = (event) => {
      const payload = event?.detail;
      const type = typeof payload === 'string' ? payload : payload?.type;

      if (!type) return;

      if (type === 'pause') {
        if (ytPlayerRef.current?.pauseVideo) {
          ytPlayerRef.current.pauseVideo();
          setIsPlaying(false);
        }
        return;
      }

      if (type === 'play' || type === 'resume') {
        if (ytPlayerRef.current?.playVideo) {
          ytPlayerRef.current.playVideo();
          setIsPlaying(true);
        }
        return;
      }

      if (type === 'stop') {
        closePlayer();
        return;
      }

      if (type === 'volume') {
        const vol = Math.max(0, Math.min(100, Number(payload?.value ?? 100)));
        if (ytPlayerRef.current?.setVolume) {
          ytPlayerRef.current.setVolume(vol);
        }
      }
    };

    window.addEventListener('apsis-music-command', handleMusicCommand);
    return () => window.removeEventListener('apsis-music-command', handleMusicCommand);
  }, [closePlayer]);

  // Seek to position (supports both mouse and touch)
  const handleSeek = (e) => {
    if (e.type === 'touchend') {
      e.preventDefault(); // Prevent click from firing after touch
    }
    if (ytPlayerRef.current && progress.total > 0) {
      const bar = e.currentTarget;
      const rect = bar.getBoundingClientRect();
      // Handle both touch and mouse events
      const clientX = e.touches ? e.touches[0].clientX : (e.changedTouches ? e.changedTouches[0].clientX : e.clientX);
      const clickX = clientX - rect.left;
      const percent = Math.max(0, Math.min(1, clickX / rect.width));
      const seekTime = percent * progress.total;
      ytPlayerRef.current.seekTo(seekTime, true);
      setProgress(prev => ({ ...prev, current: seekTime }));
    }
  };

  // Handle play/pause with touch support
  const handlePlayPause = (e) => {
    if (e.type === 'touchend') {
      e.preventDefault(); // Prevent click from firing after touch
    }
    togglePlayPause();
  };

  // Spotify player loaded log
  useEffect(() => {
    if (currentSong && currentSong.type === 'spotify') {
      console.log('🎵 Spotify song loaded:', currentSong.title);
      console.log('🔗 Embed URL:', currentSong.url);
    }
  }, [currentSong]);

  useEffect(() => {
    if (response) {
      setDisplayedResponse('');
      let i = 0;
      if (typingTimerRef.current) clearInterval(typingTimerRef.current);
      typingTimerRef.current = setInterval(() => {
        setDisplayedResponse((prev) => response.slice(0, i + 1));
        i++;
        if (responseAreaRef.current) {
          responseAreaRef.current.scrollTop = responseAreaRef.current.scrollHeight;
        }
        if (i >= response.length) clearInterval(typingTimerRef.current);
      }, 30);
    } else {
      setDisplayedResponse('');
    }
    return () => clearInterval(typingTimerRef.current);
  }, [response]);

  const moodTheme = MOOD_COLORS[mood] || MOOD_COLORS.neutral;

  return (
    <div className={`assistant-container ${mode} mood-${mood || 'neutral'}`}
      style={{
        '--mood-core': moodTheme.core,
        '--mood-glow': moodTheme.glow,
        '--mood-ring': moodTheme.ring
      }}>
      <div className="ambient-aura"></div>

      {/* HEADER */}
      <header className="assistant-header">
        <div className="brand">
          <div className="brand-icon"></div>
          APSIS <span>Assistant</span>
        </div>
        <div className="header-right">
          {mood && mood !== 'neutral' && (
            <div className="mood-badge" style={{ color: moodTheme.core, borderColor: moodTheme.ring }}>
              {moodTheme.label}
            </div>
          )}
          {reminders.length > 0 && (
            <div className="reminder-badge">
              <Bell size={14} />
              <span>{reminders.length}</span>
            </div>
          )}
          <Settings size={20} className="text-muted cursor-pointer" />
        </div>
      </header>

      {/* CENTER STAGE */}
      <main className="chat-window">

        {/* NEURAL STAGE — Dynamic mood colors via CSS variables */}
        <div className={`visualizer-stage ${(isAwake || isThinking || isSpeaking) ? 'active' : ''}`}>
          <div className="ring-3 neural-ring"></div>
          <div className="ring-2 neural-ring"></div>
          <div className="ring-1 neural-ring"></div>

          {isSpeaking ? (
            <div className="speaking-wave">
              {[...Array(5)].map((_, i) => <div key={i} className="wave-bar"></div>)}
            </div>
          ) : (
            <div className="neural-core"></div>
          )}
        </div>

        {/* ACTIVE REMINDERS PANEL */}
        {reminders.length > 0 && (
          <div className="reminders-panel">
            {reminders.map(r => {
              const remaining = Math.max(0, Math.ceil((r.triggerTime - Date.now()) / 60000));
              return (
                <div key={r.id} className="reminder-item">
                  <Clock size={14} />
                  <span className="reminder-text">{r.reason}</span>
                  <span className="reminder-time">{remaining}m</span>
                  <X size={12} className="reminder-dismiss" onClick={() => dismissReminder(r.id)} />
                </div>
              );
            })}
          </div>
        )}

        {/* RESPONSE INTERFACE */}
        {(displayedResponse || isThinking) && (
          <div className="response-card" ref={scrollRef}>
            {/* USER TRANSCRIPT */}
            {transcript && <div className="transcript-area">{transcript}</div>}

            {/* BOT TEXT */}
            <div className="response-area" ref={responseAreaRef}>
              {error ? <span style={{ color: '#ff4444' }}>{error}</span> : displayedResponse || "Analyzing..."}
            </div>
          </div>
        )}

        {/* YOUTUBE AUDIO PLAYER - Music Only */}
        {currentSong && currentSong.type === 'youtube' && (
          <div className="music-player-card">
            <div className="music-player-top">
              <div className="music-player-art">
                <img src={currentSong.cover} alt="Album Art" className={isPlaying ? 'spinning' : ''} />
                <div className="music-art-glow"></div>
                {isPlaying && (
                  <div className="music-playing-indicator">
                    <span></span><span></span><span></span><span></span>
                  </div>
                )}
              </div>
              <div className="music-player-info">
                <div className="music-player-title">{currentSong.title}</div>
                <div className="music-player-artist">{currentSong.artist}</div>
              </div>
            </div>
            
            {/* Player Controls */}
            <div className="music-player-controls">
              <button 
                className={`music-play-btn ${!playerReady ? 'loading' : ''}`}
                onClick={handlePlayPause}
                onTouchEnd={handlePlayPause}
              >
                {isPlaying ? <Pause size={20} /> : <Play size={20} />}
              </button>
              
              <div className="music-progress-container">
                <span className="music-time">{formatTime(progress.current)}</span>
                <div className="music-progress-bar" onClick={handleSeek} onTouchEnd={handleSeek}>
                  <div 
                    className="music-progress-fill" 
                    style={{ width: progress.total > 0 ? `${(progress.current / progress.total) * 100}%` : '0%' }}
                  ></div>
                  <div 
                    className="music-progress-thumb"
                    style={{ left: progress.total > 0 ? `${(progress.current / progress.total) * 100}%` : '0%' }}
                  ></div>
                </div>
                <span className="music-time">{progress.total > 0 ? formatTime(progress.total) : '--:--'}</span>
              </div>
            </div>
            
            {/* Tap to play hint for mobile */}
            {!isPlaying && playerReady && progress.current === 0 && (
              <div className="music-tap-hint">Tap play to start</div>
            )}
            
            {/* Loading hint */}
            {!playerReady && (
              <div className="music-tap-hint">Loading player...</div>
            )}
            
            <X size={18} className="music-player-close" onClick={closePlayer} />
            {/* Hidden YouTube player container */}
            <div 
              id="youtube-audio"
              ref={ytContainerRef}
              style={{ 
                position: 'absolute', 
                width: '200px', 
                height: '200px', 
                opacity: 0, 
                pointerEvents: 'none',
                top: '-9999px',
                left: '-9999px',
                zIndex: -1,
                overflow: 'hidden'
              }}
            ></div>
          </div>
        )}

        {!displayedResponse && !isThinking && (
          <div className="welcome-screen">
            <h1 className="welcome-title">Hello, how can I help?</h1>
            <p className="welcome-sub">I'm ready to assist you in multiple languages.</p>
          </div>
        )}
      </main>

      {/* INTERACTION HUB */}
      <footer className="interaction-footer">
        <div className="main-mic-trigger" onClick={isActive ? forceWake : toggleBoot}>
          <div className="mic-halo"></div>
          <div className="mic-circle">
            {isActive ? (isAwake ? <Mic size={28} /> : <Zap size={24} />) : <Power size={24} />}
          </div>
        </div>

        <select
          value={listenLang}
          onChange={(e) => setListenLang(e.target.value)}
          className="lang-selector-pill"
        >
          <option value="en-IN">English (IN)</option>
          <option value="hi-IN">हिन्दी</option>
          <option value="kn-IN">ಕನ್ನಡ</option>
          <option value="te-IN">తెలుగు</option>
        </select>
      </footer>
    </div>
  );
}

export default App;
