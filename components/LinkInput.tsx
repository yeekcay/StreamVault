
import React, { useState } from 'react';

interface LinkInputProps {
    onAdd: (url: string) => void;
    isLoading: boolean;
}

export const LinkInput: React.FC<LinkInputProps> = ({ onAdd, isLoading }) => {
    const [url, setUrl] = useState('');

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (url.trim()) {
            onAdd(url.trim());
            setUrl('');
        }
    };

    return (
        <div className="w-full max-w-2xl mx-auto mb-12">
            <form onSubmit={handleSubmit} className="relative">
                <div className="relative group">
                    <div className="absolute -inset-0.5 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 rounded-xl opacity-75 group-hover:opacity-100 transition duration-1000 group-hover:duration-200 animate-tilt blur"></div>
                    <div className="relative flex items-center bg-neutral-900 rounded-xl leading-none">
                        <span className="pl-4 text-gray-400">
                            <i className="fa-solid fa-link"></i>
                        </span>
                        <input 
                            type="text" 
                            value={url}
                            onChange={(e) => setUrl(e.target.value)}
                            placeholder="Paste link (Direct or Mega.nz)..." 
                            className="w-full bg-transparent text-white p-4 focus:outline-none placeholder-gray-500"
                            disabled={isLoading}
                        />
                        <button 
                            type="submit" 
                            disabled={isLoading || !url}
                            className="m-1 px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isLoading ? <i className="fa-solid fa-circle-notch fa-spin"></i> : 'Play'}
                        </button>
                    </div>
                </div>
            </form>

            <p className="text-gray-500 text-xs mt-3 text-center">
                Supported: Direct .mp4, .mkv, .webm and Mega.nz links.
            </p>
        </div>
    );
};
