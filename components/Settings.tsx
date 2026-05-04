import React, { useState } from 'react';
import { Settings as SettingsType } from '../types';

interface SettingsProps {
    isOpen: boolean;
    onClose: () => void;
    settings: SettingsType;
    onSettingsChange: (settings: SettingsType) => void;
    onClearHistory: () => void;
}

export const Settings: React.FC<SettingsProps> = ({
    isOpen,
    onClose,
    settings,
    onSettingsChange,
    onClearHistory
}) => {
    const [showClearConfirm, setShowClearConfirm] = useState(false);

    if (!isOpen) return null;

    const handleThemeChange = (theme: 'dark' | 'light') => {
        onSettingsChange({ ...settings, theme });
    };

    const handleQualityChange = (quality: SettingsType['videoQuality']) => {
        onSettingsChange({ ...settings, videoQuality: quality });
    };

    const handleClearHistory = () => {
        onClearHistory();
        setShowClearConfirm(false);
        onClose();
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
            <div className="bg-neutral-900 border border-white/10 rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden">
                {/* Header */}
                <div className="p-6 border-b border-white/5 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gradient-to-tr from-indigo-600 to-purple-600 rounded-lg flex items-center justify-center">
                            <i className="fa-solid fa-gear text-white"></i>
                        </div>
                        <h2 className="text-xl font-bold text-white">Settings</h2>
                    </div>
                    <button
                        onClick={onClose}
                        className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors"
                    >
                        <i className="fa-solid fa-xmark text-gray-400"></i>
                    </button>
                </div>

                {/* Content */}
                <div className="p-6 space-y-6">
                    {/* Theme Toggle */}
                    <div>
                        <label className="text-sm font-semibold text-gray-300 mb-3 block">
                            <i className="fa-solid fa-palette mr-2 text-indigo-400"></i>
                            Theme
                        </label>
                        <div className="grid grid-cols-2 gap-3">
                            <button
                                onClick={() => handleThemeChange('dark')}
                                className={`p-4 rounded-xl border-2 transition-all ${settings.theme === 'dark'
                                        ? 'border-indigo-500 bg-indigo-500/10'
                                        : 'border-white/10 bg-white/5 hover:border-white/20'
                                    }`}
                            >
                                <i className="fa-solid fa-moon text-2xl mb-2 block text-indigo-400"></i>
                                <span className="text-sm font-medium text-white">Dark</span>
                            </button>
                            <button
                                onClick={() => handleThemeChange('light')}
                                className={`p-4 rounded-xl border-2 transition-all ${settings.theme === 'light'
                                        ? 'border-indigo-500 bg-indigo-500/10'
                                        : 'border-white/10 bg-white/5 hover:border-white/20'
                                    }`}
                            >
                                <i className="fa-solid fa-sun text-2xl mb-2 block text-yellow-400"></i>
                                <span className="text-sm font-medium text-white">Light</span>
                            </button>
                        </div>
                    </div>

                    {/* Video Quality */}
                    <div>
                        <label className="text-sm font-semibold text-gray-300 mb-3 block">
                            <i className="fa-solid fa-video mr-2 text-indigo-400"></i>
                            Video Quality
                        </label>
                        <select
                            value={settings.videoQuality}
                            onChange={(e) => handleQualityChange(e.target.value as SettingsType['videoQuality'])}
                            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-indigo-500 transition-colors cursor-pointer"
                        >
                            <option value="auto">Auto (Recommended)</option>
                            <option value="1080p">1080p (Full HD)</option>
                            <option value="720p">720p (HD)</option>
                            <option value="480p">480p (SD)</option>
                            <option value="360p">360p (Low)</option>
                        </select>
                        <p className="text-xs text-gray-500 mt-2">
                            Note: Actual quality depends on source video
                        </p>
                    </div>

                    {/* Clear History */}
                    <div>
                        <label className="text-sm font-semibold text-gray-300 mb-3 block">
                            <i className="fa-solid fa-trash mr-2 text-red-400"></i>
                            Data Management
                        </label>
                        {!showClearConfirm ? (
                            <button
                                onClick={() => setShowClearConfirm(true)}
                                className="w-full bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 font-medium py-3 px-4 rounded-xl transition-all"
                            >
                                <i className="fa-solid fa-trash-can mr-2"></i>
                                Clear All History
                            </button>
                        ) : (
                            <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4">
                                <p className="text-sm text-red-300 mb-3">
                                    Are you sure? This will delete all saved videos.
                                </p>
                                <div className="flex gap-2">
                                    <button
                                        onClick={handleClearHistory}
                                        className="flex-1 bg-red-500 hover:bg-red-600 text-white font-medium py-2 px-4 rounded-lg transition-colors"
                                    >
                                        Yes, Clear All
                                    </button>
                                    <button
                                        onClick={() => setShowClearConfirm(false)}
                                        className="flex-1 bg-white/10 hover:bg-white/20 text-white font-medium py-2 px-4 rounded-lg transition-colors"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Footer */}
                <div className="p-6 border-t border-white/5 bg-white/5">
                    <p className="text-xs text-gray-500 text-center">
                        StreamVault v1.0.0 • Settings saved automatically
                    </p>
                </div>
            </div>
        </div>
    );
};
