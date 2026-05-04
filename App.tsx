
import React, { useState, useEffect } from 'react';
import { Player } from './components/Player';
import { LinkInput } from './components/LinkInput';
import { Settings } from './components/Settings';
import { FolderBrowser } from './components/FolderBrowser';
import { resolveMegaLink, isMegaFolder, fetchMegaFolder } from './services/megaService';
import { VideoMetadata, Settings as SettingsType, MegaFolderFile } from './types';

// Helper function to extract and format title from filename
function extractTitleFromFilename(filename: string): string {
    // Remove file extension
    let title = filename.replace(/\.(mp4|mkv|avi|mov|webm|flv|wmv)$/i, '');

    // Replace common separators with spaces
    title = title.replace(/[._-]/g, ' ');

    // Remove common patterns like year, resolution, quality tags
    title = title.replace(/\b(19|20)\d{2}\b/g, ''); // Remove years
    title = title.replace(/\b(1080p|720p|480p|360p|4K|HD|FHD|UHD)\b/gi, '');
    title = title.replace(/\b(x264|x265|HEVC|BluRay|WEB-DL|WEBRip|DVDRip)\b/gi, '');

    // Clean up extra spaces
    title = title.replace(/\s+/g, ' ').trim();

    // Capitalize first letter of each word
    title = title.split(' ')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
        .join(' ');

    return title || 'Untitled Video';
}

export default function App() {
    const [history, setHistory] = useState<VideoMetadata[]>([]);
    const [activeVideo, setActiveVideo] = useState<VideoMetadata | null>(null);
    const [isProcessing, setIsProcessing] = useState(false);
    const [showSettings, setShowSettings] = useState(false);
    const [settings, setSettings] = useState<SettingsType>({
        theme: 'dark',
        videoQuality: 'auto'
    });
    const [showFolderBrowser, setShowFolderBrowser] = useState(false);
    const [folderFiles, setFolderFiles] = useState<MegaFolderFile[]>([]);

    // Load history from local storage
    useEffect(() => {
        const saved = localStorage.getItem('streamvault_history');
        if (saved) {
            try {
                setHistory(JSON.parse(saved));
            } catch (e) {
                console.error("Failed to load history", e);
            }
        }
    }, []);

    // Save history
    useEffect(() => {
        localStorage.setItem('streamvault_history', JSON.stringify(history));
    }, [history]);

    // Load settings from localStorage
    useEffect(() => {
        const savedSettings = localStorage.getItem('streamvault_settings');
        if (savedSettings) {
            try {
                setSettings(JSON.parse(savedSettings));
            } catch (e) {
                console.error("Failed to load settings", e);
            }
        }
    }, []);

    // Save settings and apply theme
    useEffect(() => {
        localStorage.setItem('streamvault_settings', JSON.stringify(settings));

        // Apply theme to document
        if (settings.theme === 'light') {
            document.documentElement.classList.add('light-theme');
        } else {
            document.documentElement.classList.remove('light-theme');
        }
    }, [settings]);

    const handleAddLink = async (inputUrl: string) => {
        setIsProcessing(true);
        try {
            let finalUrl = inputUrl;
            let isMega = false;
            let megaFilename = '';

            // Check and Resolve Mega Link
            if (inputUrl.includes('mega.nz')) {
                isMega = true;

                // Check if it's a folder link
                if (isMegaFolder(inputUrl)) {
                    try {
                        console.log("Fetching Mega folder contents...");
                        const folderData = await fetchMegaFolder(inputUrl);

                        if (folderData.ok && folderData.files) {
                            setFolderFiles(folderData.files);
                            setShowFolderBrowser(true);
                            setIsProcessing(false);
                            return;
                        } else {
                            alert(`Could not process Mega folder.\n\nReason: ${folderData.error || 'Unknown error'}`);
                            setIsProcessing(false);
                            return;
                        }
                    } catch (folderError) {
                        console.error("Failed to fetch folder:", folderError);
                        alert(`Could not process Mega.nz folder.\n\nReason: ${(folderError as Error).message}`);
                        setIsProcessing(false);
                        return;
                    }
                }

                // Process individual file link
                try {
                    console.log("Attempting to resolve Mega link with API...");
                    const megaData = await resolveMegaLink(inputUrl);
                    finalUrl = megaData.url;
                    megaFilename = megaData.filename;
                    console.log("Mega link resolved:", megaData.filename);
                } catch (megaError) {
                    console.error("Failed to resolve mega link automatically:", megaError);
                    alert(`Could not process Mega.nz link.\n\nReason: ${(megaError as Error).message}`);
                    setIsProcessing(false);
                    return;
                }
            }

            // Extract title from filename
            const filename = isMega && megaFilename
                ? megaFilename
                : (finalUrl.split('/').pop() || 'video.mp4');

            const title = extractTitleFromFilename(filename);

            const newVideo: VideoMetadata = {
                id: crypto.randomUUID(),
                url: finalUrl,
                filename: filename,
                title: title,
                addedAt: Date.now(),
                originalUrl: isMega ? inputUrl : undefined,
                isMega: isMega
            };

            setHistory(prev => [newVideo, ...prev]);
            setActiveVideo(newVideo);
        } catch (error) {
            console.error("Error processing link:", error);
            alert("Could not process this link. Please ensure it is a valid video URL.");
        } finally {
            setIsProcessing(false);
        }
    };

    const deleteHistoryItem = (e: React.MouseEvent, id: string) => {
        e.stopPropagation();
        setHistory(prev => prev.filter(h => h.id !== id));
    };

    const handleClearHistory = () => {
        setHistory([]);
    };

    const handleFileSelect = (file: MegaFolderFile) => {
        setShowFolderBrowser(false);
        setIsProcessing(true);

        // Process the selected file URL
        handleAddLink(file.url).finally(() => {
            setIsProcessing(false);
        });
    };

    return (
        <div className="min-h-screen flex flex-col font-sans">
            {/* Background elements */}
            <div className="fixed inset-0 z-[-1] bg-neutral-950">
                <div className="absolute top-0 left-1/4 w-96 h-96 bg-indigo-900/20 rounded-full blur-3xl"></div>
                <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-purple-900/10 rounded-full blur-3xl"></div>
            </div>

            {/* Header */}
            <header className="p-6 flex justify-between items-center backdrop-blur-sm sticky top-0 z-40 bg-neutral-950/80 border-b border-white/5">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gradient-to-tr from-indigo-600 to-purple-600 rounded-lg flex items-center justify-center shadow-lg shadow-indigo-500/20">
                        <i className="fa-solid fa-cloud text-white text-lg"></i>
                    </div>
                    <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-gray-400">
                        StreamVault
                    </h1>
                </div>
                <div>
                    <button
                        onClick={() => setShowSettings(true)}
                        className="w-10 h-10 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors"
                    >
                        <i className="fa-solid fa-gear text-gray-400"></i>
                    </button>
                </div>
            </header>

            {/* Main Content */}
            <main className="flex-1 container mx-auto px-4 py-12 max-w-5xl">

                {/* Hero / Input Section */}
                <div className="text-center mb-16">
                    <h2 className="text-4xl md:text-5xl font-extrabold text-white mb-6 tracking-tight">
                        Stream from the <span className="text-indigo-500">Cloud</span>
                    </h2>
                    <p className="text-gray-400 text-lg mb-10 max-w-2xl mx-auto">
                        Paste your cloud video link below. Cast directly to your big screen.
                    </p>
                    <LinkInput onAdd={handleAddLink} isLoading={isProcessing} />
                </div>

                {/* History / Library Grid */}
                <div className="mb-8">
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-xl font-bold text-white flex items-center gap-2">
                            <i className="fa-solid fa-clock-rotate-left text-indigo-500"></i> Recent Streams
                        </h3>
                        {history.length > 0 && (
                            <button
                                onClick={() => setShowSettings(true)}
                                className="text-xs text-gray-500 hover:text-red-400 transition-colors"
                            >
                                Clear History
                            </button>
                        )}
                    </div>

                    {history.length === 0 ? (
                        <div className="text-center py-12 border-2 border-dashed border-white/5 rounded-2xl bg-white/5">
                            <i className="fa-solid fa-film text-4xl text-gray-700 mb-4"></i>
                            <p className="text-gray-500">Your streaming history is empty.</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {history.map((video) => (
                                <div
                                    key={video.id}
                                    onClick={() => setActiveVideo(video)}
                                    className="group relative bg-neutral-900 border border-white/5 rounded-xl overflow-hidden hover:border-indigo-500/50 hover:shadow-2xl hover:shadow-indigo-500/10 transition-all duration-300 cursor-pointer"
                                >
                                    {/* Thumbnail Placeholder */}
                                    <div className="aspect-video bg-neutral-800 relative overflow-hidden">
                                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent z-10"></div>
                                        <div
                                            className="w-full h-full opacity-30 scale-100 group-hover:scale-110 transition-transform duration-700"
                                            style={{
                                                background: `linear-gradient(45deg, ${stringToColor(video.title || '')}, #1a1a1a)`
                                            }}
                                        ></div>

                                        <div className="absolute bottom-3 left-3 right-3 z-20">
                                            <span className="inline-block px-2 py-1 bg-indigo-500/20 text-indigo-300 text-xs rounded-md mb-2 backdrop-blur-md border border-indigo-500/20">
                                                {video.isMega ? 'Mega.nz' : 'Direct'}
                                            </span>
                                            <h4 className="text-white font-semibold truncate leading-tight">{video.title}</h4>
                                        </div>

                                        <div className="absolute inset-0 flex items-center justify-center z-30 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                                            <div className="w-12 h-12 bg-indigo-600 rounded-full flex items-center justify-center shadow-lg transform scale-50 group-hover:scale-100 transition-all">
                                                <i className="fa-solid fa-play text-white ml-1"></i>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Footer */}
                                    <div className="p-4 bg-neutral-900">
                                        <p className="text-xs text-gray-500 line-clamp-1 h-4">{video.filename}</p>
                                        <div className="mt-3 flex justify-between items-center border-t border-white/5 pt-3">
                                            <span className="text-xs text-gray-600">
                                                {new Date(video.addedAt).toLocaleDateString()}
                                            </span>
                                            <button
                                                onClick={(e) => deleteHistoryItem(e, video.id)}
                                                className="text-gray-600 hover:text-red-500 transition-colors px-2"
                                            >
                                                <i className="fa-solid fa-trash-can"></i>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </main>

            {/* Video Overlay Player */}
            {activeVideo && (
                <Player
                    key={activeVideo.id}
                    video={activeVideo}
                    onClose={() => setActiveVideo(null)}
                />
            )}

            {/* Settings Modal */}
            <Settings
                isOpen={showSettings}
                onClose={() => setShowSettings(false)}
                settings={settings}
                onSettingsChange={setSettings}
                onClearHistory={handleClearHistory}
            />

            {/* Folder Browser Modal */}
            <FolderBrowser
                isOpen={showFolderBrowser}
                files={folderFiles}
                onClose={() => setShowFolderBrowser(false)}
                onSelectFile={handleFileSelect}
            />
        </div>
    );
}

// Helper to generate a consistent color from a string
function stringToColor(str: string) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    const c = (hash & 0x00FFFFFF).toString(16).toUpperCase();
    return '#' + '00000'.substring(0, 6 - c.length) + c;
}
