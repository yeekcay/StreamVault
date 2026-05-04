import React, { useState } from 'react';
import { MegaFolderFile } from '../types';

interface FolderBrowserProps {
    isOpen: boolean;
    files: MegaFolderFile[];
    onClose: () => void;
    onSelectFile: (file: MegaFolderFile) => void;
}

export function FolderBrowser({ isOpen, files, onClose, onSelectFile }: FolderBrowserProps) {
    const [searchTerm, setSearchTerm] = useState('');

    if (!isOpen) return null;

    const filteredFiles = files.filter(file =>
        file.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const formatFileSize = (bytes: number): string => {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <div className="bg-neutral-900 rounded-2xl w-full max-w-3xl max-h-[80vh] flex flex-col border border-white/10 shadow-2xl">
                {/* Header */}
                <div className="p-6 border-b border-white/10">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-2xl font-bold text-white flex items-center gap-2">
                            <i className="fa-solid fa-folder-open text-indigo-500"></i>
                            Select Video
                        </h2>
                        <button
                            onClick={onClose}
                            className="w-10 h-10 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors"
                        >
                            <i className="fa-solid fa-xmark text-gray-400"></i>
                        </button>
                    </div>

                    {/* Search */}
                    <div className="relative">
                        <i className="fa-solid fa-search absolute left-4 top-1/2 -translate-y-1/2 text-gray-500"></i>
                        <input
                            type="text"
                            placeholder="Search videos..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-12 pr-4 py-3 bg-neutral-800 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500/50 focus:ring-2 focus:ring-indigo-500/20"
                        />
                    </div>

                    <p className="text-sm text-gray-500 mt-2">
                        {filteredFiles.length} video{filteredFiles.length !== 1 ? 's' : ''} found
                    </p>
                </div>

                {/* File List */}
                <div className="flex-1 overflow-y-auto p-6 space-y-3">
                    {filteredFiles.length === 0 ? (
                        <div className="text-center py-12">
                            <i className="fa-solid fa-file-video text-4xl text-gray-700 mb-4"></i>
                            <p className="text-gray-500">No videos found</p>
                        </div>
                    ) : (
                        filteredFiles.map((file) => (
                            <button
                                key={file.id}
                                onClick={() => onSelectFile(file)}
                                className="w-full p-4 bg-neutral-800 hover:bg-neutral-750 border border-white/5 hover:border-indigo-500/50 rounded-lg transition-all text-left group"
                            >
                                <div className="flex items-center gap-4">
                                    {/* Icon */}
                                    <div className="w-12 h-12 rounded-lg bg-indigo-500/10 flex items-center justify-center text-indigo-400 flex-shrink-0 group-hover:bg-indigo-500/20">
                                        <i className="fa-solid fa-play text-xl"></i>
                                    </div>

                                    {/* File Info */}
                                    <div className="flex-1 min-w-0">
                                        <h3 className="text-white font-medium truncate group-hover:text-indigo-400 transition-colors">
                                            {file.name}
                                        </h3>
                                        <div className="flex items-center gap-3 mt-1">
                                            <span className="text-xs text-gray-500">
                                                {formatFileSize(file.size)}
                                            </span>
                                            <span className="text-xs text-gray-600">•</span>
                                            <span className="text-xs text-gray-500 uppercase">
                                                {file.extension.replace('.', '')}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Arrow */}
                                    <i className="fa-solid fa-chevron-right text-gray-600 group-hover:text-indigo-500 transition-colors"></i>
                                </div>
                            </button>
                        ))
                    )}
                </div>

                {/* Footer */}
                <div className="p-6 border-t border-white/10">
                    <button
                        onClick={onClose}
                        className="w-full py-3 px-4 bg-neutral-800 hover:bg-neutral-750 border border-white/10 rounded-lg text-gray-400 hover:text-white transition-colors"
                    >
                        Cancel
                    </button>
                </div>
            </div>
        </div>
    );
}
