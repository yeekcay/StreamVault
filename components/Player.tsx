
import React, { useRef, useState, useEffect, useCallback } from 'react';
import { PlayerState, VideoMetadata } from '../types';

interface PlayerProps {
    video: VideoMetadata;
    onClose: () => void;
}

const formatTime = (seconds: number) => {
    if (isNaN(seconds)) return "00:00";
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    if (h > 0) {
        return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    }
    return `${m}:${s.toString().padStart(2, '0')}`;
};

export const Player: React.FC<PlayerProps> = ({ video, onClose }) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const [state, setState] = useState<PlayerState>(PlayerState.LOADING);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [volume, setVolume] = useState(1);
    const [isMuted, setIsMuted] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [showControls, setShowControls] = useState(true);
    const [errorCode, setErrorCode] = useState<number | null>(null);
    const controlsTimeoutRef = useRef<number | null>(null);

    // Casting State
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const [canCast, setCanCast] = useState(false);

    // Initial Load
    useEffect(() => {
        const videoEl = videoRef.current;
        if (!videoEl) return;

        const onLoadedMetadata = () => {
            setDuration(videoEl.duration);
            setState(PlayerState.PLAYING); // Auto-play
            videoEl.play().catch(e => console.error("Autoplay prevented:", e));
        };

        const onTimeUpdate = () => {
            setCurrentTime(videoEl.currentTime);
        };

        const onEnded = () => {
            setState(PlayerState.IDLE);
        };

        const onWaiting = () => {
            if (state !== PlayerState.IDLE && state !== PlayerState.ERROR) {
                setState(PlayerState.LOADING);
            }
        };

        const onPlaying = () => {
            setState(PlayerState.PLAYING);
        };

        const onError = () => {
            if (videoEl.error) {
                console.error("Video Error:", videoEl.error.code, videoEl.error.message);
                setErrorCode(videoEl.error.code);
            } else {
                console.error("Video Error: Unknown");
            }
            setState(PlayerState.ERROR);
        };

        videoEl.addEventListener('loadedmetadata', onLoadedMetadata);
        videoEl.addEventListener('timeupdate', onTimeUpdate);
        videoEl.addEventListener('ended', onEnded);
        videoEl.addEventListener('waiting', onWaiting);
        videoEl.addEventListener('playing', onPlaying);
        videoEl.addEventListener('error', onError);

        // Check generic RemotePlayback API availability (Cast to TV)
        const remoteVideo = videoEl as any;
        if (remoteVideo.remote && typeof remoteVideo.remote.watchAvailability === 'function') {
            remoteVideo.remote.watchAvailability((available: boolean) => {
                setCanCast(available);
            }).catch(() => {
                setCanCast(false);
            });
        }

        return () => {
            // Revoke object URLs if we created them to free memory
            if (video.url.startsWith('blob:')) {
                URL.revokeObjectURL(video.url);
            }
            videoEl.removeEventListener('loadedmetadata', onLoadedMetadata);
            videoEl.removeEventListener('timeupdate', onTimeUpdate);
            videoEl.removeEventListener('ended', onEnded);
            videoEl.removeEventListener('waiting', onWaiting);
            videoEl.removeEventListener('playing', onPlaying);
            videoEl.removeEventListener('error', onError);
        };
    }, [state, video.url]);

    // Handle mouse movement to show/hide controls
    const handleMouseMove = () => {
        setShowControls(true);
        if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
        controlsTimeoutRef.current = window.setTimeout(() => {
            if (state === PlayerState.PLAYING) {
                setShowControls(false);
            }
        }, 3000);
    };

    const togglePlay = () => {
        if (!videoRef.current || state === PlayerState.ERROR) return;
        if (videoRef.current.paused) {
            videoRef.current.play();
            setState(PlayerState.PLAYING);
        } else {
            videoRef.current.pause();
            setState(PlayerState.PAUSED);
        }
    };

    const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
        const time = parseFloat(e.target.value);
        if (videoRef.current) {
            videoRef.current.currentTime = time;
            setCurrentTime(time);
        }
    };

    const toggleMute = () => {
        if (!videoRef.current) return;
        videoRef.current.muted = !isMuted;
        setIsMuted(!isMuted);
    };

    const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const vol = parseFloat(e.target.value);
        if (videoRef.current) {
            videoRef.current.volume = vol;
            setVolume(vol);
            setIsMuted(vol === 0);
        }
    };

    const toggleFullscreen = useCallback(() => {
        if (!containerRef.current) return;
        if (!document.fullscreenElement) {
            containerRef.current.requestFullscreen().then(() => setIsFullscreen(true));
        } else {
            document.exitFullscreen().then(() => setIsFullscreen(false));
        }
    }, []);

    const handleCast = () => {
        const remoteVideo = videoRef.current as any;
        if (remoteVideo && remoteVideo.remote) {
            remoteVideo.remote.prompt();
            return;
        }
        
        alert("To cast, please use your browser's 'Cast' menu or the AirPlay icon in the control bar if available.");
    };

    return (
        <div 
            ref={containerRef}
            className="fixed inset-0 z-50 bg-black flex items-center justify-center group select-none"
            onMouseMove={handleMouseMove}
            onMouseLeave={() => setShowControls(false)}
        >
            {/* Background Gradient */}
            <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/60 pointer-events-none z-10"></div>

            {/* Video Element */}
            <video
                ref={videoRef}
                src={video.url}
                className="w-full h-full object-contain"
                onClick={togglePlay}
                playsInline
                autoPlay
            >
                <track kind="captions" />
            </video>

            {/* Top Bar */}
            <div className={`absolute top-0 left-0 right-0 p-6 flex justify-between items-start z-20 transition-opacity duration-300 ${showControls ? 'opacity-100' : 'opacity-0'}`}>
                <div>
                    <h2 className="text-2xl font-bold text-white drop-shadow-md">{video.title}</h2>
                    <p className="text-gray-300 text-sm drop-shadow-md">{video.genre} • {video.description}</p>
                </div>
                <button 
                    onClick={onClose}
                    className="bg-white/10 hover:bg-white/20 backdrop-blur-md p-3 rounded-full text-white transition-all transform hover:scale-105"
                >
                    <i className="fa-solid fa-xmark text-xl"></i>
                </button>
            </div>

            {/* Error State */}
            {state === PlayerState.ERROR && (
                <div className="absolute inset-0 flex flex-col items-center justify-center z-30 bg-black/90 backdrop-blur-sm p-8 text-center">
                    <i className="fa-solid fa-triangle-exclamation text-5xl text-red-500 mb-6 animate-pulse"></i>
                    <h3 className="text-2xl font-bold text-white mb-3">Playback Failed</h3>
                    <p className="text-gray-300 max-w-lg mb-8 leading-relaxed">
                         <span>
                            Unable to play video stream. Ensure your backend is running and the link is valid.
                            <br/>
                            Error Code: {errorCode}
                        </span>
                    </p>
                    <button 
                        onClick={onClose}
                        className="px-6 py-3 bg-neutral-700 text-white font-semibold rounded-full hover:bg-neutral-600 transition-colors"
                    >
                        Close
                    </button>
                </div>
            )}

            {/* Loading Spinner */}
            {state === PlayerState.LOADING && (
                <div className="absolute inset-0 flex items-center justify-center z-0">
                    <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-indigo-500 shadow-[0_0_20px_rgba(99,102,241,0.5)]"></div>
                </div>
            )}

            {/* Center Play Button (Paused) */}
            {(state === PlayerState.PAUSED || state === PlayerState.IDLE) && state !== PlayerState.ERROR && (
                <div className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none">
                     <div className="bg-white/10 backdrop-blur-sm p-6 rounded-full border border-white/20 shadow-2xl animate-pulse-slow">
                         <i className="fa-solid fa-play text-4xl text-white ml-1"></i>
                     </div>
                </div>
            )}

            {/* Controls Bar */}
            {state !== PlayerState.ERROR && (
                <div className={`absolute bottom-0 left-0 right-0 p-6 z-20 transition-opacity duration-300 ${showControls ? 'opacity-100' : 'opacity-0'}`}>
                    <div className="bg-black/60 backdrop-blur-md rounded-2xl p-4 border border-white/10 shadow-2xl">
                        
                        {/* Progress Bar */}
                        <div className="flex items-center gap-4 mb-2 group/progress">
                            <span className="text-xs text-gray-400 w-12 text-right font-mono">{formatTime(currentTime)}</span>
                            <div className="relative flex-1 h-1 bg-gray-600 rounded-full cursor-pointer group-hover/progress:h-2 transition-all">
                                <div 
                                    className="absolute top-0 left-0 h-full bg-indigo-500 rounded-full" 
                                    style={{ width: `${(currentTime / duration) * 100}%` }}
                                ></div>
                                <input 
                                    type="range" 
                                    min="0" 
                                    max={duration || 100} 
                                    value={currentTime}
                                    onChange={handleSeek}
                                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                />
                            </div>
                            <span className="text-xs text-gray-400 w-12 font-mono">{formatTime(duration)}</span>
                        </div>

                        {/* Buttons Row */}
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-4">
                                <button onClick={togglePlay} className="text-white hover:text-indigo-400 transition-colors w-8">
                                    <i className={`fa-solid ${state === PlayerState.PLAYING ? 'fa-pause' : 'fa-play'} text-xl`}></i>
                                </button>
                                
                                <div className="flex items-center gap-2 group/volume">
                                    <button onClick={toggleMute} className="text-white hover:text-indigo-400 transition-colors w-8">
                                        <i className={`fa-solid ${isMuted ? 'fa-volume-xmark' : 'fa-volume-high'} text-lg`}></i>
                                    </button>
                                    <input 
                                        type="range"
                                        min="0"
                                        max="1"
                                        step="0.05"
                                        value={isMuted ? 0 : volume}
                                        onChange={handleVolumeChange}
                                        className="w-0 overflow-hidden group-hover/volume:w-24 transition-all duration-300 h-1 bg-gray-600 rounded-lg appearance-none cursor-pointer"
                                    />
                                </div>
                            </div>

                            <div className="flex items-center gap-4">
                                {/* Casting Button */}
                                <button 
                                    onClick={handleCast} 
                                    title="Cast to TV"
                                    className={`text-white hover:text-indigo-400 transition-colors ${canCast ? 'opacity-100' : 'opacity-50'}`}
                                >
                                    <i className="fa-brands fa-chromecast text-xl"></i>
                                </button>
                                
                                {/* Fullscreen */}
                                <button onClick={toggleFullscreen} className="text-white hover:text-indigo-400 transition-colors">
                                    <i className={`fa-solid ${isFullscreen ? 'fa-compress' : 'fa-expand'} text-xl`}></i>
                                </button>
                            </div>
                        </div>

                    </div>
                </div>
            )}
        </div>
    );
};
